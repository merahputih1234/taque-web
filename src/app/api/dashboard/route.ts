import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getPeriodRange, type Period } from "@/lib/format";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth-guard";
import { NOT_INTERNAL_MOVE } from "@/lib/internal-move";

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  try {
    const period = (request.nextUrl.searchParams.get("period") || "month") as Period;
    const dateFilter = getPeriodRange(period);
    const transactions = await prisma.transaction.findMany({
      where: { userId: user.id, ...NOT_INTERNAL_MOVE, ...(dateFilter ? { date: dateFilter } : {}) },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      include: { assetTransfer: { select: { id: true } } },
    });
    const totalIncome = transactions.filter((t) => t.type === "INCOME").reduce((sum, t) => sum + Number(t.amount), 0);
    const totalExpense = transactions.filter((t) => t.type === "EXPENSE").reduce((sum, t) => sum + Number(t.amount), 0);
    const [allTimeTransactions, savings, credits, goals, assets] = await Promise.all([
      prisma.transaction.findMany({ where: { userId: user.id }, select: { type: true, source: true, amount: true } }),
      prisma.savingsGoal.aggregate({ where: { userId: user.id }, _sum: { currentAmount: true } }),
      prisma.credit.findMany({ where: { userId: user.id, status: { not: "PAID" } }, orderBy: [{ dueDate: "asc" }], take: 1 }),
      prisma.savingsGoal.findMany({ where: { userId: user.id }, orderBy: [{ priority: "desc" }, { targetDate: "asc" }], take: 1 }),
      prisma.asset.findMany({
        where: { userId: user.id },
        orderBy: [{ createdAt: "desc" }],
        include: { transfers: { orderBy: { createdAt: "desc" }, take: 5 } },
      }),
    ]);
    const walletBalance = allTimeTransactions.reduce((sum, item) => item.source === "ACCOUNT"
      ? sum
      : sum + (item.type === "INCOME" ? Number(item.amount) : -Number(item.amount)), 0);
    const totalSavings = Number(savings._sum.currentAmount || 0);
    const totalAssets = assets.reduce((sum, asset) => sum + Number(asset.balance), 0);
    return NextResponse.json({
      today: new Date().toISOString(),
      period,
      totalIncome,
      totalExpense,
      walletBalance,
      totalSavings,
      totalAssets,
      totalWealth: walletBalance + totalSavings + totalAssets,
      assets: assets.map((asset) => ({
        ...asset,
        balance: Number(asset.balance),
        transfers: asset.transfers.map((transfer) => ({ ...transfer, amount: Number(transfer.amount) })),
      })),
      nearestCredit: credits[0] ? { ...credits[0], totalAmount: Number(credits[0].totalAmount), paidAmount: Number(credits[0].paidAmount) } : null,
      prioritySaving: goals[0] ? { ...goals[0], targetAmount: Number(goals[0].targetAmount), currentAmount: Number(goals[0].currentAmount) } : null,
      transactions: transactions.map(({ assetTransfer, ...t }) => ({ ...t, amount: Number(t.amount), assetLinked: Boolean(assetTransfer) })),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gagal memuat dashboard.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
