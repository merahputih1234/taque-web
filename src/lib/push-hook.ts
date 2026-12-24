import type { PrismaClient } from "@prisma/client";
import { getAppDateKey, getAppDayRange, getAppMonthRange } from "@/lib/datetime";
import { isInternalTransaction, NOT_INTERNAL_MOVE } from "@/lib/internal-move";
import { prismaBase } from "@/lib/prisma-base";
import { sendPush } from "@/lib/push";
import { budgetCrossings, budgetMessage, createSyncScheduler, userIdFromWrite } from "@/lib/push-rules";
import { budgetNotice, creditCreatedNotice, creditPaymentNotice, goalCreatedNotice, savingsNotices, transactionNotice } from "@/lib/notice-rules";
import { deliverNotice, forgetNotices, queueNotices } from "@/lib/notices";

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
  if (row.type !== "EXPENSE" || isInternalTransaction(row)) return;
  const now = new Date();
  const date = new Date(row.date);
  const user = await prismaBase.user.findUnique({ where: { id: row.userId }, select: { dailyLimit: true, pushBudgetAlert: true } });
  if (!user?.pushBudgetAlert) return;
  const amount = Number(row.amount);
  const sameDay = getAppDateKey(date) === getAppDateKey(now);
  const month = getAppMonthRange(now);
  const sameMonth = date >= month.start && date < month.end;
  const day = getAppDayRange(now);
  const others = { userId: row.userId, type: "EXPENSE" as const, ...NOT_INTERNAL_MOVE, id: { not: row.id } };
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
    // The tab entry carries no push of its own: type "budget" is what app 1.5.x already shows.
    const entry = await deliverNotice(row.userId, budgetNotice(crossing, now), { refId: row.id, push: false });
    if (entry) await sendPush(row.userId, { type: "budget", target: "budget", ...budgetMessage(crossing) });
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

const idOf = (value: unknown) => (value && typeof value === "object" && typeof (value as { id?: unknown }).id === "string" ? (value as { id: string }).id : null);

/** Notifikasi entries for a write, read back once it has committed (a rolled-back row yields nothing). */
function noticeFor(model: string, operation: string, result: unknown) {
  const id = idOf(result);
  if (!id) return;
  if (model === "transaction" && operation === "delete") {
    void forgetNotices(id).catch((error) => console.error("[notice] hapus:", error instanceof Error ? error.message : error));
    return;
  }
  if (operation !== "create") return;
  if (model === "transaction") {
    queueNotices(async () => {
      const row = await prismaBase.transaction.findUnique({
        where: { id },
        select: { userId: true, type: true, category: true, amount: true, description: true, source: true, assetTransfer: { select: { asset: { select: { name: true } } } } },
      });
      if (!row) return null;
      const draft = transactionNotice({
        type: row.type, category: row.category, amount: Number(row.amount), description: row.description, source: row.source,
        assetName: row.assetTransfer?.asset.name ?? null,
      });
      return draft ? [{ userId: row.userId, draft, refId: id }] : [];
    });
  } else if (model === "savingsLog") {
    queueNotices(async () => {
      const log = await prismaBase.savingsLog.findUnique({
        where: { id },
        select: { type: true, amount: true, notes: true, goal: { select: { id: true, userId: true, name: true, currentAmount: true, targetAmount: true } } },
      });
      if (!log) return null;
      return savingsNotices({
        goalId: log.goal.id, goalName: log.goal.name, type: log.type, amount: Number(log.amount),
        current: Number(log.goal.currentAmount), target: Number(log.goal.targetAmount), notes: log.notes,
      }).map((draft) => ({ userId: log.goal.userId, draft, refId: id }));
    });
  } else if (model === "creditPayment") {
    queueNotices(async () => {
      const payment = await prismaBase.creditPayment.findUnique({
        where: { id },
        select: { amount: true, credit: { select: { userId: true, type: true, title: true, personName: true, paidAmount: true, totalAmount: true } } },
      });
      if (!payment) return null;
      const { credit } = payment;
      const draft = creditPaymentNotice({
        type: credit.type, title: credit.title, personName: credit.personName, amount: Number(payment.amount),
        paid: Number(credit.paidAmount), total: Number(credit.totalAmount),
      });
      return [{ userId: credit.userId, draft, refId: id }];
    });
  } else if (model === "credit") {
    queueNotices(async () => {
      const credit = await prismaBase.credit.findUnique({ where: { id }, select: { userId: true, type: true, title: true, personName: true, totalAmount: true, dueDate: true } });
      if (!credit) return null;
      const draft = creditCreatedNotice({ type: credit.type, title: credit.title, personName: credit.personName, total: Number(credit.totalAmount), dueDate: credit.dueDate });
      return [{ userId: credit.userId, draft, refId: id }];
    });
  } else if (model === "savingsGoal") {
    queueNotices(async () => {
      const goal = await prismaBase.savingsGoal.findUnique({ where: { id }, select: { userId: true, name: true, targetAmount: true, targetDate: true } });
      if (!goal) return null;
      return [{ userId: goal.userId, draft: goalCreatedNotice({ name: goal.name, target: Number(goal.targetAmount), targetDate: goal.targetDate }), refId: id }];
    });
  }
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
        noticeFor(model, operation, result);
      }
      return result;
    },
  });
  const child = (parent: Parent, key: string, model: "savingsLog" | "creditPayment" | "assetTransfer") => ({
    async $allOperations({ operation, args, query }: { operation: string; args: unknown; query: (args: unknown) => Promise<unknown> }) {
      const result = await query(args);
      if (WRITES.has(operation)) {
        after(async () => {
          const userId = await userIdFromParent(parent, args, Array.isArray(result) ? result[0] : result, key);
          if (userId) scheduleSync(userId);
        });
        noticeFor(model, operation, result);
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
      savingsLog: child("savingsGoal", "goalId", "savingsLog"),
      creditPayment: child("credit", "creditId", "creditPayment"),
      assetTransfer: child("asset", "assetId", "assetTransfer"),
    },
  });
}
