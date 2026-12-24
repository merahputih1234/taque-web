# Push notifications, widget and live sync — implementation plan

> Executed natively in this session (owner's standing choice). Steps use checkboxes.

**Goal:** silent sync pushes, budget-crossing and no-record pushes from the server through FCM; the Android app shows them, refreshes live and has a home-screen widget.

**Spec:** docs/superpowers/specs/2026-12-24-push-notifications-widget-design.md

## Global constraints

- Push is a no-op when `FIREBASE_SERVICE_ACCOUNT` (server) or the `firebase.*` keys in `local.properties` (app) are missing.
- Message data keys: `type` (`sync` | `budget` | `reminder`), `title`, `body`, `target` (`record` | `budget`).
- Texts exactly as in the spec (Indonesian).
- Web tests import only alias-free modules (`node --test --experimental-strip-types`), so pure logic lives in files without `@/` imports.
- No commit or deploy of the web without the owner's go-ahead; the app works on branch `stage-2d`.

## Review focus

1. A token registered by user A, then used to log in as B, must only receive B's pushes.
2. Several expenses after the limit must not send several budget alerts.
3. A cron minute that runs twice must not send the reminder twice.
4. Writes inside `prisma.$transaction` must still trigger the sync.
5. Missing Firebase config must never throw in a route.

## Server tasks

### Task 1: schema and migration
- Modify `prisma/schema.prisma`: model `PushDevice` (`push_devices`: id, userId, token @unique, mobileSessionId?, createdAt, lastSeenAt; relations cascade to User and MobileSession); User gets `pushRecordReminder Boolean @default(true)`, `pushReminderTime String @default("20:00")`, `pushBudgetAlert Boolean @default(true)`, `pushReminderSentOn String?`.
- Migration `prisma/migrations/20261224150000_add_push_devices/migration.sql`; apply locally with `prisma migrate dev`.

### Task 2: pure rules `src/lib/push-rules.ts` + `tests/push-rules.test.ts`
- `budgetCrossings(input: {dailyLimit, dailyBefore, amount, category?, categoryLimit?, categoryBefore?}): Array<{scope: "daily"|"category", ...}>` — only when before ≤ limit and before+amount > limit.
- `budgetMessage(crossing)` → `{title, body}` with the spec texts and `formatRupiah`-style "Rp 1.500.000".
- `reminderDue(user, nowKey, timeKey)` — enabled, time matches, not sent today.
- `isValidReminderTime("HH:MM")`.

### Task 3: sender `src/lib/push.ts`
- `sendPush(userId, data)` via `firebase-admin` messaging `sendEachForMulticast`; deletes tokens with `messaging/registration-token-not-registered` / `invalid-registration-token`; no-op without env; never throws.

### Task 4: live hook `src/lib/push-hook.ts`, wired in `src/lib/prisma.ts`
- Prisma `$extends` query extension on transaction, savingsGoal, savingsLog, credit, creditPayment, asset, assetTransfer, budgetLimit: after the write, resolve userId (from args/result, or parent for logs/payments/transfers) and `scheduleSync(userId)` (debounce 1 s per user, pure scheduler in push-rules tested).
- Transaction create with type EXPENSE: compute before-sums (excluding the new row) and send `budget` for each crossing when `pushBudgetAlert`.

### Task 5: endpoints
- `POST /api/mobile/push-token` (bearer): upsert by token, set userId + mobileSessionId.
- `GET/PATCH /api/mobile/notifications` (bearer): the three settings; PATCH validates time.
- Logout already deletes the session → device cascades.

### Task 6: cron `POST /api/cron/app-reminder`
- x-cron-secret; users with reminder on, a device, due now, no transaction and no check-in today → `reminder`; set `pushReminderSentOn` first (atomic updateMany where not sent) so a retry never resends.

Verify: `npm test`, `npx tsc --noEmit`, `npx eslint`, `npm run build`.

## App tasks

### Task 7: Firebase + token registration
- Dependencies firebase-messaging (BOM), no google-services plugin; BuildConfig fields from local.properties; `PushSetup.init(context)` returns false when unconfigured.
- `TaqueApi`: `registerPushToken`, `notificationSettings`, `updateNotificationSettings`; `PushRepository` with tests (TestServer).
- Register after login and in `onNewToken` when signed in.

### Task 8: messages, notifications, live refresh
- `TaqueMessagingService`: `sync` → `LiveSync.events` (SharedFlow) + widget update; `budget`/`reminder` → notification on channels "Peringatan budget" / "Pengingat mencatat"; PendingIntent with `target` extra.
- MainActivity handles `target` (record → open QuickSheet; budget → Budget tab); MainScaffold refreshes dompet/budget/savings/kredit on each LiveSync event.
- POST_NOTIFICATIONS request once after sign-in (Android 13+).
- Pure parsing `PushMessage.from(data)` with unit tests.

### Task 9: Profil → Notifikasi
- `NotificationSettingsViewModel` (load/save, tests) + card in ProfileScreen: switches, time, permission state with "Izinkan notifikasi".

### Task 10: widget
- Glance `TodayWidget`: "Pengeluaran hari ini", amount, "dari batas Rp Y", progress, "Catat" button → app with target record; signed out → "Masuk ke TaQue". Data via `/api/budget`, cached in DataStore; `TodayWidget.refresh(context)` on sync, app open, and `updatePeriodMillis` 30 min.

Verify: `./run-tests.sh`, install, manual check on emulator (with Firebase when configured).
