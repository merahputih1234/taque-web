import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getPeriodRange, type Period } from "@/lib/format";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth-guard";

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  try {
    const period = (request.nextUrl.searchParams.get("period") || "month") as Period;
    const dateFilter = getPeriodRange(period);
    const transactions = await prisma.transaction.findMany({
      where: { userId: user.id, ...(dateFilter ? { date: dateFilter } : {}) },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    });
    const totalIncome = transactions.filter((t) => t.type === "INCOME").reduce((sum, t) => sum + Number(t.amount), 0);
    const totalExpense = transactions.filter((t) => t.type === "EXPENSE").reduce((sum, t) => sum + Number(t.amount), 0);
    const [allTimeTransactions, savings, credits, goals] = await Promise.all([
      prisma.transaction.findMany({ where: { userId: user.id }, select: { type: true, amount: true } }),
      prisma.savingsGoal.aggregate({ where: { userId: user.id }, _sum: { currentAmount: true } }),
      prisma.credit.findMany({ where: { userId: user.id, status: { not: "PAID" } }, orderBy: [{ dueDate: "asc" }], take: 1 }),
      prisma.savingsGoal.findMany({ where: { userId: user.id }, orderBy: [{ priority: "desc" }, { targetDate: "asc" }], take: 1 }),
    ]);
    const walletBalance = allTimeTransactions.reduce((sum, item) => sum + (item.type === "INCOME" ? Number(item.amount) : -Number(item.amount)), 0);
    const totalSavings = Number(savings._sum.currentAmount || 0);
    return NextResponse.json({
      today: new Date().toISOString(),
      period,
      totalIncome,
      totalExpense,
      walletBalance,
      totalSavings,
      totalWealth: walletBalance + totalSavings,
      nearestCredit: credits[0] ? { ...credits[0], totalAmount: Number(credits[0].totalAmount), paidAmount: Number(credits[0].paidAmount) } : null,
      prioritySaving: goals[0] ? { ...goals[0], targetAmount: Number(goals[0].targetAmount), currentAmount: Number(goals[0].currentAmount) } : null,
      transactions: transactions.map((t) => ({ ...t, amount: Number(t.amount) })),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gagal memuat dashboard.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
