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
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  const transactions = await prisma.transaction.findMany({ where: { userId: user.id }, orderBy: { date: "desc" } });
  return NextResponse.json(transactions.map((t) => ({ ...t, amount: Number(t.amount) })));
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  try {
    const body = TransactionSchema.parse(await request.json());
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
    const transaction = await prisma.transaction.create({
      data: {
        userId: user.id,
        type: body.type,
        category: body.category,
        amount: body.amount,
        date: parseAppDate(body.date),
        description: body.description,
        source: body.source,
      },
    });
    return NextResponse.json({ ...transaction, amount: Number(transaction.amount) }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Transaksi gagal disimpan.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
