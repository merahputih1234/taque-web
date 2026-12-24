import { NextResponse, type NextRequest } from "next/server";
import { getAppDateKey, getAppDayRange, getAppTimeKey } from "@/lib/datetime";
import { prismaBase } from "@/lib/prisma-base";
import { isPushConfigured, sendPush } from "@/lib/push";
import { REMINDER_MESSAGE, reminderDue } from "@/lib/push-rules";

/**
 * Run every minute. At each user's reminder time (WIB), phones of users who recorded nothing
 * and did not reply "nihil" today get "Belum ada catatan hari ini" — once per day.
 */
export async function POST(request: NextRequest) {
  if (request.headers.get("x-cron-secret") !== process.env.CRON_SECRET) return NextResponse.json({ error: "Cron secret tidak valid." }, { status: 401 });
  if (!isPushConfigured()) return NextResponse.json({ ok: true, reminded: 0, skipped: "push_not_configured" });

  const now = new Date();
  const todayKey = getAppDateKey(now);
  const timeKey = getAppTimeKey(now);
  const { start, end } = getAppDayRange(now);
  const candidates = await prismaBase.user.findMany({
    where: {
      pushRecordReminder: true,
      pushReminderTime: timeKey,
      isFrozen: false,
      onboardingCompleted: true,
      pushDevices: { some: {} },
      transactions: { none: { date: { gte: start, lt: end } } },
      dailyCheckIns: { none: { dateKey: todayKey } },
    },
    select: { id: true, pushRecordReminder: true, pushReminderTime: true, pushReminderSentOn: true },
  });

  let reminded = 0;
  for (const user of candidates.filter((item) => reminderDue(item, todayKey, timeKey))) {
    // Claim the day first, so a retried cron minute finds nothing left to send.
    const claimed = await prismaBase.user.updateMany({
      where: { id: user.id, OR: [{ pushReminderSentOn: null }, { pushReminderSentOn: { not: todayKey } }] },
      data: { pushReminderSentOn: todayKey },
    });
    if (!claimed.count) continue;
    if (await sendPush(user.id, { type: "reminder", target: "record", ...REMINDER_MESSAGE })) reminded += 1;
  }
  return NextResponse.json({ ok: true, reminded });
}
