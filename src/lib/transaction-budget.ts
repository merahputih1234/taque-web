import { prisma } from "@/lib/prisma";
import { getAppDateRange, getAppMonthRange, parseAppDate } from "@/lib/datetime";
import { NOT_INTERNAL_MOVE } from "@/lib/internal-move";

type TransactionDraft = {
  type: "INCOME" | "EXPENSE";
  category: string;
  amount: number;
  date: string;
};

export type BudgetWarning = {
  scope: "daily" | "category";
  limit: number;
  spent: number;
  proposed: number;
  category?: string;
};

export async function getTransactionBudgetWarning(
  userId: string,
  dailyLimit: number,
  transaction: TransactionDraft,
): Promise<BudgetWarning | null> {
  if (transaction.type !== "EXPENSE") return null;

  const date = parseAppDate(transaction.date);
  const { start: dayStart, end: dayEnd } = getAppDateRange(transaction.date);
  const { start: monthStart, end: monthEnd } = getAppMonthRange(date);
  const [daily, categoryBudget, categorySpent] = await Promise.all([
    prisma.transaction.aggregate({
      where: { userId, type: "EXPENSE", ...NOT_INTERNAL_MOVE, date: { gte: dayStart, lt: dayEnd } },
      _sum: { amount: true },
    }),
    prisma.budgetLimit.findUnique({
      where: { userId_category: { userId, category: transaction.category } },
    }),
    prisma.transaction.aggregate({
      where: { userId, type: "EXPENSE", ...NOT_INTERNAL_MOVE, category: transaction.category, date: { gte: monthStart, lt: monthEnd } },
      _sum: { amount: true },
    }),
  ]);
  const dailySpent = Number(daily._sum.amount || 0);
  const categoryMonthlySpent = Number(categorySpent._sum.amount || 0);

  if (dailyLimit > 0 && dailySpent + transaction.amount > dailyLimit) {
    return { scope: "daily", limit: dailyLimit, spent: dailySpent, proposed: transaction.amount };
  }
  if (categoryBudget && categoryMonthlySpent + transaction.amount > Number(categoryBudget.monthlyLimit)) {
    return {
      scope: "category",
      category: transaction.category,
      limit: Number(categoryBudget.monthlyLimit),
      spent: categoryMonthlySpent,
      proposed: transaction.amount,
    };
  }
  return null;
}
