import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAppDayRange, getAppTimeKey } from "@/lib/datetime";
import { sendRecordNudges } from "@/lib/record-nudge";
import { NOT_INTERNAL_MOVE } from "@/lib/internal-move";

export async function POST(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || request.headers.get("x-cron-secret") !== cronSecret) {
    return NextResponse.json({ error: "Cron secret tidak valid." }, { status: 401 });
  }

  const now = new Date();
  // Record reminders run beside the recap, so a failure in one never blocks the other.
  const [response, nudges] = await Promise.all([
    sendDailyRecaps(now),
    sendRecordNudges(now).catch((error: unknown) => {
      console.error("[cron] record nudge failed", error);
      return { slot: null, nudged: 0, skipped: "error" };
    }),
  ]);
  if (nudges.nudged || nudges.skipped === "error") console.info("[cron] record nudge", nudges);
  return response;
}

async function sendDailyRecaps(now: Date) {
  const webhookUrl = process.env.WA_BOT_WEBHOOK_URL;
  const webhookSecret = process.env.WA_WEBHOOK_SECRET;
  const channelSettings = await prisma.whatsAppChannelSetting.findUnique({ where: { id: "global" } });
  if (channelSettings?.dailyRecapsEnabled === false) {
    return NextResponse.json({ ok: true, notified: 0, whatsappRecipients: 0, skipped: true });
  }
  const currentTime = getAppTimeKey(now);
  const { start, end } = getAppDayRange(now);
  const users = await prisma.user.findMany({ where: { recapEnabled: true, recapTime: currentTime, isFrozen: false } });
  const notifications: { phoneWa: string; name: string; income: number; expense: number; walletBalance: number }[] = [];

  for (const user of users) {
    const [transactions, allTimeTotals] = await Promise.all([
      prisma.transaction.findMany({
        where: { userId: user.id, ...NOT_INTERNAL_MOVE, date: { gte: start, lt: end } },
        select: { type: true, amount: true },
      }),
      prisma.transaction.groupBy({
        by: ["type"],
        where: { userId: user.id, source: { not: "ACCOUNT" } },
        _sum: { amount: true },
      }),
    ]);
    const income = transactions
      .filter((item) => item.type === "INCOME")
      .reduce((sum, item) => sum + Number(item.amount), 0);
    const expense = transactions
      .filter((item) => item.type === "EXPENSE")
      .reduce((sum, item) => sum + Number(item.amount), 0);
    const message = `Pemasukan hari ini: Rp ${income.toLocaleString("id-ID")}. Pengeluaran hari ini: Rp ${expense.toLocaleString("id-ID")}.`;
    await prisma.notification.create({
      data: { userId: user.id, type: "DAILY_RECAP", title: "Rekap Harian", message, scheduledFor: now },
    });
    if (user.phoneWa) {
      notifications.push({
        phoneWa: user.phoneWa,
        name: user.name,
        income,
        expense,
        walletBalance: allTimeTotals.reduce(
          (sum, item) => sum + (item.type === "INCOME" ? Number(item._sum.amount || 0) : -Number(item._sum.amount || 0)),
          0,
        ),
      });
    }
  }

  if (webhookUrl && notifications.length) {
    if (!webhookSecret) {
      return NextResponse.json({ error: "WA_WEBHOOK_SECRET belum dikonfigurasi." }, { status: 503 });
    }
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-webhook-secret": webhookSecret },
      body: JSON.stringify({
        type: "daily_recap",
        notifications,
        ...(channelSettings ? {
          channelRecap: {
            enabled: channelSettings.channelDailyRecapEnabled,
            phoneWa: channelSettings.dailyRecapPhone,
            channelUrl: channelSettings.channelUrl,
          },
        } : {}),
      }),
    });
    if (!response.ok) {
      return NextResponse.json({ error: "Bot WhatsApp gagal mengirim rekap harian." }, { status: 502 });
    }
  }

  return NextResponse.json({ ok: true, notified: users.length, whatsappRecipients: notifications.length });
}
