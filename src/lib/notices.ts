import type { AppNotificationKind } from "@prisma/client";
import { getAppDayRange } from "@/lib/datetime";
import { NOTICE_GROUPS, creditDueNotice, targetDeadlineNotice, type NoticeDraft, type NoticeGroup } from "@/lib/notice-rules";
import { prismaBase } from "@/lib/prisma-base";
import { sendPush, sendPushToUsers } from "@/lib/push";

/** Entries older than this leave the Notifikasi tab. */
const KEEP_DAYS = 90;
/** How long a hook waits before reading the row it reports on, so the write's transaction has committed. */
const NOTICE_DELAY_MS = 1500;
const RETRY_DELAY_MS = 5000;
/** FCM data messages are capped at 4 KB; the tab shows the whole text. */
const PUSH_BODY_MAX = 400;
const DAY_MS = 86_400_000;

export type NoticeItem = {
  id: string;
  kind: AppNotificationKind;
  title: string;
  body: string;
  target: string | null;
  createdAt: string;
  read: boolean;
};

function pushBody(body: string) {
  return body.length > PUSH_BODY_MAX ? `${body.slice(0, PUSH_BODY_MAX - 1)}…` : body;
}

/**
 * Saves the entry in the user's Notifikasi tab and sends it to their phones (unless push is false).
 * An entry whose dedupeKey was saved before sends nothing. Never throws.
 */
export async function deliverNotice(userId: string, draft: NoticeDraft, options: { refId?: string; push?: boolean } = {}) {
  try {
    if (draft.dedupeKey) {
      const seen = await prismaBase.appNotification.findUnique({ where: { userId_dedupeKey: { userId, dedupeKey: draft.dedupeKey } }, select: { id: true } });
      if (seen) return null;
    }
    const row = await prismaBase.appNotification.create({
      data: { userId, kind: draft.kind, title: draft.title, body: draft.body, target: draft.target, refId: options.refId, dedupeKey: draft.dedupeKey },
    });
    if (options.push !== false) {
      await sendPush(userId, {
        type: "notice", kind: draft.kind, title: draft.title, body: pushBody(draft.body), target: draft.target, id: row.id,
        urgent: draft.urgent ? "1" : undefined,
      });
    }
    return row;
  } catch (error) {
    // P2002: the same reminder raced in from another cron minute; it was sent once.
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") return null;
    console.error("[notice] gagal menyimpan:", error instanceof Error ? error.message : error);
    return null;
  }
}

export type PendingNotice = { userId: string; draft: NoticeDraft; refId?: string };

/**
 * For the live-sync hook: [build] runs once the write has had time to commit and re-reads the row it reports on.
 * It returns null while that row is not visible (then it is tried once more), [] when there is nothing to say.
 */
export function queueNotices(build: () => Promise<PendingNotice[] | null>) {
  const run = async (lastTry: boolean) => {
    const notices = await build();
    if (notices === null) {
      if (!lastTry) setTimeout(() => void run(true).catch(report), RETRY_DELAY_MS);
      return;
    }
    for (const notice of notices) await deliverNotice(notice.userId, notice.draft, { refId: notice.refId });
  };
  const report = (error: unknown) => console.error("[notice] hook:", error instanceof Error ? error.message : error);
  setTimeout(() => void run(false).catch(report), NOTICE_DELAY_MS);
}

/** A deleted transaction takes its "tercatat" entry with it. */
export async function forgetNotices(refId: string) {
  await prismaBase.appNotification.deleteMany({ where: { refId, kind: { not: "ANNOUNCEMENT" } } });
}

export async function listNotices(userId: string, options: { before?: Date; limit: number; group?: NoticeGroup }) {
  const kinds = NOTICE_GROUPS[options.group ?? "semua"];
  const [rows, unread] = await Promise.all([
    options.limit > 0
      ? prismaBase.appNotification.findMany({
        where: { userId, ...(kinds ? { kind: { in: [...kinds] } } : {}), ...(options.before ? { createdAt: { lt: options.before } } : {}) },
        orderBy: { createdAt: "desc" },
        take: options.limit,
        select: { id: true, kind: true, title: true, body: true, target: true, createdAt: true, readAt: true },
      })
      : [],
    prismaBase.appNotification.count({ where: { userId, readAt: null } }),
  ]);
  const items: NoticeItem[] = rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    title: row.title,
    body: row.body,
    target: row.target,
    createdAt: row.createdAt.toISOString(),
    read: row.readAt !== null,
  }));
  const last = rows.at(-1);
  return { items, unread, nextBefore: rows.length === options.limit && last ? last.createdAt.toISOString() : null };
}

/** Marks the given entries, or all of them, as seen. */
export async function markNoticesRead(userId: string, ids: string[] | "all") {
  const result = await prismaBase.appNotification.updateMany({
    where: { userId, readAt: null, ...(ids === "all" ? {} : { id: { in: ids } }) },
    data: { readAt: new Date() },
  });
  return result.count;
}

/** Copies an announcement into every unfrozen account's tab and sends it to their phones. */
export async function sendAnnouncement(input: { title: string; body: string; createdBy: string }) {
  const users = await prismaBase.user.findMany({ where: { isFrozen: false }, select: { id: true } });
  const userIds = users.map((user) => user.id);
  const announcement = await prismaBase.announcement.create({
    data: { title: input.title, body: input.body, createdBy: input.createdBy, sentTo: userIds.length },
  });
  for (let index = 0; index < userIds.length; index += 1000) {
    await prismaBase.appNotification.createMany({
      data: userIds.slice(index, index + 1000).map((userId) => ({
        userId, kind: "ANNOUNCEMENT" as const, title: input.title, body: input.body, target: "notifikasi", refId: announcement.id,
      })),
    });
  }
  const phones = await sendPushToUsers(userIds, {
    type: "notice", kind: "ANNOUNCEMENT", title: input.title, body: pushBody(input.body), target: "notifikasi", id: announcement.id,
  });
  return { announcement, phones };
}

export async function listAnnouncements(take = 30) {
  const announcements = await prismaBase.announcement.findMany({ orderBy: { createdAt: "desc" }, take });
  const seen = announcements.length
    ? await prismaBase.appNotification.groupBy({
      by: ["refId"],
      where: { kind: "ANNOUNCEMENT", refId: { in: announcements.map((item) => item.id) }, readAt: { not: null } },
      _count: { _all: true },
    })
    : [];
  const seenBy = new Map(seen.map((row) => [row.refId, row._count._all]));
  return announcements.map((item) => ({
    id: item.id,
    title: item.title,
    body: item.body,
    sentTo: item.sentTo,
    seen: seenBy.get(item.id) ?? 0,
    createdAt: item.createdAt.toISOString(),
  }));
}

/** Removes the announcement from every tab. False when it does not exist. */
export async function deleteAnnouncement(id: string) {
  const existing = await prismaBase.announcement.findUnique({ where: { id }, select: { id: true } });
  if (!existing) return false;
  await prismaBase.$transaction([
    prismaBase.appNotification.deleteMany({ where: { kind: "ANNOUNCEMENT", refId: id } }),
    prismaBase.announcement.delete({ where: { id } }),
  ]);
  return true;
}

/**
 * Credit due dates (3 days before, the day, the day after) and target dates (7 days and 1 day before).
 * Safe to run every hour: each reminder has a dedupeKey. At the first run of the day it also clears old entries.
 */
export async function scanScheduledNotices(now = new Date(), options: { cleanup?: boolean } = {}) {
  const today = getAppDayRange(now).start.getTime();
  const [credits, goals] = await Promise.all([
    prismaBase.credit.findMany({
      where: { status: { not: "PAID" }, dueDate: { gte: new Date(today - DAY_MS), lt: new Date(today + 4 * DAY_MS) }, user: { isFrozen: false } },
      select: { id: true, userId: true, type: true, title: true, personName: true, totalAmount: true, paidAmount: true, dueDate: true },
    }),
    prismaBase.savingsGoal.findMany({
      where: { targetDate: { gte: new Date(today + DAY_MS), lt: new Date(today + 8 * DAY_MS) }, user: { isFrozen: false } },
      select: { id: true, userId: true, name: true, currentAmount: true, targetAmount: true, targetDate: true },
    }),
  ]);
  let sent = 0;
  for (const credit of credits) {
    const draft = creditDueNotice({
      creditId: credit.id, type: credit.type, title: credit.title, personName: credit.personName,
      remaining: Number(credit.totalAmount) - Number(credit.paidAmount), dueDate: credit.dueDate,
    }, now);
    if (draft && await deliverNotice(credit.userId, draft, { refId: credit.id })) sent += 1;
  }
  for (const goal of goals) {
    const draft = targetDeadlineNotice({
      goalId: goal.id, name: goal.name, current: Number(goal.currentAmount), target: Number(goal.targetAmount), targetDate: goal.targetDate,
    }, now);
    if (draft && await deliverNotice(goal.userId, draft, { refId: goal.id })) sent += 1;
  }
  let removed = 0;
  if (options.cleanup) {
    const old = await prismaBase.appNotification.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - KEEP_DAYS * DAY_MS) } } });
    removed = old.count;
  }
  return { sent, removed };
}
