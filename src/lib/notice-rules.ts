// What each entry in the Notifikasi tab says. Pure, and no "@/" imports: the node test runner loads it directly.
import { getAppDateKey, getCalendarDayDifference } from "./datetime.ts";
import { budgetMessage, rupiah, type BudgetCrossing } from "./push-rules.ts";

export type NoticeKind = "ANNOUNCEMENT" | "TRANSACTION" | "SAVINGS" | "TARGET" | "CREDIT" | "BUDGET";
/** Where tapping the entry goes, in the web and the app. */
export type NoticeTarget = "dompet" | "target" | "kredit" | "budget" | "notifikasi";
/** urgent: a dated reminder; the app gives it the channel that sounds through Do Not Disturb. */
export type NoticeDraft = { kind: NoticeKind; title: string; body: string; target: NoticeTarget; dedupeKey?: string; urgent?: true };

const BODY_MAX = 80;

/** The filter chips of the Notifikasi tab and the kinds each one shows. */
export const NOTICE_GROUPS = {
  semua: null,
  pengumuman: ["ANNOUNCEMENT"],
  transaksi: ["TRANSACTION"],
  target: ["SAVINGS", "TARGET"],
  kredit: ["CREDIT"],
  budget: ["BUDGET"],
} as const satisfies Record<string, readonly NoticeKind[] | null>;
export type NoticeGroup = keyof typeof NOTICE_GROUPS;

function clamp(text: string, max = BODY_MAX) {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

function shortDate(date: Date) {
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" }).format(date);
}

function percent(current: number, target: number) {
  if (target <= 0) return 100;
  return Math.max(0, Math.min(100, Math.floor((current / target) * 100)));
}

export type TransactionFacts = {
  type: "INCOME" | "EXPENSE";
  category: string;
  amount: number;
  description: string;
  source: string;
  /** The asset an ACCOUNT entry went into or came out of. */
  assetName?: string | null;
};

/**
 * Money moved between the wallet, savings, assets and credits is not an income or expense of its own:
 * savings moves get a savings notice, wallet↔asset moves none.
 */
export function isInternalTransaction(row: Pick<TransactionFacts, "source" | "category">) {
  if (row.source === "SAVINGS" || row.source === "ASSET" || row.source === "CREDIT") return true;
  // A savings deposit or withdrawal paid from an asset (api/savings/[id]/transfer).
  return row.source === "ACCOUNT" && row.category === "Tabungan";
}

export function transactionNotice(row: TransactionFacts): NoticeDraft | null {
  if (isInternalTransaction(row)) return null;
  const income = row.type === "INCOME";
  const note = row.description.trim();
  const parts = [row.category];
  if (note && note.toLowerCase() !== row.category.trim().toLowerCase()) parts.push(note);
  if (row.source === "DYNA_AI") parts.push("lewat Dyna");
  else if (row.source === "OCR") parts.push("dari scan struk");
  else if (row.source === "ACCOUNT" && row.assetName) parts.push(income ? `masuk ke ${row.assetName}` : `keluar dari ${row.assetName}`);
  return {
    kind: "TRANSACTION",
    title: `${income ? "Pemasukan" : "Pengeluaran"} ${rupiah(row.amount)} tercatat`,
    body: clamp(parts.join(" · ")),
    target: "dompet",
  };
}

export type SavingsFacts = {
  goalId: string;
  goalName: string;
  type: "DEPOSIT" | "WITHDRAW";
  amount: number;
  /** The goal's amount after this move. */
  current: number;
  target: number;
  notes: string | null;
};

export function savingsNotices(log: SavingsFacts): NoticeDraft[] {
  const share = percent(log.current, log.target);
  if (log.type === "WITHDRAW") {
    return [{
      kind: "SAVINGS",
      title: clamp(`Penarikan ${rupiah(log.amount)} dari ${log.goalName}`),
      body: `Sisa ${rupiah(log.current)} dari target ${rupiah(log.target)} (${share}%).`,
      target: "target",
    }];
  }
  const automatic = log.notes?.startsWith("Alokasi otomatis") ?? false;
  const notices: NoticeDraft[] = [{
    kind: "SAVINGS",
    title: clamp(`${automatic ? "Alokasi otomatis" : "Setoran"} ${rupiah(log.amount)} ke ${log.goalName}`),
    body: `Terkumpul ${rupiah(log.current)} dari ${rupiah(log.target)} (${share}%).`,
    target: "target",
  }];
  const reachedNow = log.target > 0 && log.current >= log.target && log.current - log.amount < log.target;
  if (reachedNow) {
    notices.push({
      kind: "TARGET",
      title: clamp(`Target ${log.goalName} tercapai! 🎉`),
      body: `${rupiah(log.target)} sudah terkumpul. Saatnya wujudkan rencanamu.`,
      target: "target",
      dedupeKey: `target-reached:${log.goalId}:${Math.round(log.target)}`,
    });
  }
  return notices;
}

type CreditKind = "DEBT" | "RECEIVABLE";

export function creditPaymentNotice(payment: { type: CreditKind; title: string; personName: string; amount: number; paid: number; total: number }): NoticeDraft {
  const debt = payment.type === "DEBT";
  if (payment.paid >= payment.total) {
    return {
      kind: "CREDIT",
      title: clamp(`${debt ? "Utang" : "Piutang"} ${payment.title} lunas! 🎉`),
      body: clamp(debt
        ? `Semua ${rupiah(payment.total)} sudah dibayar ke ${payment.personName}.`
        : `${payment.personName} sudah melunasi ${rupiah(payment.total)}.`),
      target: "kredit",
    };
  }
  return {
    kind: "CREDIT",
    title: `${debt ? "Bayar utang" : "Piutang diterima"} ${rupiah(payment.amount)}`,
    body: clamp(`${payment.title} ${debt ? "ke" : "dari"} ${payment.personName} · sisa ${rupiah(payment.total - payment.paid)}.`),
    target: "kredit",
  };
}

export function creditCreatedNotice(credit: { type: CreditKind; title: string; personName: string; total: number; dueDate: Date }): NoticeDraft {
  const debt = credit.type === "DEBT";
  return {
    kind: "CREDIT",
    title: `${debt ? "Utang" : "Piutang"} baru ${rupiah(credit.total)}`,
    body: clamp(`${credit.title} ${debt ? "ke" : "dari"} ${credit.personName}, jatuh tempo ${shortDate(credit.dueDate)}.`),
    target: "kredit",
  };
}

export function goalCreatedNotice(goal: { name: string; target: number; targetDate: Date }): NoticeDraft {
  return {
    kind: "TARGET",
    title: clamp(`Target baru: ${goal.name}`),
    body: `Kumpulkan ${rupiah(goal.target)} sampai ${shortDate(goal.targetDate)}. Semangat menabung!`,
    target: "target",
  };
}

const CREDIT_STAGES: Record<number, { key: string; text: string }> = {
  3: { key: "h-3", text: "jatuh tempo 3 hari lagi" },
  0: { key: "h0", text: "jatuh tempo hari ini" },
  [-1]: { key: "h+1", text: "sudah lewat jatuh tempo" },
};

/** Sent 3 days before, on the due day and the day after, while something is left to pay. */
export function creditDueNotice(
  credit: { creditId: string; type: CreditKind; title: string; personName: string; remaining: number; dueDate: Date },
  now: Date,
): NoticeDraft | null {
  if (credit.remaining <= 0) return null;
  const stage = CREDIT_STAGES[getCalendarDayDifference(now, credit.dueDate)];
  if (!stage) return null;
  const debt = credit.type === "DEBT";
  return {
    kind: "CREDIT",
    title: `${debt ? "Utang" : "Piutang"} ${stage.text}`,
    body: clamp(debt
      ? `${credit.title} ke ${credit.personName}, sisa ${rupiah(credit.remaining)}.`
      : `${credit.title} dari ${credit.personName}, sisa ${rupiah(credit.remaining)}. Jangan lupa ditagih.`, 120),
    target: "kredit",
    dedupeKey: `credit-due:${credit.creditId}:${getAppDateKey(credit.dueDate)}:${stage.key}`,
    urgent: true,
  };
}

/** Sent 7 days and 1 day before the target date, while the goal is not reached. */
export function targetDeadlineNotice(
  goal: { goalId: string; name: string; current: number; target: number; targetDate: Date },
  now: Date,
): NoticeDraft | null {
  if (goal.current >= goal.target) return null;
  const days = getCalendarDayDifference(now, goal.targetDate);
  const stage = days === 7 ? { key: "h-7", title: `Target ${goal.name} tinggal 7 hari` }
    : days === 1 ? { key: "h-1", title: `Target ${goal.name} berakhir besok` }
      : null;
  if (!stage) return null;
  return {
    kind: "TARGET",
    title: clamp(stage.title),
    body: `Kurang ${rupiah(goal.target - goal.current)} lagi untuk mencapai ${rupiah(goal.target)}.`,
    target: "target",
    dedupeKey: `target-deadline:${goal.goalId}:${getAppDateKey(goal.targetDate)}:${stage.key}`,
    urgent: true,
  };
}

export function budgetNotice(crossing: BudgetCrossing, now: Date): NoticeDraft {
  const dayKey = getAppDateKey(now);
  return {
    kind: "BUDGET",
    ...budgetMessage(crossing),
    target: "budget",
    dedupeKey: crossing.scope === "daily" ? `budget-daily:${dayKey}` : `budget-category:${crossing.category}:${dayKey.slice(0, 7)}`,
  };
}

/** Scheduled reminders are looked for on the hour, 08.00–20.00 WIB; a missed hour is caught up by the next. */
export function noticeScanDue(timeKey: string) {
  const match = /^(\d{2}):00$/.exec(timeKey);
  if (!match) return false;
  const hour = Number(match[1]);
  return hour >= 8 && hour <= 20;
}
