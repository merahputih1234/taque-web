import test from "node:test";
import assert from "node:assert/strict";
import {
  budgetCrossings,
  budgetMessage,
  createSyncScheduler,
  deadTokens,
  pushData,
  userIdFromWrite,
  isValidReminderTime,
  reminderDue,
  REMINDER_MESSAGE,
} from "../src/lib/push-rules.ts";

test("daily limit crossed by this expense", () => {
  assert.deepEqual(budgetCrossings({ dailyLimit: 100000, dailyBefore: 90000, amount: 20000 }), [
    { scope: "daily", limit: 100000, spent: 110000 },
  ]);
});

test("no alert when already over the limit before", () => {
  assert.deepEqual(budgetCrossings({ dailyLimit: 100000, dailyBefore: 120000, amount: 5000 }), []);
});

test("landing exactly on the limit is not over", () => {
  assert.deepEqual(budgetCrossings({ dailyLimit: 100000, dailyBefore: 90000, amount: 10000 }), []);
});

test("no daily limit set means no daily alert", () => {
  assert.deepEqual(budgetCrossings({ dailyLimit: 0, dailyBefore: 0, amount: 5000000 }), []);
});

test("category month crossed, alongside the daily one", () => {
  assert.deepEqual(
    budgetCrossings({ dailyLimit: 50000, dailyBefore: 40000, amount: 20000, category: "Makan", categoryLimit: 500000, categoryBefore: 490000 }),
    [
      { scope: "daily", limit: 50000, spent: 60000 },
      { scope: "category", category: "Makan", limit: 500000, spent: 510000 },
    ],
  );
});

test("messages use the spec texts", () => {
  assert.deepEqual(budgetMessage({ scope: "daily", limit: 100000, spent: 110000 }), {
    title: "Melewati batas harian",
    body: "Pengeluaran hari ini Rp 110.000 dari batas Rp 100.000.",
  });
  assert.deepEqual(budgetMessage({ scope: "category", category: "Makan", limit: 500000, spent: 1510000 }), {
    title: "Budget Makan terlewati",
    body: "Bulan ini Rp 1.510.000 dari budget Rp 500.000.",
  });
  assert.deepEqual(REMINDER_MESSAGE, {
    title: "Belum ada catatan hari ini",
    body: "Catat pemasukan atau pengeluaranmu supaya Dyna bisa bantu rekap.",
  });
});

test("reminder is due once, at the chosen minute", () => {
  const user = { pushRecordReminder: true, pushReminderTime: "20:00", pushReminderSentOn: null };
  assert.equal(reminderDue(user, "2026-12-24", "20:00"), true);
  assert.equal(reminderDue(user, "2026-12-24", "20:01"), false);
  assert.equal(reminderDue({ ...user, pushReminderSentOn: "2026-12-24" }, "2026-12-24", "20:00"), false);
  assert.equal(reminderDue({ ...user, pushReminderSentOn: "2026-12-23" }, "2026-12-24", "20:00"), true);
  assert.equal(reminderDue({ ...user, pushRecordReminder: false }, "2026-12-24", "20:00"), false);
});

test("reminder time must be HH:MM", () => {
  assert.equal(isValidReminderTime("07:30"), true);
  assert.equal(isValidReminderTime("24:00"), false);
  assert.equal(isValidReminderTime("7:30"), false);
});

test("sync scheduler sends once per user per burst", async () => {
  const sent: string[] = [];
  const schedule = createSyncScheduler((userId) => { sent.push(userId); }, 20);
  schedule("a"); schedule("a"); schedule("b"); schedule("a");
  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.deepEqual(sent.sort(), ["a", "b"]);
  schedule("a");
  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.deepEqual(sent.sort(), ["a", "a", "b"]);
});

test("only tokens Firebase says are gone are removed", () => {
  const tokens = ["a", "b", "c", "d"];
  const responses = [
    { success: true },
    { success: false, error: { code: "messaging/registration-token-not-registered" } },
    { success: false, error: { code: "messaging/internal-error" } },
    { success: false, error: { code: "messaging/invalid-registration-token" } },
  ];
  assert.deepEqual(deadTokens(tokens, responses), ["b", "d"]);
});

test("push data is all strings for FCM", () => {
  assert.deepEqual(pushData({ type: "budget", title: "T", body: "B", target: "budget" }), { type: "budget", title: "T", body: "B", target: "budget" });
  assert.deepEqual(pushData({ type: "sync" }), { type: "sync" });
});

test("user id comes from the result, the data or the filter", () => {
  assert.equal(userIdFromWrite({}, { id: "t1", userId: "u1" }), "u1");
  assert.equal(userIdFromWrite({ data: { userId: "u2" } }, { count: 1 }), "u2");
  assert.equal(userIdFromWrite({ data: { user: { connect: { id: "u3" } } } }, null), "u3");
  assert.equal(userIdFromWrite({ where: { id: "t1", userId: "u4" } }, { count: 1 }), "u4");
  assert.equal(userIdFromWrite({ create: { userId: "u5" }, where: { id: "x" } }, null), "u5");
  assert.equal(userIdFromWrite({ where: { id: "t1" } }, { count: 0 }), null);
});
