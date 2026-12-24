import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getTransactionBudgetWarning } from "@/lib/transaction-budget";
import { z } from "zod";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth-guard";
import { parseAppDate } from "@/lib/datetime";

const TransactionSchema = z.object({
  type: z.enum(["INCOME", "EXPENSE"]),
  category: z.string().trim().min(1),
  amount: z.number().positive(),
  date: z.string().datetime().or(z.string().date()),
  description: z.string().trim().default(""),
  source: z.enum(["MANUAL", "DYNA_AI", "OCR", "SAVINGS", "CREDIT"]).default("MANUAL"),
  overrideBudget: z.boolean().default(false),
  clientRequestId: z.string().uuid().optional(),
  ownerId: z.string().optional(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  const transactions = await prisma.transaction.findMany({
    where: { userId: user.id },
    orderBy: { date: "desc" },
    include: { assetTransfer: { select: { id: true } } },
  });
  return NextResponse.json(transactions.map(({ assetTransfer, ...t }) => ({ ...t, amount: Number(t.amount), assetLinked: Boolean(assetTransfer) })));
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  let parsedBody: z.infer<typeof TransactionSchema> | null = null;
  try {
    const body = TransactionSchema.parse(await request.json());
    parsedBody = body;
    if (body.ownerId && body.ownerId !== user.id) {
      return NextResponse.json({ error: "Antrean offline ini milik akun lain." }, { status: 403 });
    }
    if (body.clientRequestId) {
      const existing = await prisma.transaction.findUnique({
        where: { userId_clientRequestId: { userId: user.id, clientRequestId: body.clientRequestId } },
      });
      if (existing) return NextResponse.json({ ...existing, amount: Number(existing.amount) });
    }
    if (body.type === "EXPENSE" && !body.overrideBudget) {
      const budgetWarning = await getTransactionBudgetWarning(user.id, Number(user.dailyLimit), body);
      if (budgetWarning) {
        return NextResponse.json({
          error: budgetWarning.scope === "daily"
            ? "Pengeluaran ini melewati batas harian."
            : `Pengeluaran kategori ${budgetWarning.category} melewati limit bulanan.`,
          budgetWarning,
        }, { status: 409 });
      }
    }
    const transaction = await prisma.$transaction(async (tx) => {
      const currentTotals = body.type === "INCOME" && body.source !== "SAVINGS"
        ? await tx.transaction.groupBy({
            by: ["type"],
            where: { userId: user.id, source: { not: "ACCOUNT" } },
            _sum: { amount: true },
          })
        : [];
      const currentBalance = currentTotals.reduce(
        (sum, item) => sum + (item.type === "INCOME" ? Number(item._sum.amount || 0) : -Number(item._sum.amount || 0)),
        0,
      );
      const created = await tx.transaction.create({
        data: {
          userId: user.id,
          clientRequestId: body.clientRequestId,
          type: body.type,
          category: body.category,
          amount: body.amount,
          date: parseAppDate(body.date),
          description: body.description,
          source: body.source,
        },
      });
      if (body.type !== "INCOME" || body.source === "SAVINGS") return created;

      const goals = await tx.savingsGoal.findMany({
        where: { userId: user.id, autoAllocateEnabled: true },
        orderBy: [{ priority: "desc" }, { targetDate: "asc" }],
      });
      let available = Math.min(body.amount, Math.max(0, currentBalance + body.amount));
      for (const goal of goals) {
        if (Number(goal.currentAmount) >= Number(goal.targetAmount)) continue;
        const allocation = Math.min(
          available,
          Number(goal.autoAllocateAmount),
          Number(goal.targetAmount) - Number(goal.currentAmount),
        );
        if (allocation <= 0) continue;
        const updatedGoal = await tx.savingsGoal.updateMany({
          where: { id: goal.id, currentAmount: goal.currentAmount },
          data: { currentAmount: { increment: allocation } },
        });
        if (updatedGoal.count === 0) continue;
        const note = "Alokasi otomatis dari pemasukan";
        await tx.savingsLog.create({
          data: { goalId: goal.id, type: "DEPOSIT", amount: allocation, notes: note, createdAt: created.date },
        });
        await tx.transaction.create({
          data: {
            userId: user.id,
            type: "EXPENSE",
            category: "Tabungan",
            amount: allocation,
            date: created.date,
            description: `${note} · ${goal.name}`,
            source: "SAVINGS",
            isRead: true,
          },
        });
        available -= allocation;
      }
      return created;
    });
    return NextResponse.json({ ...transaction, amount: Number(transaction.amount) }, { status: 201 });
  } catch (error) {
    if (
      typeof error === "object"
      && error !== null
      && "code" in error
      && error.code === "P2002"
    ) {
      if (parsedBody?.clientRequestId) {
        const existing = await prisma.transaction.findUnique({
          where: { userId_clientRequestId: { userId: user.id, clientRequestId: parsedBody.clientRequestId } },
        });
        if (existing) return NextResponse.json({ ...existing, amount: Number(existing.amount) });
      }
    }
    const message = error instanceof Error ? error.message : "Transaksi gagal disimpan.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
