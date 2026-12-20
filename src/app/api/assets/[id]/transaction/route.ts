import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth-guard";
import { recordAccountTransaction } from "@/lib/asset-accounting";
import { getTransactionBudgetWarning } from "@/lib/transaction-budget";
import { prisma } from "@/lib/prisma";

const TransactionSchema = z.object({
  type: z.enum(["INCOME", "EXPENSE"]),
  amount: z.number().positive().multipleOf(0.01).max(9999999999999.99),
  date: z.string().datetime().or(z.string().date()),
  category: z.string().trim().min(1).max(60),
  description: z.string().trim().min(1).max(200),
  overrideBudget: z.boolean().default(false),
});

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();

  try {
    const body = TransactionSchema.parse(await request.json());
    const { id } = await params;
    const { overrideBudget, ...transaction } = body;
    if (transaction.type === "EXPENSE" && !overrideBudget) {
      const budgetWarning = await getTransactionBudgetWarning(user.id, Number(user.dailyLimit), transaction);
      if (budgetWarning) {
        return NextResponse.json({
          error: budgetWarning.scope === "daily"
            ? "Pengeluaran ini melewati batas harian."
            : `Pengeluaran kategori ${budgetWarning.category} melewati limit bulanan.`,
          budgetWarning,
        }, { status: 409 });
      }
    }

    const result = await prisma.$transaction(
      (tx) => recordAccountTransaction(tx, user.id, { assetId: id, ...transaction }),
      { isolationLevel: "Serializable" },
    );
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return NextResponse.json({ error: "Saldo baru saja berubah. Muat ulang lalu coba lagi." }, { status: 409 });
    }
    return NextResponse.json({ error: error instanceof Error ? error.message : "Transaksi rekening gagal disimpan." }, { status: 400 });
  }
}
