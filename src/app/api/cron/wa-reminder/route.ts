import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAppDateKey, getAppDateRange } from "@/lib/datetime";

export async function POST(request: NextRequest) {
  if (request.headers.get("x-cron-secret") !== process.env.CRON_SECRET) return NextResponse.json({ error: "Cron secret tidak valid." }, { status: 401 });
  if (!process.env.WA_BOT_WEBHOOK_URL) return NextResponse.json({ error: "WA_BOT_WEBHOOK_URL belum dikonfigurasi." }, { status: 503 });
  if (!process.env.WA_WEBHOOK_SECRET) return NextResponse.json({ error: "WA_WEBHOOK_SECRET belum dikonfigurasi." }, { status: 503 });
  const dueDateKey = getAppDateKey(new Date(Date.now() + 7 * 86_400_000));
  const { end: dueDateEnd } = getAppDateRange(dueDateKey);
  const credits = await prisma.credit.findMany({ where: { status: { not: "PAID" }, dueDate: { lt: dueDateEnd }, user: { isFrozen: false } }, include: { user: true } });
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
  return NextResponse.json({ ok: true, reminded: payload.credits.length });
}
