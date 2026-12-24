# Push notifications, widget and live sync — design

Date: 2026-12-24. Owner decisions: Firebase push (not polling); web deploy and APK 1.4.0 held until this is done.

## Intent

The app must feel live: whatever is recorded on the web, in the app, through Dyna AI or the WhatsApp bot shows up in the app and on its home-screen widget without pulling to refresh. The phone warns the user when nothing was recorded all day and when spending goes over the budget.

## Goals

1. **Live sync.** Any change to a user's money data (transaction, savings, credit, asset, budget) makes the server send a silent push; the app refreshes its open screens and the widget.
2. **No-record reminder.** At the user's reminder time (default 20:00 WIB), if there is no transaction and no "nihil" check-in today, a notification: "Belum ada catatan hari ini" — "Catat pemasukan atau pengeluaranmu supaya Dyna bisa bantu rekap." Tap opens Catat transaksi.
3. **Budget alert.** When an expense makes today's spending cross the daily limit, or a category's month cross its category budget, a notification right away, whatever the source (WhatsApp, Dyna, web, app). Daily: "Melewati batas harian" — "Pengeluaran hari ini Rp X dari batas Rp Y." Category: "Budget {kategori} terlewati" — "Bulan ini Rp X dari budget Rp Y." Sent once per crossing (going from under to over), not for every later expense.
4. **Widget.** Home-screen widget: today's spending against the daily limit with a progress bar, and a "Catat" button that opens the app on the Catat transaksi sheet. Updates on every sync push.
5. **Settings.** Profil → Notifikasi: switches for "Pengingat mencatat" (with time) and "Peringatan budget", plus the Android permission state with a button to allow it.

## Non-goals

- No change to the WhatsApp bot's own reminders and recaps.
- No notifications on the web (browser push).
- No iOS.

## Anti-goals

- Duplicate notifications for one event (e.g. a budget alert on every expense after the limit).
- Notifications for another account after logout or account switch.
- Breaking the build or the server when Firebase is not configured: push then simply does nothing.

## Approaches considered

- **Firebase Cloud Messaging push (chosen by owner).** Server notifies the phone the moment data changes. Needs a Firebase project and server changes. Instant.
- **Phone checks every 15–30 min (rejected).** No server change, but alerts arrive up to 30 min late, which defeats the budget alert.

Where the server triggers pushes:
- **One hook on Prisma transaction writes (chosen).** A Prisma client extension sees every create/update/delete of `transaction`, `savingsGoal`, `savingsLog`, `credit`, `creditPayment`, `asset`, `assetTransfer`, `budgetLimit` from any route (web, app, WA webhook, asset accounting) and schedules the push for that user. One place, nothing can be forgotten.
- Calling a notify function in each route (rejected): ~15 call sites, easy to miss one.

## Design

### Server (TaQue-Web)

- **Table `push_devices`**: id, userId, token (unique), mobileSessionId (cascade delete with the session), createdAt, lastSeenAt. Logout deletes the session and so the device; a token registered by another user moves to the new user.
- **User columns**: `pushRecordReminder` Boolean default true, `pushReminderTime` String default "20:00", `pushBudgetAlert` Boolean default true, `pushReminderSentOn` String? (date key, so a cron retry never sends twice).
- **Endpoints (bearer only)**: `POST /api/mobile/push-token {token}`; `GET/PATCH /api/mobile/notifications {pushRecordReminder, pushReminderTime, pushBudgetAlert}`.
- **Sender `src/lib/push.ts`**: FCM HTTP v1 through `firebase-admin`, credentials from env `FIREBASE_SERVICE_ACCOUNT` (JSON). Missing env → no-op. Tokens FCM reports as unregistered are deleted. All messages are data-only (`type: sync | budget | reminder`, title, body) so the app builds its own notification with its channel and tap action.
- **Hook**: Prisma `$extends` query extension on those models; after the write resolves, debounce per user (1 s) and send `sync`. For transaction creates of type EXPENSE, compute the crossing: daily spend before vs after (same rules as `getTransactionBudgetWarning`: source ≠ ASSET, Jakarta day) and the category month; send `budget` when it went from ≤ limit to > limit and the user has `pushBudgetAlert`.
- **Cron `POST /api/cron/app-reminder`** (x-cron-secret, run every minute like wa-reminder): users with `pushRecordReminder`, a push device, `pushReminderTime` = now (WIB), not sent today, no transaction and no check-in today → `reminder`.

### App (TaQue-Android)

- Firebase Messaging, initialised in code from BuildConfig values read from `local.properties` (`firebase.appId`, `firebase.apiKey`, `firebase.projectId`, `firebase.senderId`). Absent → push disabled, app builds and runs.
- `TaqueMessagingService`: `onNewToken` → register when signed in; on login also register; on logout the server drops it with the session. Messages: `sync` → app-wide refresh event (open screens reload) + widget update; `budget` / `reminder` → notification on channels "Peringatan budget" / "Pengingat mencatat"; tap opens the app (reminder → Catat transaksi sheet; budget → Budget tab).
- Android 13+: ask POST_NOTIFICATIONS once after sign-in; Profil shows the state and an "Izinkan notifikasi" button if denied.
- Widget with Jetpack Glance: data from `GET /api/budget` (dailyLimit, dailySpent), cached; refreshed on sync push, on app open and by the system every 30 min as a fallback. Signed out → "Masuk ke TaQue".
- Profil → Notifikasi card in the web's card style.

## Constraints

- Owner must create the Firebase project (Android app `id.my.taque`), give the four app values and a service-account JSON. Secrets stay out of git (local.properties, server .env).
- Server: production DB migration adds a table and 4 columns (needs the owner's go-ahead at deploy time, like before).
- Deploy order later: web first (migration + env), then APK.

## Left to the builder

Exact copy beyond the texts above, widget layout details, notification icons, debounce value.
