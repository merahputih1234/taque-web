import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAppDateKey, getAppDateRange } from "@/lib/datetime";

export async function POST(request: NextRequest) {
  if (request.headers.get("x-cron-secret") !== process.env.CRON_SECRET) return NextResponse.json({ error: "Cron secret tidak valid." }, { status: 401 });
  const whatsappSettings = await prisma.whatsAppChannelSetting.findUnique({
    where: { id: "global" },
    select: { creditRemindersEnabled: true, recurringRemindersEnabled: true },
  });
  const creditRemindersEnabled = whatsappSettings?.creditRemindersEnabled ?? true;
  const recurringRemindersEnabled = whatsappSettings?.recurringRemindersEnabled ?? true;
  if (!creditRemindersEnabled && !recurringRemindersEnabled) {
    return NextResponse.json({ ok: true, reminded: 0, recurringReminders: 0, skipped: true });
  }
  if (!process.env.WA_BOT_WEBHOOK_URL) return NextResponse.json({ error: "WA_BOT_WEBHOOK_URL belum dikonfigurasi." }, { status: 503 });
  if (!process.env.WA_WEBHOOK_SECRET) return NextResponse.json({ error: "WA_WEBHOOK_SECRET belum dikonfigurasi." }, { status: 503 });
  const dueDateKey = getAppDateKey(new Date(Date.now() + 7 * 86_400_000));
  const { end: dueDateEnd } = getAppDateRange(dueDateKey);
  const credits = creditRemindersEnabled
    ? await prisma.credit.findMany({ where: { status: { not: "PAID" }, dueDate: { lt: dueDateEnd }, user: { isFrozen: false, reminderEnabled: true } }, include: { user: true } })
    : [];
  const payload = {
    type: "wa_reminder",
    credits: credits
      .filter((item) => item.personWa)
      .map((item) => ({
        title: item.title,
        personName: item.personName,
        personWa: item.personWa,
        dueDate: item.dueDate,
        remainingAmount: Number(item.totalAmount) - Number(item.paidAmount),
      })),
  };
  const response = await fetch(process.env.WA_BOT_WEBHOOK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-webhook-secret": process.env.WA_WEBHOOK_SECRET },
    body: JSON.stringify(payload),
  });
  if (!response.ok) return NextResponse.json({ error: "Bot WhatsApp gagal mengirim pengingat." }, { status: 502 });

  const todayKey = getAppDateKey(new Date());
  const [year, month, day] = todayKey.split("-").map(Number);
  const monthKey = todayKey.slice(0, 7);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const recurring = recurringRemindersEnabled ? await prisma.recurringExpense.findMany({
    where: {
      active: true,
      reminderEnabled: true,
      OR: [{ lastReminderMonth: null }, { lastReminderMonth: { not: monthKey } }],
      user: { isFrozen: false, reminderEnabled: true, phoneWa: { not: null } },
    },
    include: { user: { select: { name: true, phoneWa: true } } },
  }) : [];
  const reminders = recurring
    .filter((item) => Math.min(item.dayOfMonth, lastDay) === day && item.user.phoneWa)
    .map((item) => ({
      id: item.id,
      phoneWa: item.user.phoneWa!,
      name: item.user.name,
      title: item.title,
      category: item.category,
      amount: Number(item.amount),
    }));

  if (reminders.length) {
    for (let index = 0; index < reminders.length; index += 100) {
      const recurringResponse = await fetch(process.env.WA_BOT_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-webhook-secret": process.env.WA_WEBHOOK_SECRET },
        body: JSON.stringify({ type: "recurring_reminder", notifications: reminders.slice(index, index + 100) }),
      });
      if (!recurringResponse.ok) return NextResponse.json({ error: "Bot WhatsApp gagal mengirim pengingat tagihan rutin." }, { status: 502 });
    }
    await prisma.recurringExpense.updateMany({
      where: { id: { in: reminders.map((item) => item.id) } },
      data: { lastReminderMonth: monthKey },
    });
  }
  return NextResponse.json({ ok: true, reminded: payload.credits.length, recurringReminders: reminders.length });
}
