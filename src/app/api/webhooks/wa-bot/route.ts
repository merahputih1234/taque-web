import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseDynaMessage } from "@/lib/dyna";
import { isAdminEmail } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { getTransactionBudgetWarning } from "@/lib/transaction-budget";
import { getAppDayRange, parseAppDate } from "@/lib/datetime";
import { formatAssetSummary } from "@/lib/asset-summary";
import { parseReceiptImage } from "@/lib/receipt-ocr";
import { recordAccountTransaction, transferAssetWithWallet, transferBetweenAssets } from "@/lib/asset-accounting";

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
  ]).default("recap_today"),
  senderId: z.string().trim().min(7).max(32),
  messageId: z.string().trim().min(1).max(128).optional(),
  message: z.string().trim().min(2).max(500).optional(),
  transaction: TransactionSchema.optional(),
  overrideBudget: z.boolean().default(false),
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
            date: parseAppDate(body.transaction.date),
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

    const { start, end } = getAppDayRange();
    const [transactions, allTransactions] = await Promise.all([
      prisma.transaction.findMany({
        where: { userId: user.id, source: { not: "ASSET" }, date: { gte: start, lt: end } },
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
