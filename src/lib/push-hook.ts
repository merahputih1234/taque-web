import type { PrismaClient } from "@prisma/client";
import { getAppDateKey, getAppDayRange, getAppMonthRange } from "@/lib/datetime";
import { prismaBase } from "@/lib/prisma-base";
import { sendPush } from "@/lib/push";
import { budgetCrossings, budgetMessage, createSyncScheduler, userIdFromWrite } from "@/lib/push-rules";

const WRITES = new Set(["create", "createMany", "createManyAndReturn", "update", "updateMany", "upsert", "delete", "deleteMany"]);

const scheduleSync = createSyncScheduler((userId) => sendPush(userId, { type: "sync" }).then(() => undefined), 1000);

type Parent = "savingsGoal" | "credit" | "asset";

/** Rows without their own userId belong to a parent that has one. */
async function userIdFromParent(parent: Parent, args: unknown, result: unknown, key: string): Promise<string | null> {
  const pick = (value: unknown) => (value && typeof value === "object" ? (value as Record<string, unknown>)[key] : undefined);
  const record = args && typeof args === "object" ? (args as Record<string, unknown>) : {};
  const data = Array.isArray(record.data) ? record.data[0] : record.data;
  const parentId = pick(result) ?? pick(data) ?? pick(record.where);
  if (typeof parentId !== "string") return null;
  const where = { where: { id: parentId }, select: { userId: true } } as const;
  const row = parent === "savingsGoal" ? await prismaBase.savingsGoal.findUnique(where)
    : parent === "credit" ? await prismaBase.credit.findUnique(where)
      : await prismaBase.asset.findUnique(where);
  return row?.userId ?? null;
}

function firstData(args: unknown) {
  const data = args && typeof args === "object" ? (args as Record<string, unknown>).data : undefined;
  return { ...(args as object), data: Array.isArray(data) ? data[0] : data };
}

type CreatedTransaction = { id: string; userId: string; type: string; source: string; category: string; amount: unknown; date: Date };

/** After a new expense: tell the user once when it takes today's spending, or the category's month, over the limit. */
async function alertBudget(row: CreatedTransaction) {
  if (row.type !== "EXPENSE" || row.source === "ASSET") return;
  const now = new Date();
  const date = new Date(row.date);
  const user = await prismaBase.user.findUnique({ where: { id: row.userId }, select: { dailyLimit: true, pushBudgetAlert: true } });
  if (!user?.pushBudgetAlert) return;
  const amount = Number(row.amount);
  const sameDay = getAppDateKey(date) === getAppDateKey(now);
  const month = getAppMonthRange(now);
  const sameMonth = date >= month.start && date < month.end;
  const day = getAppDayRange(now);
  const others = { userId: row.userId, type: "EXPENSE" as const, source: { not: "ASSET" as const }, id: { not: row.id } };
  const [daily, categoryBudget, categorySpent] = await Promise.all([
    sameDay ? prismaBase.transaction.aggregate({ where: { ...others, date: { gte: day.start, lt: day.end } }, _sum: { amount: true } }) : null,
    sameMonth ? prismaBase.budgetLimit.findUnique({ where: { userId_category: { userId: row.userId, category: row.category } } }) : null,
    sameMonth ? prismaBase.transaction.aggregate({ where: { ...others, category: row.category, date: { gte: month.start, lt: month.end } }, _sum: { amount: true } }) : null,
  ]);
  const crossings = budgetCrossings({
    dailyLimit: sameDay ? Number(user.dailyLimit) : 0,
    dailyBefore: Number(daily?._sum.amount ?? 0),
    amount,
    category: categoryBudget ? row.category : undefined,
    categoryLimit: categoryBudget ? Number(categoryBudget.monthlyLimit) : undefined,
    categoryBefore: Number(categorySpent?._sum.amount ?? 0),
  });
  for (const crossing of crossings) {
    await sendPush(row.userId, { type: "budget", target: "budget", ...budgetMessage(crossing) });
  }
}

function isFullTransaction(value: unknown): value is CreatedTransaction {
  if (!value || typeof value !== "object") return false;
  return ["id", "userId", "type", "source", "category", "amount", "date"].every((key) => key in value);
}

function after(work: () => Promise<void>) {
  // Runs once the write has returned; inside $transaction the push may arrive just before commit, and the app's refresh still sees it after its own request.
  setTimeout(() => { void work().catch((error) => console.error("[push] hook:", error instanceof Error ? error.message : error)); }, 0);
}

/** Every write to the user's money data, from any route or the WhatsApp webhook, sends one live-sync push. */
export function withLiveSync(base: PrismaClient) {
  const own = (model: "transaction" | "savingsGoal" | "credit" | "asset" | "budgetLimit") => ({
    async $allOperations({ operation, args, query }: { operation: string; args: unknown; query: (args: unknown) => Promise<unknown> }) {
      const result = await query(args);
      if (WRITES.has(operation)) {
        after(async () => {
          const userId = userIdFromWrite(firstData(args), Array.isArray(result) ? result[0] : result);
          if (userId) scheduleSync(userId);
          if (model === "transaction" && operation === "create" && isFullTransaction(result)) {
            await alertBudget(result as CreatedTransaction);
          }
        });
      }
      return result;
    },
  });
  const child = (parent: Parent, key: string) => ({
    async $allOperations({ operation, args, query }: { operation: string; args: unknown; query: (args: unknown) => Promise<unknown> }) {
      const result = await query(args);
      if (WRITES.has(operation)) {
        after(async () => {
          const userId = await userIdFromParent(parent, args, Array.isArray(result) ? result[0] : result, key);
          if (userId) scheduleSync(userId);
        });
      }
      return result;
    },
  });
  return base.$extends({
    name: "taque-live-sync",
    query: {
      transaction: own("transaction"),
      savingsGoal: own("savingsGoal"),
      credit: own("credit"),
      asset: own("asset"),
      budgetLimit: own("budgetLimit"),
      savingsLog: child("savingsGoal", "goalId"),
      creditPayment: child("credit", "creditId"),
      assetTransfer: child("asset", "assetId"),
    },
  });
}
