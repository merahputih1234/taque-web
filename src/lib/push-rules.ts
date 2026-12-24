// Pure rules for app pushes. No "@/" imports: the node test runner loads this file directly.

export type BudgetCrossing =
  | { scope: "daily"; limit: number; spent: number }
  | { scope: "category"; category: string; limit: number; spent: number };

export type BudgetCrossingInput = {
  dailyLimit: number;
  /** Today's expenses before this one (Jakarta day, asset transfers excluded). */
  dailyBefore: number;
  amount: number;
  category?: string;
  categoryLimit?: number;
  /** This category's expenses this month before this one. */
  categoryBefore?: number;
};

/** A limit is crossed only by the expense that takes spending from at-or-under to over it, so later expenses stay quiet. */
export function budgetCrossings(input: BudgetCrossingInput): BudgetCrossing[] {
  const crossings: BudgetCrossing[] = [];
  const crosses = (limit: number, before: number) => limit > 0 && before <= limit && before + input.amount > limit;
  if (crosses(input.dailyLimit, input.dailyBefore)) {
    crossings.push({ scope: "daily", limit: input.dailyLimit, spent: input.dailyBefore + input.amount });
  }
  if (input.category && input.categoryLimit !== undefined && crosses(input.categoryLimit, input.categoryBefore ?? 0)) {
    crossings.push({ scope: "category", category: input.category, limit: input.categoryLimit, spent: (input.categoryBefore ?? 0) + input.amount });
  }
  return crossings;
}

/** "Rp 1.500.000" with a plain space, as the notification texts are written. */
export function rupiah(value: number) {
  const whole = Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `Rp ${whole}`;
}

export function budgetMessage(crossing: BudgetCrossing) {
  return crossing.scope === "daily"
    ? { title: "Melewati batas harian", body: `Pengeluaran hari ini ${rupiah(crossing.spent)} dari batas ${rupiah(crossing.limit)}.` }
    : { title: `Budget ${crossing.category} terlewati`, body: `Bulan ini ${rupiah(crossing.spent)} dari budget ${rupiah(crossing.limit)}.` };
}

export const REMINDER_MESSAGE = {
  title: "Belum ada catatan hari ini",
  body: "Catat pemasukan atau pengeluaranmu supaya Dyna bisa bantu rekap.",
};

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isValidReminderTime(value: string) {
  return TIME_PATTERN.test(value);
}

type ReminderUser = { pushRecordReminder: boolean; pushReminderTime: string; pushReminderSentOn: string | null };

/** Due at the user's minute (WIB), once per day. */
export function reminderDue(user: ReminderUser, todayKey: string, timeKey: string) {
  return user.pushRecordReminder && user.pushReminderTime === timeKey && user.pushReminderSentOn !== todayKey;
}

/** Collapses a burst of writes for one user into a single sync push after `delayMs` of quiet. */
export function createSyncScheduler(send: (userId: string) => void | Promise<void>, delayMs = 1000) {
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  return (userId: string) => {
    const existing = timers.get(userId);
    if (existing) clearTimeout(existing);
    const timer = setTimeout(() => {
      timers.delete(userId);
      void Promise.resolve().then(() => send(userId)).catch(() => undefined);
    }, delayMs);
    timer.unref?.();
    timers.set(userId, timer);
  };
}

/** "notice" is an entry of the Notifikasi tab (id, kind and target of the entry); app 1.5.x ignores it. urgent is "1" for dated reminders. */
export type PushPayload = {
  type: "sync" | "budget" | "reminder" | "notice";
  title?: string;
  body?: string;
  target?: string;
  kind?: string;
  id?: string;
  urgent?: string;
};

/** FCM data values must be strings; empty fields are left out. */
export function pushData(payload: PushPayload): Record<string, string> {
  return Object.fromEntries(Object.entries(payload).filter(([, value]) => typeof value === "string" && value.length > 0)) as Record<string, string>;
}

const DEAD_TOKEN_CODES = new Set(["messaging/registration-token-not-registered", "messaging/invalid-registration-token"]);

/** Tokens FCM reports as uninstalled or invalid; other errors are temporary and keep the token. */
export function deadTokens(tokens: string[], responses: Array<{ success: boolean; error?: { code?: string } }>) {
  return tokens.filter((_, index) => {
    const response = responses[index];
    return response && !response.success && DEAD_TOKEN_CODES.has(response.error?.code ?? "");
  });
}

type Loose = Record<string, unknown> | null | undefined;
const asRecord = (value: unknown): Loose => (value && typeof value === "object" ? (value as Record<string, unknown>) : null);
const asId = (value: unknown) => (typeof value === "string" && value ? value : null);

/** Whose data a Prisma write touched: from the returned row, the written data (or its user.connect), or the filter. */
export function userIdFromWrite(args: unknown, result: unknown): string | null {
  const a = asRecord(args);
  const fromData = (data: unknown) => {
    const record = asRecord(data);
    return asId(record?.userId) ?? asId(asRecord(asRecord(record?.user)?.connect)?.id);
  };
  return asId(asRecord(result)?.userId)
    ?? fromData(a?.data)
    ?? fromData(a?.create)
    ?? asId(asRecord(a?.where)?.userId);
}
