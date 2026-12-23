# TaQue Android app — design

Date: 2026-12-24 · Status: approved in conversation ("APK dulu, sudah sesuai, jalankan")

## Intent

A real, native Android app for TaQue users, so they can install TaQue on
their phone like any other app instead of opening the website. It uses the
same accounts and the same data as taque.my.id: a transaction recorded in the
app, on the web, or through the WhatsApp bot shows up everywhere.

## Goals

- Native Android app (not a wrapped website) named "TaQue", package `id.my.taque`.
- Sign in with email/password or Google, same accounts as the web.
- Looks like the web redesign: deep purple, cards, same type feel.
- Ships in stages; stage 1 is usable on its own.
- First distribution: a signed APK the owner installs and tests; Play Store later.

## Non-goals (for now)

- Play Store listing, privacy-policy page, store assets.
- Admin panel in the app (stays web-only).
- A separate backend: the app talks only to taque.my.id.
- iOS.

## Anti-goals

- Data that disagrees with the web (own balance math, own categories). The
  server stays the single source of truth; the app shows what the API returns.
- Breaking web sign-in or any existing web/bot behaviour while adding app auth.
- Losing a transaction the user typed while offline.

## Stages

1. **Stage 1 (first APK)**
   - Sign in (email/password, Google), onboarding questionnaire for new users, sign out.
   - Home: wallet balance, today's income/expense, remaining daily budget.
   - Quick "+" to record income/expense.
   - Transaction history with edit and delete.
   - Receipt scan with the camera (server OCR, review the draft, then save).
   - Savings: list, create, deposit/withdraw.
   - Profile: name, WhatsApp number, reminder switches, sign out.
   - Offline: transactions typed offline are queued and sent when back online.
2. **Stage 2:** debts/receivables, per-category budget, assets/accounts and
   transfers, Dyna chat, PDF report.
3. **Stage 3:** phone notifications (daily record reminder like the WhatsApp
   one), home-screen balance widget.

Each stage ends with a signed APK the owner installs.

## Approaches considered

- **Native Kotlin + Jetpack Compose (chosen by the owner).** Feels like a real
  app, allows notifications and widgets later; most work, needs app sign-in on
  the web.
- Trusted Web Activity wrapping taque.my.id: fast and always in sync, but it is
  still the website (online only, no widget or other native features).
- Continue the old XML prototype at `D:\Project_Android\TaQue`: outdated
  package (`com.example.taque`), LAN URLs and an old Python backend; most
  screens would be rewritten anyway, on older technology.

## Web changes (TaQue-Web)

Today every API route identifies the user through the next-auth cookie
(`getAuthenticatedUser` in `src/lib/auth-guard.ts`). The app gets its own
sign-in that returns a token, and the guard also accepts that token, so the
existing routes serve the app without changes.

- New table `mobile_sessions`: id, userId, SHA-256 hash of the token,
  device name, createdAt, lastUsedAt, expiresAt. The raw token is only ever
  sent to the phone once.
- `POST /api/mobile/auth/login` — email + password, reusing
  `authenticateEmailPassword` (`src/lib/password.ts`); same rules as the web
  (verified email, not frozen).
- `POST /api/mobile/auth/google` — a Google ID token from Android Credential
  Manager, verified against Google's keys with audience = the web client ID;
  then `linkGoogleAccount` (`src/lib/accounts.ts`) exactly like web sign-in.
- `POST /api/mobile/auth/logout` — deletes the session.
- `getAuthenticatedUser` checks `Authorization: Bearer <token>` first, then
  the cookie. Expired sessions or frozen users get 401.
- Token lifetime 90 days, extended on use (my call: users stay signed in
  like other finance apps; signing out or freezing ends it at once).
- The web has no login rate limiter today; the two app login endpoints get a
  simple per-IP and per-email attempt limit (my call).

## App (new project `D:\Project_Android\TaQue-Android`, own git repo)

My calls on how it gets made, built on what the machine already has
(Android SDK 35–37, Android Studio JDK at `D:\Program Files\Android\Android Studio\jbr`,
Gradle 9.x, emulator):

- Kotlin, Jetpack Compose, Material 3, single activity, Navigation Compose.
- minSdk 26 (Android 8), target the newest installed SDK.
- Networking: Retrofit + OkHttp + kotlinx.serialization; one interceptor adds
  the bearer token and sends the user to sign-in on 401.
- Token stored with DataStore encrypted via Android Keystore.
- Google sign-in: Credential Manager ("Sign in with Google").
- Offline queue: Room table of pending transactions + WorkManager to send
  them when the network returns, using the existing `clientRequestId` of `POST /api/transactions`
  so a retry never creates a duplicate.
- Camera: system photo picker / camera intent, image compressed before upload
  to the existing `/api/ocr/receipt`.
- Base URL `https://taque.my.id`; a debug build can point at a local server.
- Theme taken from the web's colours and font so both feel like one product.
- Release APK signed with a new keystore kept outside the repo; the owner
  keeps a backup (losing it blocks future updates of installed apps).

## What the owner has to do

- Google Cloud Console: create an **Android OAuth client** for package
  `id.my.taque` with the signing key's SHA-1 (I provide the SHA-1 and steps).
  Until then Google sign-in in the app is unavailable; email sign-in works.
- Install the APK on a phone (allow installing from this source).

## Left to the builder

Screen-by-screen layout details, exact API payload mapping (read each route),
error copy (Indonesian, matching the web's tone), test coverage per layer.
