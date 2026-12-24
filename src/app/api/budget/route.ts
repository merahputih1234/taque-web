import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth-guard";
import { getAppDayRange, getAppMonthRange } from "@/lib/datetime";
import { NOT_INTERNAL_MOVE } from "@/lib/internal-move";

const BudgetSchema = z.object({
  dailyLimit: z.number().nonnegative(),
  categories: z.array(z.object({
    category: z.string().trim().min(1),
    monthlyLimit: z.number().positive(),
  })),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  try {
    const { start: today, end: tomorrow } = getAppDayRange();
    const { start: monthStart, end: nextMonth } = getAppMonthRange();
    const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
    const [limits, todayExpenses, monthExpenses, recentExpenses] = await Promise.all([
      prisma.budgetLimit.findMany({ where: { userId: user.id }, orderBy: { category: "asc" } }),
      prisma.transaction.aggregate({ where: { userId: user.id, type: "EXPENSE", ...NOT_INTERNAL_MOVE, date: { gte: today, lt: tomorrow } }, _sum: { amount: true } }),
      prisma.transaction.findMany({ where: { userId: user.id, type: "EXPENSE", ...NOT_INTERNAL_MOVE, date: { gte: monthStart, lt: nextMonth } }, select: { category: true, amount: true } }),
      prisma.transaction.findMany({ where: { userId: user.id, type: "EXPENSE", ...NOT_INTERNAL_MOVE, date: { gte: fourteenDaysAgo, lt: tomorrow } }, select: { category: true, amount: true } }),
    ]);
    const spentByCategory = new Map<string, number>();
    for (const item of monthExpenses) spentByCategory.set(item.category, (spentByCategory.get(item.category) || 0) + Number(item.amount));
    const recentByCategory = new Map<string, number>();
    for (const item of recentExpenses) recentByCategory.set(item.category, (recentByCategory.get(item.category) || 0) + Number(item.amount));
    const limitsByCategory = new Map(limits.map((limit) => [limit.category, limit]));
    const categories = [...new Set([...limitsByCategory.keys(), ...recentByCategory.keys()])].sort().map((category) => {
      const limit = limitsByCategory.get(category);
      const monthlyLimit = Number(limit?.monthlyLimit || 0);
      const spent = spentByCategory.get(category) || 0;
      const suggestedMonthlyLimit = Math.round(((recentByCategory.get(category) || 0) / 14 * 30) / 1000) * 1000;
      return {
        id: limit?.id || `suggestion-${category}`,
        category,
        monthlyLimit,
        spent,
        remaining: monthlyLimit ? monthlyLimit - spent : 0,
        suggestedMonthlyLimit,
      };
    });
    return NextResponse.json({
      dailyLimit: Number(user.dailyLimit),
      dailySpent: Number(todayExpenses._sum.amount || 0),
      categories,
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal memuat budget." }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  try {
    const body = BudgetSchema.parse(await request.json());
    const categories = [...new Map(body.categories.map((item) => [item.category, item])).values()];
    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: user.id }, data: { dailyLimit: body.dailyLimit } });
      for (const item of categories) {
        await tx.budgetLimit.upsert({
          where: { userId_category: { userId: user.id, category: item.category } },
          create: { userId: user.id, category: item.category, monthlyLimit: item.monthlyLimit },
          update: { monthlyLimit: item.monthlyLimit },
        });
      }
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal menyimpan budget." }, { status: 400 });
  }
}
