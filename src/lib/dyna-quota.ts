import { getAppDateKey } from "@/lib/datetime";
import { prisma } from "@/lib/prisma";

export const DYNA_DAILY_LIMIT = 35;

export type DynaDailyQuota = {
  limit: number;
  used: number;
  remaining: number;
};

function createQuota(used: number): DynaDailyQuota {
  return {
    limit: DYNA_DAILY_LIMIT,
    used,
    remaining: Math.max(0, DYNA_DAILY_LIMIT - used),
  };
}

export async function getDynaDailyQuota(userId: string): Promise<DynaDailyQuota> {
  const usage = await prisma.dynaDailyUsage.findUnique({
    where: { userId_dateKey: { userId, dateKey: getAppDateKey() } },
    select: { count: true },
  });
  return createQuota(usage?.count ?? 0);
}

/** Gives back one chat when Dyna could not answer, so a failed reply does not cost the day's quota. */
export async function refundDynaDailyQuota(userId: string): Promise<DynaDailyQuota> {
  await prisma.dynaDailyUsage.updateMany({
    where: { userId, dateKey: getAppDateKey(), count: { gt: 0 } },
    data: { count: { decrement: 1 } },
  });
  return getDynaDailyQuota(userId);
}

export async function consumeDynaDailyQuota(userId: string) {
  const dateKey = getAppDateKey();
  const rows = await prisma.$queryRaw<{ count: number }[]>`
    INSERT INTO "dyna_daily_usages" ("userId", "dateKey", "count", "updatedAt")
    VALUES (${userId}, ${dateKey}, 1, CURRENT_TIMESTAMP)
    ON CONFLICT ("userId", "dateKey")
    DO UPDATE SET
      "count" = "dyna_daily_usages"."count" + 1,
      "updatedAt" = CURRENT_TIMESTAMP
    WHERE "dyna_daily_usages"."count" < ${DYNA_DAILY_LIMIT}
    RETURNING "count"
  `;

  if (rows.length === 0) {
    return { allowed: false, quota: createQuota(DYNA_DAILY_LIMIT) };
  }

  const quota = createQuota(rows[0].count);
  return { allowed: true, quota };
}
