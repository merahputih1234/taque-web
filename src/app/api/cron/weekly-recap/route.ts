import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAppDateKey, getAppTimeKey, getAppWeekRange } from "@/lib/datetime";
import { getTransactionStreak } from "@/lib/finance-insights";
import { NOT_INTERNAL_MOVE } from "@/lib/internal-move";

function sumExpenses(transactions: { amount: unknown }[]) {
  return transactions.reduce((sum, item) => sum + Number(item.amount), 0);
}

function categoryTotals(transactions: { category: string; amount: unknown }[]) {
  const totals = new Map<string, number>();
  for (const transaction of transactions) {
    totals.set(transaction.category, (totals.get(transaction.category) || 0) + Number(transaction.amount));
  }
  return totals;
}

export async function POST(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || request.headers.get("x-cron-secret") !== cronSecret) {
    return NextResponse.json({ error: "Cron secret tidak valid." }, { status: 401 });
  }

  const whatsappSettings = await prisma.whatsAppChannelSetting.findUnique({
    where: { id: "global" },
    select: { weeklyRecapEnabled: true },
  });
  if (whatsappSettings?.weeklyRecapEnabled === false) {
    return NextResponse.json({ ok: true, skipped: true, reason: "Rekap mingguan dinonaktifkan oleh admin." });
  }

  const now = new Date();
  const currentWeek = getAppWeekRange(now);
  if (getAppDateKey(now) !== getAppDateKey(currentWeek.start) || getAppTimeKey(now) < "08:00") {
    return NextResponse.json({ ok: true, skipped: true, reason: "Rekap mingguan dikirim Senin mulai pukul 08.00 WIB." });
  }

  const reportStart = new Date(currentWeek.start.getTime() - 7 * 24 * 60 * 60 * 1000);
  const comparisonStart = new Date(reportStart.getTime() - 7 * 24 * 60 * 60 * 1000);
  const users = await prisma.user.findMany({
    where: { recapEnabled: true, isFrozen: false, phoneWa: { not: null } },
    select: { id: true, name: true, phoneWa: true, dailyLimit: true },
  });
  const notifications: {
    userId: string;
    phoneWa: string;
    name: string;
    weeklyExpense: number;
    topCategory: string;
    topCategoryExpense: number;
    previousCategoryExpense: number;
    weeklyBudgetRemaining: number;
    streakCount: number;
  }[] = [];

  for (const user of users) {
    const alreadySent = await prisma.notification.findFirst({
      where: { userId: user.id, type: "WEEKLY_RECAP", scheduledFor: { gte: reportStart, lt: currentWeek.start } },
      select: { id: true },
    });
    if (alreadySent || !user.phoneWa?.trim()) continue;

    const [weekExpenses, priorExpenses, allDates] = await Promise.all([
      prisma.transaction.findMany({
        where: { userId: user.id, type: "EXPENSE", ...NOT_INTERNAL_MOVE, date: { gte: reportStart, lt: currentWeek.start } },
        select: { category: true, amount: true },
      }),
      prisma.transaction.findMany({
        where: { userId: user.id, type: "EXPENSE", ...NOT_INTERNAL_MOVE, date: { gte: comparisonStart, lt: reportStart } },
        select: { category: true, amount: true },
      }),
      prisma.transaction.findMany({ where: { userId: user.id }, select: { date: true } }),
    ]);
    const totals = categoryTotals(weekExpenses);
    const [topCategory, topCategoryExpense] = [...totals.entries()].sort((a, b) => b[1] - a[1])[0] || ["Belum ada", 0];
    notifications.push({
      userId: user.id,
      phoneWa: user.phoneWa.trim(),
      name: user.name,
      weeklyExpense: sumExpenses(weekExpenses),
      topCategory,
      topCategoryExpense,
      previousCategoryExpense: categoryTotals(priorExpenses).get(topCategory) || 0,
      weeklyBudgetRemaining: Number(user.dailyLimit) * 7 - sumExpenses(weekExpenses),
      streakCount: getTransactionStreak(allDates.map((item) => item.date), now),
    });
  }

  const webhookUrl = process.env.WA_BOT_WEBHOOK_URL;
  const webhookSecret = process.env.WA_WEBHOOK_SECRET;
  if (notifications.length) {
    if (!webhookUrl) return NextResponse.json({ error: "WA_BOT_WEBHOOK_URL belum dikonfigurasi." }, { status: 503 });
    if (!webhookSecret) return NextResponse.json({ error: "WA_WEBHOOK_SECRET belum dikonfigurasi." }, { status: 503 });
    for (let index = 0; index < notifications.length; index += 100) {
      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-webhook-secret": webhookSecret },
        body: JSON.stringify({ type: "weekly_recap", notifications: notifications.slice(index, index + 100) }),
      });
      if (!response.ok) return NextResponse.json({ error: "Bot WhatsApp gagal mengirim rekap mingguan." }, { status: 502 });
    }
  }

  for (const recipient of notifications) {
    await prisma.notification.create({
      data: {
        userId: recipient.userId,
        type: "WEEKLY_RECAP",
        title: "Rekap Mingguan",
        message: `Pengeluaran ${recipient.weeklyExpense}; kategori terboros ${recipient.topCategory}; sisa anggaran ${recipient.weeklyBudgetRemaining}; streak ${recipient.streakCount} hari.`,
        scheduledFor: reportStart,
      },
    });
  }

  return NextResponse.json({ ok: true, notified: notifications.length });
}
