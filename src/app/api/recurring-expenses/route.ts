import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth-guard";
import { getAppDateKey } from "@/lib/datetime";
import { NOT_INTERNAL_MOVE } from "@/lib/internal-move";

const RecurringExpenseSchema = z.object({
  title: z.string().trim().min(1).max(80),
  amount: z.number().positive(),
  category: z.string().trim().min(1).max(60),
  dayOfMonth: z.number().int().min(1).max(31),
});

function normalizeTitle(value: string) {
  return value.trim().toLocaleLowerCase("id-ID").replace(/\s+/g, " ");
}

function findRecurringCandidates(
  transactions: { title: string; category: string; amount: unknown; date: Date }[],
  existing: { title: string; category: string; dayOfMonth: number }[],
) {
  const groups = new Map<string, typeof transactions>();
  for (const transaction of transactions) {
    const title = transaction.title.trim().replace(/\s+/g, " ");
    if (!title || title.toLocaleLowerCase("id-ID").startsWith("alokasi otomatis")) continue;
    const key = `${transaction.category.toLocaleLowerCase("id-ID")}|${normalizeTitle(title)}`;
    groups.set(key, [...(groups.get(key) || []), { ...transaction, title }]);
  }
  return [...groups.values()].flatMap((items) => {
    const months = new Set(items.map((item) => getAppDateKey(item.date).slice(0, 7)));
    if (months.size < 2) return [];
    const days = items.map((item) => Number(getAppDateKey(item.date).slice(8))).sort((a, b) => a - b);
    const dayOfMonth = days[Math.floor(days.length / 2)];
    if (days[days.length - 1] - days[0] > 4) return [];
    const first = items[0];
    if (existing.some((item) =>
      item.category === first.category
      && item.dayOfMonth === dayOfMonth
      && normalizeTitle(item.title) === normalizeTitle(first.title)
    )) return [];
    const average = items.reduce((sum, item) => sum + Number(item.amount), 0) / items.length;
    return [{
      title: first.title,
      category: first.category,
      amount: Math.max(1, Math.round(average / 1000) * 1000),
      dayOfMonth,
      occurrences: items.length,
    }];
  });
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  try {
    const since = new Date(Date.now() - 120 * 24 * 60 * 60 * 1000);
    const [routines, transactions] = await Promise.all([
      prisma.recurringExpense.findMany({ where: { userId: user.id }, orderBy: [{ dayOfMonth: "asc" }, { title: "asc" }] }),
      prisma.transaction.findMany({
        where: { userId: user.id, type: "EXPENSE", ...NOT_INTERNAL_MOVE, date: { gte: since }, description: { not: "" } },
        select: { description: true, category: true, amount: true, date: true },
      }),
    ]);
    const suggestions = findRecurringCandidates(
      transactions.map((item) => ({ title: item.description, category: item.category, amount: item.amount, date: item.date })),
      routines,
    );
    return NextResponse.json({
      routines: routines.map((item) => ({ ...item, amount: Number(item.amount) })),
      suggestions,
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal memuat tagihan rutin." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  try {
    const body = RecurringExpenseSchema.parse(await request.json());
    const routine = await prisma.recurringExpense.upsert({
      where: { userId_title_dayOfMonth: { userId: user.id, title: body.title, dayOfMonth: body.dayOfMonth } },
      create: { userId: user.id, ...body },
      update: { amount: body.amount, category: body.category, active: true, reminderEnabled: true },
    });
    return NextResponse.json({ ...routine, amount: Number(routine.amount) }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal menyimpan tagihan rutin." }, { status: 400 });
  }
}

export async function PATCH(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  try {
    const body = z.object({ id: z.string().min(1), active: z.boolean() }).parse(await request.json());
    const result = await prisma.recurringExpense.updateMany({
      where: { id: body.id, userId: user.id },
      data: { active: body.active },
    });
    if (result.count === 0) return NextResponse.json({ error: "Tagihan rutin tidak ditemukan." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal memperbarui tagihan rutin." }, { status: 400 });
  }
}
