import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth-guard";
import { getAppDayRange, getAppMonthRange } from "@/lib/datetime";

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
    const [limits, todayExpenses, monthExpenses] = await Promise.all([
      prisma.budgetLimit.findMany({ where: { userId: user.id }, orderBy: { category: "asc" } }),
      prisma.transaction.aggregate({ where: { userId: user.id, type: "EXPENSE", source: { not: "ASSET" }, date: { gte: today, lt: tomorrow } }, _sum: { amount: true } }),
      prisma.transaction.findMany({ where: { userId: user.id, type: "EXPENSE", source: { not: "ASSET" }, date: { gte: monthStart, lt: nextMonth } }, select: { category: true, amount: true } }),
    ]);
    const categories = limits.map((limit) => {
      const spent = monthExpenses.filter((item) => item.category === limit.category).reduce((sum, item) => sum + Number(item.amount), 0);
      return { id: limit.id, category: limit.category, monthlyLimit: Number(limit.monthlyLimit), spent, remaining: Number(limit.monthlyLimit) - spent };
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
