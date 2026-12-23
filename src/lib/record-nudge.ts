import { prisma } from "@/lib/prisma";
import { getAppDateKey, getAppDayRange, getAppTimeKey } from "@/lib/datetime";
import { getTransactionStreak } from "@/lib/finance-insights";

export const DEFAULT_RECORD_NUDGE_TIMES = "10:00,13:00,16:00,19:00,21:30";
export const MAX_RECORD_NUDGES_PER_DAY = 6;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
// Skip a user who was nudged this recently, so a retried cron minute never sends twice.
const MIN_GAP_MS = 20 * 60 * 1000;
const BATCH_SIZE = 100;

/** "16:00, 10:00" → ["10:00", "16:00"]; null when a time is invalid or there are too many. */
export function parseRecordNudgeTimes(value: string): string[] | null {
  const times = [...new Set(value.split(",").map((item) => item.trim()).filter(Boolean))].sort();
  if (!times.length || times.length > MAX_RECORD_NUDGES_PER_DAY) return null;
  return times.every((time) => TIME_PATTERN.test(time)) ? times : null;
}

/** Dates the user was active: transaction days plus days reported as "nihil". */
export async function getActivityStreak(userId: string, now = new Date()) {
  const [transactions, checkIns] = await Promise.all([
    prisma.transaction.findMany({ where: { userId }, select: { date: true } }),
    prisma.dailyCheckIn.findMany({ where: { userId }, select: { dateKey: true } }),
  ]);
  const dates = [
    ...transactions.map((item) => item.date),
    ...checkIns.map((item) => new Date(`${item.dateKey}T12:00:00+07:00`)),
  ];
  return getTransactionStreak(dates, now);
}

type NudgeResult = { slot: number | null; nudged: number; skipped?: string };

/**
 * At each configured time, reminds users who have neither recorded a transaction
 * nor replied "nihil" today. Stops for a user as soon as either happens.
 */
export async function sendRecordNudges(now = new Date()): Promise<NudgeResult> {
  const settings = await prisma.whatsAppChannelSetting.findUnique({
    where: { id: "global" },
    select: { recordNudgeEnabled: true, recordNudgeTimes: true },
  });
  if (settings && !settings.recordNudgeEnabled) return { slot: null, nudged: 0, skipped: "disabled" };

  const times = parseRecordNudgeTimes(settings?.recordNudgeTimes ?? DEFAULT_RECORD_NUDGE_TIMES)
    ?? parseRecordNudgeTimes(DEFAULT_RECORD_NUDGE_TIMES)!;
  const slot = times.indexOf(getAppTimeKey(now));
  if (slot === -1) return { slot: null, nudged: 0 };

  const webhookUrl = process.env.WA_BOT_WEBHOOK_URL?.trim();
  const webhookSecret = process.env.WA_WEBHOOK_SECRET?.trim();
  if (!webhookUrl || !webhookSecret) return { slot, nudged: 0, skipped: "bot_not_configured" };

  const { start, end } = getAppDayRange(now);
  const todayKey = getAppDateKey(now);
  const users = await prisma.user.findMany({
    where: {
      reminderEnabled: true,
      onboardingCompleted: true,
      isFrozen: false,
      phoneWa: { not: null },
      OR: [{ lastRecordNudgeAt: null }, { lastRecordNudgeAt: { lt: new Date(now.getTime() - MIN_GAP_MS) } }],
      // Anything recorded today, or a transaction dated today, counts as having recorded.
      transactions: { none: { OR: [{ createdAt: { gte: start, lt: end } }, { date: { gte: start, lt: end } }] } },
      dailyCheckIns: { none: { dateKey: todayKey } },
    },
    select: { id: true, name: true, phoneWa: true },
  });
  if (!users.length) return { slot, nudged: 0 };

  const notifications = await Promise.all(users.map(async (user) => ({
    userId: user.id,
    phoneWa: user.phoneWa!,
    name: user.name,
    level: slot + 1,
    total: times.length,
    streak: await getActivityStreak(user.id, now),
  })));

  let nudged = 0;
  for (let index = 0; index < notifications.length; index += BATCH_SIZE) {
    const batch = notifications.slice(index, index + BATCH_SIZE);
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-webhook-secret": webhookSecret },
      body: JSON.stringify({ type: "record_nudge", notifications: batch }),
      signal: AbortSignal.timeout(5 * 60_000),
    });
    // 502 means some recipients failed while the rest were sent: still mark the batch, so nobody gets a duplicate.
    if (!response.ok && response.status !== 502) {
      throw new Error(`Bot WhatsApp menolak pengingat mencatat (status ${response.status}).`);
    }
    await prisma.user.updateMany({
      where: { id: { in: batch.map((item) => item.userId) } },
      data: { lastRecordNudgeAt: now },
    });
    nudged += batch.length;
  }
  return { slot, nudged };
}
