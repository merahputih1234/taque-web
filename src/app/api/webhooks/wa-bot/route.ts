import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseDynaMessage } from "@/lib/dyna";
import { isAdminEmail } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { getTransactionBudgetWarning } from "@/lib/transaction-budget";
import { getAppDateKey, getAppDayRange, getAppMonthRange, getAppWeekRange, parseAppDateAtCurrentTime } from "@/lib/datetime";
import { formatAssetSummary } from "@/lib/asset-summary";
import { parseReceiptImage } from "@/lib/receipt-ocr";
import { getActivityStreak } from "@/lib/record-nudge";
import { recordAccountTransaction, transferAssetWithWallet, transferBetweenAssets } from "@/lib/asset-accounting";
import { NOT_INTERNAL_MOVE } from "@/lib/internal-move";

const TransactionSchema = z.object({
  type: z.enum(["INCOME", "EXPENSE"]),
  amount: z.number().positive(),
  date: z.string().datetime().or(z.string().date()),
  category: z.string().trim().min(1),
  description: z.string().trim().default(""),
});
const AccountTransactionSchema = TransactionSchema.extend({
  amount: z.number().positive().multipleOf(0.01).max(9999999999999.99),
  category: z.string().trim().min(1).max(60),
  description: z.string().trim().min(1).max(200),
});
const RequestSchema = z.object({
  action: z.enum([
    "profile",
    "recap_today",
    "credit_schedule",
    "savings_schedule",
    "parse_transaction",
    "record_transaction",
    "asset_summary",
    "parse_receipt",
    "record_account_transaction",
    "transfer_wallet_asset",
    "transfer_assets",
    "recap_period",
    "recent_transactions",
    "budget_status",
    "last_bot_transaction",
    "delete_bot_transaction",
    "daily_check_in",
  ]).default("recap_today"),
  senderId: z.string().trim().min(7).max(32),
  messageId: z.string().trim().min(1).max(128).optional(),
  message: z.string().trim().min(2).max(500).optional(),
  transaction: TransactionSchema.optional(),
  overrideBudget: z.boolean().default(false),
  period: z.enum(["today", "week", "month"]).optional(),
  transactionId: z.string().trim().min(1).max(64).optional(),
  assetId: z.string().min(1).optional(),
  accountTransaction: AccountTransactionSchema.optional(),
  assetTransfer: z.object({
    type: z.enum(["DEPOSIT", "WITHDRAW"]),
    amount: z.number().positive().multipleOf(0.01).max(9999999999999.99),
    date: z.string().datetime().or(z.string().date()).optional(),
    notes: z.string().trim().max(200).optional(),
  }).optional(),
  assetToAsset: z.object({
    fromAssetId: z.string().min(1),
    toAssetId: z.string().min(1),
    amount: z.number().positive().multipleOf(0.01).max(9999999999999.99),
    date: z.string().datetime().or(z.string().date()).optional(),
    notes: z.string().trim().max(200).optional(),
  }).optional(),
  receipt: z.object({
    mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
    imageBase64: z.string().min(1).max(8_000_000),
  }).optional(),
});

function isValidSecret(provided: string | null, expected: string) {
  if (!provided) return false;
  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);
  return providedBuffer.length === expectedBuffer.length && timingSafeEqual(providedBuffer, expectedBuffer);
}

function normalizePhone(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits.startsWith("0") ? `62${digits.slice(1)}` : digits;
}

/** Transaksi yang dicatat lewat WhatsApp hanya bisa dibatalkan dari bot dalam jendela ini. */
const BOT_UNDO_WINDOW_MS = 24 * 60 * 60 * 1000;

function serializeTransaction(item: { id: string; type: string; amount: unknown; category: string; description: string; date: Date; source: string; createdAt: Date }) {
  return {
    id: item.id,
    type: item.type,
    amount: Number(item.amount),
    category: item.category,
    description: item.description,
    date: getAppDateKey(item.date),
    source: item.source,
    createdAt: item.createdAt,
  };
}

const RECORD_DEDUP_TTL_MS = 5 * 60 * 1000;
const processedRecordMessages = new Map<string, number>();

function isDuplicateRecordMessage(key: string, now = Date.now()) {
  if (processedRecordMessages.size > 1000) {
    for (const [entryKey, expiresAt] of processedRecordMessages) {
      if (expiresAt <= now) processedRecordMessages.delete(entryKey);
    }
  }
  const existing = processedRecordMessages.get(key);
  if (existing && existing > now) return true;
  processedRecordMessages.set(key, now + RECORD_DEDUP_TTL_MS);
  return false;
}

export async function POST(request: NextRequest) {
  const expectedSecret = process.env.WA_WEBHOOK_SECRET;
  if (!expectedSecret?.trim()) {
    return NextResponse.json({ error: "WA_WEBHOOK_SECRET belum dikonfigurasi." }, { status: 503 });
  }
  if (!isValidSecret(request.headers.get("x-webhook-secret"), expectedSecret)) {
    return NextResponse.json({ error: "Webhook secret tidak valid." }, { status: 401 });
  }

  try {
    const body = RequestSchema.parse(await request.json());
    const phoneUsers = await prisma.user.findMany({
      where: { phoneWa: { not: null } },
    });
    const configuredUsers = phoneUsers.filter((item) =>
      item.onboardingCompleted || isAdminEmail(item.email) || isAdminEmail(item.googleEmail),
    );
    if (!configuredUsers.length) {
      return NextResponse.json({ error: "Simpan nomor WhatsApp pemilik di Profil TaQue sebelum memakai integrasi." }, { status: 409 });
    }
    const matchingUsers = configuredUsers.filter((item) => item.phoneWa && normalizePhone(body.senderId) === normalizePhone(item.phoneWa));
    if (!matchingUsers.length) {
      return NextResponse.json({ error: "Nomor WhatsApp ini tidak diizinkan untuk data TaQue." }, { status: 403 });
    }
    if (matchingUsers.length > 1) {
      return NextResponse.json({ error: "Nomor WhatsApp terhubung ke lebih dari satu profil. Pastikan setiap profil memakai nomor berbeda." }, { status: 409 });
    }
    const user = matchingUsers[0];
    if (user.isFrozen) {
      return NextResponse.json({ error: "Akun TaQue ini sedang dibekukan." }, { status: 403 });
    }

    if (body.action === "profile") {
      return NextResponse.json({ ok: true, action: body.action, name: user.name });
    }

    if (body.action === "daily_check_in") {
      // The user reports a day without transactions; this stops today's record reminders.
      const now = new Date();
      const { start, end } = getAppDayRange(now);
      const dateKey = getAppDateKey(now);
      const [recordedToday] = await Promise.all([
        prisma.transaction.count({ where: { userId: user.id, date: { gte: start, lt: end } } }),
        prisma.dailyCheckIn.upsert({
          where: { userId_dateKey: { userId: user.id, dateKey } },
          create: { userId: user.id, dateKey },
          update: {},
        }),
      ]);
      return NextResponse.json({
        ok: true,
        action: body.action,
        name: user.name,
        recordedToday,
        streak: await getActivityStreak(user.id, now),
      });
    }

    if (body.action === "asset_summary") {
      const assets = await prisma.asset.findMany({
        where: { userId: user.id, category: { in: ["BANK_ACCOUNT", "EWALLET"] } },
        orderBy: { createdAt: "desc" },
        select: { id: true, name: true, category: true, providerCode: true, balance: true },
      });
      const normalizedAssets = assets.map((asset) => ({ ...asset, balance: Number(asset.balance) }));
      return NextResponse.json({
        ok: true,
        action: body.action,
        assets: normalizedAssets,
        answer: formatAssetSummary(normalizedAssets),
      });
    }

    if (body.action === "parse_receipt") {
      if (!body.receipt) return NextResponse.json({ error: "Gambar struk belum diberikan." }, { status: 400 });
      const image = Buffer.from(body.receipt.imageBase64, "base64");
      const normalizedBase64 = body.receipt.imageBase64.replace(/=+$/, "");
      if (
        image.length === 0
        || image.length > 5 * 1024 * 1024
        || image.toString("base64").replace(/=+$/, "") !== normalizedBase64
      ) {
        return NextResponse.json({ error: "Data gambar struk tidak valid atau melebihi 5 MB." }, { status: 400 });
      }
      const receipt = await parseReceiptImage(image, body.receipt.mimeType);
      return NextResponse.json({ ok: true, action: body.action, receipt });
    }

    if (body.action === "record_account_transaction") {
      const { assetId, accountTransaction } = body;
      if (!assetId || !accountTransaction) {
        return NextResponse.json({ error: "Rekening dan transaksi belum lengkap." }, { status: 400 });
      }
      if (accountTransaction.type === "EXPENSE") {
        const budgetWarning = await getTransactionBudgetWarning(
          user.id,
          Number(user.dailyLimit),
          accountTransaction,
        );
        if (budgetWarning) {
          return NextResponse.json({
            error: budgetWarning.scope === "daily"
              ? "Transaksi melewati batas budget harian."
              : `Transaksi kategori ${budgetWarning.category} melewati limit bulanan.`,
            budgetWarning,
          }, { status: 409 });
        }
      }
      const result = await prisma.$transaction(
        (tx) => recordAccountTransaction(tx, user.id, { assetId, ...accountTransaction }),
        { isolationLevel: "Serializable" },
      );
      return NextResponse.json({ ok: true, action: body.action, ...result }, { status: 201 });
    }

    if (body.action === "transfer_wallet_asset") {
      const { assetId, assetTransfer } = body;
      if (!assetId || !assetTransfer) {
        return NextResponse.json({ error: "Aset dan rincian transfer belum lengkap." }, { status: 400 });
      }
      const asset = await prisma.$transaction(
        (tx) => transferAssetWithWallet(tx, user.id, { assetId, ...assetTransfer }),
        { isolationLevel: "Serializable" },
      );
      if (!asset) return NextResponse.json({ error: "Aset tidak ditemukan." }, { status: 404 });
      return NextResponse.json({ ok: true, action: body.action, asset }, { status: 201 });
    }

    if (body.action === "transfer_assets") {
      const assetToAsset = body.assetToAsset;
      if (!assetToAsset) return NextResponse.json({ error: "Rekening sumber dan tujuan belum lengkap." }, { status: 400 });
      const result = await prisma.$transaction(
        (tx) => transferBetweenAssets(tx, user.id, assetToAsset),
        { isolationLevel: "Serializable" },
      );
      return NextResponse.json({ ok: true, action: body.action, ...result }, { status: 201 });
    }

    if (body.action === "credit_schedule") {
      const credits = await prisma.credit.findMany({
        where: { userId: user.id, status: { not: "PAID" } },
        orderBy: { dueDate: "asc" },
      });
      return NextResponse.json({
        ok: true,
        action: body.action,
        credits: credits.map((item) => ({
          title: item.title,
          personName: item.personName,
          totalAmount: Number(item.totalAmount),
          paidAmount: Number(item.paidAmount),
          dueDate: item.dueDate,
          remainingAmount: Number(item.totalAmount) - Number(item.paidAmount),
          type: item.type,
        })),
      });
    }

    if (body.action === "savings_schedule") {
      const goals = await prisma.savingsGoal.findMany({
        where: { userId: user.id },
        orderBy: { targetDate: "asc" },
      });
      return NextResponse.json({
        ok: true,
        action: body.action,
        goals: goals.map((item) => ({
          name: item.name,
          category: item.category,
          targetAmount: Number(item.targetAmount),
          currentAmount: Number(item.currentAmount),
          targetDate: item.targetDate,
        })),
      });
    }

    if (body.action === "parse_transaction") {
      if (!body.message) return NextResponse.json({ error: "Isi transaksi belum diberikan." }, { status: 400 });
      return NextResponse.json({ ok: true, action: body.action, transaction: await parseDynaMessage(body.message) });
    }

    if (body.action === "record_transaction") {
      if (!body.transaction) return NextResponse.json({ error: "Data transaksi belum diberikan." }, { status: 400 });
      const dedupKey = body.messageId ? `${user.id}:${body.messageId}` : null;
      if (dedupKey && isDuplicateRecordMessage(dedupKey)) {
        return NextResponse.json({
          ok: true,
          action: body.action,
          duplicate: true,
          transaction: { ...body.transaction },
        }, { status: 200 });
      }
      if (!body.overrideBudget) {
        const budgetWarning = await getTransactionBudgetWarning(user.id, Number(user.dailyLimit), body.transaction);
        if (budgetWarning) {
          if (dedupKey) processedRecordMessages.delete(dedupKey);
          return NextResponse.json({
            error: budgetWarning.scope === "daily"
              ? "Transaksi melewati batas budget harian."
              : `Transaksi kategori ${budgetWarning.category} melewati limit bulanan.`,
            budgetWarning,
          }, { status: 409 });
        }
      }
      let transaction;
      try {
        transaction = await prisma.transaction.create({
          data: {
            userId: user.id,
            ...body.transaction,
            date: parseAppDateAtCurrentTime(body.transaction.date),
            source: "DYNA_AI",
          },
        });
      } catch (err) {
        if (dedupKey) processedRecordMessages.delete(dedupKey);
        throw err;
      }
      return NextResponse.json({
        ok: true,
        action: body.action,
        transaction: { ...transaction, amount: Number(transaction.amount) },
      }, { status: 201 });
    }

    if (body.action === "recap_period") {
      const period = body.period || "today";
      const { start, end } = period === "month" ? getAppMonthRange() : period === "week" ? getAppWeekRange() : getAppDayRange();
      const items = await prisma.transaction.findMany({
        where: { userId: user.id, ...NOT_INTERNAL_MOVE, date: { gte: start, lt: end } },
        select: { type: true, amount: true, category: true },
      });
      let income = 0;
      let expense = 0;
      const byCategory = new Map<string, number>();
      for (const item of items) {
        const amount = Number(item.amount);
        if (item.type === "INCOME") income += amount;
        else {
          expense += amount;
          byCategory.set(item.category, (byCategory.get(item.category) || 0) + amount);
        }
      }
      const topCategories = [...byCategory.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([category, amount]) => ({ category, amount }));
      return NextResponse.json({
        ok: true,
        action: body.action,
        period,
        startDate: getAppDateKey(start),
        endDate: getAppDateKey(new Date(end.getTime() - 1)),
        income,
        expense,
        net: income - expense,
        count: items.length,
        topCategories,
      });
    }

    if (body.action === "recent_transactions") {
      const items = await prisma.transaction.findMany({
        where: { userId: user.id, ...NOT_INTERNAL_MOVE },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        take: 5,
      });
      return NextResponse.json({ ok: true, action: body.action, transactions: items.map(serializeTransaction) });
    }

    if (body.action === "budget_status") {
      const { start: dayStart, end: dayEnd } = getAppDayRange();
      const { start: monthStart, end: monthEnd } = getAppMonthRange();
      const [today, limits, monthByCategory] = await Promise.all([
        prisma.transaction.aggregate({
          where: { userId: user.id, type: "EXPENSE", ...NOT_INTERNAL_MOVE, date: { gte: dayStart, lt: dayEnd } },
          _sum: { amount: true },
        }),
        prisma.budgetLimit.findMany({ where: { userId: user.id }, orderBy: { category: "asc" } }),
        prisma.transaction.groupBy({
          by: ["category"],
          where: { userId: user.id, type: "EXPENSE", ...NOT_INTERNAL_MOVE, date: { gte: monthStart, lt: monthEnd } },
          _sum: { amount: true },
        }),
      ]);
      const spentByCategory = new Map(monthByCategory.map((item) => [item.category, Number(item._sum.amount || 0)]));
      return NextResponse.json({
        ok: true,
        action: body.action,
        dailyLimit: Number(user.dailyLimit),
        spentToday: Number(today._sum.amount || 0),
        categories: limits.map((item) => ({
          category: item.category,
          limit: Number(item.monthlyLimit),
          spent: spentByCategory.get(item.category) || 0,
        })),
      });
    }

    if (body.action === "last_bot_transaction" || body.action === "delete_bot_transaction") {
      const since = new Date(Date.now() - BOT_UNDO_WINDOW_MS);
      const where = {
        userId: user.id,
        source: "DYNA_AI" as const,
        createdAt: { gte: since },
        ...(body.action === "delete_bot_transaction" ? { id: body.transactionId } : {}),
      };
      if (body.action === "delete_bot_transaction" && !body.transactionId) {
        return NextResponse.json({ error: "Transaksi yang akan dihapus belum dipilih." }, { status: 400 });
      }
      const target = await prisma.transaction.findFirst({ where, orderBy: { createdAt: "desc" } });
      if (body.action === "last_bot_transaction") {
        return NextResponse.json({ ok: true, action: body.action, transaction: target ? serializeTransaction(target) : null });
      }
      if (!target) {
        return NextResponse.json({ error: "Transaksi tidak ditemukan atau sudah lewat 24 jam sejak dicatat." }, { status: 404 });
      }
      await prisma.transaction.delete({ where: { id: target.id } });
      return NextResponse.json({ ok: true, action: body.action, transaction: serializeTransaction(target) });
    }

    const { start, end } = getAppDayRange();
    const [transactions, allTransactions] = await Promise.all([
      prisma.transaction.findMany({
        where: { userId: user.id, ...NOT_INTERNAL_MOVE, date: { gte: start, lt: end } },
        orderBy: { date: "desc" },
      }),
      prisma.transaction.findMany({
        where: { userId: user.id },
        select: { type: true, source: true, amount: true },
      }),
    ]);
    const income = transactions.filter((item) => item.type === "INCOME").reduce((sum, item) => sum + Number(item.amount), 0);
    const expense = transactions.filter((item) => item.type === "EXPENSE").reduce((sum, item) => sum + Number(item.amount), 0);
    const walletBalance = allTransactions.reduce((sum, item) => item.source === "ACCOUNT"
      ? sum
      : sum + (item.type === "INCOME" ? Number(item.amount) : -Number(item.amount)), 0);
    return NextResponse.json({
      ok: true,
      action: "recap_today",
      income,
      expense,
      walletBalance,
      transactions: transactions.map((item) => ({ ...item, amount: Number(item.amount) })),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Permintaan bot WhatsApp gagal diproses.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
