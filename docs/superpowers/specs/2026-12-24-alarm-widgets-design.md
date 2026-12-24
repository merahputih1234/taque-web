# Alarm, DND-proof sound, more widgets, hex hero — design

Approved by the owner on 2026-12-24 (chat). Follows `2026-12-24-push-notifications-widget-design.md`.

## Intent
The owner must never miss a budget alert or forget to record a day, even with the phone on Do Not Disturb or silent; and the home screen should show spending, wealth and savings that always match the app and the server.

## 1. Sound that DND does not block
- Budget and reminder notifications play their sound on the **alarm audio stream** (`AudioAttributes.USAGE_ALARM`): it plays on silent/vibrate and, by default, through DND (alarms are allowed in DND).
- New channel ids (old channels keep their settings forever): `budget_alert_v2`, `record_reminder_v2`, plus `record_alarm` for the alarm. All set `setBypassDnd(true)`; Android honours it once the user grants **Do Not Disturb access** (`ACCESS_NOTIFICATION_POLICY`).
- Profil → Notifikasi aplikasi gets a row "Bunyi saat Jangan Ganggu" with its state and a button that opens the DND-access settings page.
- Limit (said to the owner): nothing passes "Total silence".

## 2. Recording alarm
- Switch "Alarm pengingat" in the Notifikasi aplikasi card; uses the same "Jam pengingat". Stored on the device (it is a device alarm).
- Scheduled locally with `AlarmManager.setAlarmClock` at the reminder time (WIB) every day; rescheduled on boot, time change, app start, and when the switch or the time changes.
- When it fires: ask the server whether anything was recorded today (`GET /api/mobile/today` → `{ recorded: boolean }`, same rule as the cron: any transaction today or a check-in). Recorded → stay quiet. Not recorded, or server unreachable → ring.
- Ringing: full-screen alarm screen over the lock screen, looping alarm sound + vibration until the user acts; buttons **"Catat sekarang"** (opens the Dyna popup) and **"Tunda 10 menit"**. Also a notification with the same two actions. Stops itself after 5 minutes.
- When the alarm is on, the server's reminder push is not shown on that phone (no double).

## 3. Widgets
All widgets show a small TaQue logo and the name "TaQue" top-left. Signed out: "Masuk ke TaQue".
- **Pengeluaran hari ini** (exists): button "Catat" now opens the **Dyna popup**.
- **Total kekayaan** (new): total wealth (dashboard `totalWealth`); taller/wider sizes add wallet balance and the top assets. Tap → app, Dompet tab. Follows the app's hide-balance (eye) setting: hidden → "Rp •••••".
- **Target & tabungan** (new): total saved vs total target with a progress bar; larger sizes list goals (name, percent). Tap → app, Target tab.
- Sync: every server write already sends a `sync` push (1 s debounce) → all widgets reload; also on app data changes, sign-in/out, app open, and every 30 min. Widgets never keep their own numbers beyond a display cache; all input goes through the server.

## 4. Dyna popup
- A dialog-style activity over the home screen (not the full app): TaQue logo + "Chat Dyna", recent messages, input, the same confirm card (Simpan/Batal, budget warning) as the Chat tab, quota line.
- One conversation shared with the Chat tab on this phone: the conversation lives in an app-wide store (persisted on the device for the day), not in a screen's view model. The server keeps no chat history (the web doesn't either); transactions go through the server as today.
- "Scan struk" button opens the app straight into receipt scanning.

## 5. Hex hero background
`HeroCard` draws the web's `--hex-pattern` (56×100 tile, white 7% stroke 1.5) over its gradient, like `.ui-hero`. Applies to every hero card.

## Non-goals
Server-side chat history; passing "Total silence"; iPhone.

## Release
After everything: all app and web tests, manual checks on the emulator, then commit both repos and deploy (web with migration + FIREBASE_SERVICE_ACCOUNT + app-reminder cron; APK as a new version). Owner approved commit and deploy in the same message.
