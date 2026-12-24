import test from "node:test";
import assert from "node:assert/strict";
import {
  budgetNotice,
  creditCreatedNotice,
  creditDueNotice,
  creditPaymentNotice,
  goalCreatedNotice,
  noticeScanDue,
  savingsNotices,
  targetDeadlineNotice,
  transactionNotice,
} from "../src/lib/notice-rules.ts";

// 24 Dec 2026, 09.00 WIB.
const NOW = new Date("2026-12-24T02:00:00.000Z");
const day = (key: string) => new Date(`${key}T05:00:00.000Z`);

test("an expense recorded through Dyna names its amount, category, note and channel", () => {
  assert.deepEqual(
    transactionNotice({ type: "EXPENSE", category: "Makan", amount: 25000, description: "Bakso", source: "DYNA_AI" }),
    { kind: "TRANSACTION", title: "Pengeluaran Rp 25.000 tercatat", body: "Makan · Bakso · lewat Dyna", target: "dompet" },
  );
});

test("an income whose note repeats the category shows the category once", () => {
  assert.equal(
    transactionNotice({ type: "INCOME", category: "Gaji", amount: 5_000_000, description: "gaji", source: "MANUAL" })?.body,
    "Gaji",
  );
});

test("a receipt scan and an asset account say where the money went", () => {
  assert.equal(transactionNotice({ type: "EXPENSE", category: "Belanja", amount: 80000, description: "", source: "OCR" })?.body, "Belanja · dari scan struk");
  assert.equal(transactionNotice({ type: "INCOME", category: "Bonus", amount: 1000, description: "", source: "ACCOUNT", assetName: "BCA" })?.body, "Bonus · masuk ke BCA");
  assert.equal(transactionNotice({ type: "EXPENSE", category: "Ojek", amount: 1000, description: "", source: "ACCOUNT", assetName: "GoPay" })?.body, "Ojek · keluar dari GoPay");
});

test("money moved between the wallet, savings, assets and credits is not an income or expense notice", () => {
  for (const source of ["SAVINGS", "ASSET", "CREDIT"]) {
    assert.equal(transactionNotice({ type: "EXPENSE", category: "Tabungan", amount: 1, description: "", source }), null);
  }
  assert.equal(transactionNotice({ type: "EXPENSE", category: "Tabungan", amount: 1, description: "Setor ke HP dari BCA", source: "ACCOUNT" }), null);
  assert.notEqual(transactionNotice({ type: "EXPENSE", category: "Tabungan", amount: 1, description: "", source: "MANUAL" }), null);
});

test("a long note is shortened", () => {
  const body = transactionNotice({ type: "EXPENSE", category: "Lain", amount: 1, description: "x".repeat(200), source: "MANUAL" })!.body;
  assert.ok(body.length <= 80, body);
  assert.ok(body.endsWith("…"));
});

test("a deposit reports progress, and the one that reaches the target adds a celebration", () => {
  const notices = savingsNotices({ goalId: "g1", goalName: "Liburan", type: "DEPOSIT", amount: 300_000, current: 1_000_000, target: 1_000_000, notes: null });
  assert.deepEqual(notices, [
    { kind: "SAVINGS", title: "Setoran Rp 300.000 ke Liburan", body: "Terkumpul Rp 1.000.000 dari Rp 1.000.000 (100%).", target: "target" },
    { kind: "TARGET", title: "Target Liburan tercapai! 🎉", body: "Rp 1.000.000 sudah terkumpul. Saatnya wujudkan rencanamu.", target: "target", dedupeKey: "target-reached:g1:1000000" },
  ]);
});

test("a deposit below the target, an automatic allocation and a withdrawal", () => {
  assert.equal(savingsNotices({ goalId: "g", goalName: "HP", type: "DEPOSIT", amount: 100, current: 700, target: 1000, notes: null }).length, 1);
  assert.equal(
    savingsNotices({ goalId: "g", goalName: "HP", type: "DEPOSIT", amount: 100, current: 700, target: 1000, notes: "Alokasi otomatis dari pemasukan" })[0].title,
    "Alokasi otomatis Rp 100 ke HP",
  );
  assert.deepEqual(savingsNotices({ goalId: "g", goalName: "HP", type: "WITHDRAW", amount: 200, current: 500, target: 1000, notes: null }), [
    { kind: "SAVINGS", title: "Penarikan Rp 200 dari HP", body: "Sisa Rp 500 dari target Rp 1.000 (50%).", target: "target" },
  ]);
  // Already full before this deposit: no second celebration.
  assert.equal(savingsNotices({ goalId: "g", goalName: "HP", type: "DEPOSIT", amount: 0.5, current: 1000.5, target: 1000, notes: null }).length, 1);
});

test("credit payments: partial, and the one that settles it", () => {
  assert.deepEqual(
    creditPaymentNotice({ type: "DEBT", title: "Motor", personName: "Budi", amount: 500_000, paid: 1_500_000, total: 5_000_000 }),
    { kind: "CREDIT", title: "Bayar utang Rp 500.000", body: "Motor ke Budi · sisa Rp 3.500.000.", target: "kredit" },
  );
  assert.deepEqual(
    creditPaymentNotice({ type: "RECEIVABLE", title: "Patungan", personName: "Sari", amount: 50_000, paid: 150_000, total: 150_000 }),
    { kind: "CREDIT", title: "Piutang Patungan lunas! 🎉", body: "Sari sudah melunasi Rp 150.000.", target: "kredit" },
  );
});

test("a new credit and a new target", () => {
  assert.deepEqual(
    creditCreatedNotice({ type: "DEBT", title: "Motor", personName: "Budi", total: 5_000_000, dueDate: day("2027-01-10") }),
    { kind: "CREDIT", title: "Utang baru Rp 5.000.000", body: "Motor ke Budi, jatuh tempo 10 Jan 2027.", target: "kredit" },
  );
  assert.equal(creditCreatedNotice({ type: "RECEIVABLE", title: "Patungan", personName: "Sari", total: 1, dueDate: day("2027-01-10") }).title, "Piutang baru Rp 1");
  assert.deepEqual(
    goalCreatedNotice({ name: "Dana darurat", target: 5_000_000, targetDate: day("2027-06-30") }),
    { kind: "TARGET", title: "Target baru: Dana darurat", body: "Kumpulkan Rp 5.000.000 sampai 30 Jun 2027. Semangat menabung!", target: "target" },
  );
});

test("credit reminders come 3 days before, on the day, and the day after", () => {
  const credit = { creditId: "c1", type: "DEBT" as const, title: "Motor", personName: "Budi", remaining: 3_500_000 };
  assert.deepEqual(creditDueNotice({ ...credit, dueDate: day("2026-12-27") }, NOW), {
    kind: "CREDIT", title: "Utang jatuh tempo 3 hari lagi", body: "Motor ke Budi, sisa Rp 3.500.000.", target: "kredit", dedupeKey: "credit-due:c1:2026-12-27:h-3", urgent: true,
  });
  assert.equal(creditDueNotice({ ...credit, dueDate: day("2026-12-24") }, NOW)?.title, "Utang jatuh tempo hari ini");
  assert.equal(creditDueNotice({ ...credit, dueDate: day("2026-12-23") }, NOW)?.title, "Utang sudah lewat jatuh tempo");
  assert.equal(creditDueNotice({ ...credit, dueDate: day("2026-12-26") }, NOW), null);
  assert.equal(creditDueNotice({ ...credit, remaining: 0, dueDate: day("2026-12-24") }, NOW), null);
  assert.equal(
    creditDueNotice({ ...credit, type: "RECEIVABLE", dueDate: day("2026-12-24") }, NOW)?.body,
    "Motor dari Budi, sisa Rp 3.500.000. Jangan lupa ditagih.",
  );
});

test("target deadlines: 7 days and 1 day before, only while unfinished", () => {
  const goal = { goalId: "g1", name: "Liburan", current: 400_000, target: 1_000_000 };
  assert.deepEqual(targetDeadlineNotice({ ...goal, targetDate: day("2026-12-31") }, NOW), {
    kind: "TARGET", title: "Target Liburan tinggal 7 hari", body: "Kurang Rp 600.000 lagi untuk mencapai Rp 1.000.000.", target: "target", dedupeKey: "target-deadline:g1:2026-12-31:h-7", urgent: true,
  });
  assert.equal(targetDeadlineNotice({ ...goal, targetDate: day("2026-12-25") }, NOW)?.title, "Target Liburan berakhir besok");
  assert.equal(targetDeadlineNotice({ ...goal, targetDate: day("2026-12-28") }, NOW), null);
  assert.equal(targetDeadlineNotice({ ...goal, current: 1_000_000, targetDate: day("2026-12-25") }, NOW), null);
});

test("only scheduled reminders are urgent: records, payments and budget use the normal channel", () => {
  assert.equal(transactionNotice({ type: "EXPENSE", category: "Makan", amount: 1, description: "", source: "DYNA_AI" })?.urgent, undefined);
  assert.equal(creditPaymentNotice({ type: "DEBT", title: "Motor", personName: "Budi", amount: 1, paid: 1, total: 2 }).urgent, undefined);
  assert.equal(budgetNotice({ scope: "daily", limit: 1, spent: 2 }, NOW).urgent, undefined);
});

test("budget notices keep the push text and are sent once per day or month", () => {
  assert.deepEqual(budgetNotice({ scope: "daily", limit: 100_000, spent: 120_000 }, NOW), {
    kind: "BUDGET", title: "Melewati batas harian", body: "Pengeluaran hari ini Rp 120.000 dari batas Rp 100.000.", target: "budget", dedupeKey: "budget-daily:2026-12-24",
  });
  assert.equal(budgetNotice({ scope: "category", category: "Makan", limit: 1, spent: 2 }, NOW).dedupeKey, "budget-category:Makan:2026-12");
});

test("scheduled reminders are scanned on the hour from 08.00 to 20.00 WIB", () => {
  assert.equal(noticeScanDue("08:00"), true);
  assert.equal(noticeScanDue("20:00"), true);
  assert.equal(noticeScanDue("07:00"), false);
  assert.equal(noticeScanDue("21:00"), false);
  assert.equal(noticeScanDue("08:01"), false);
});
