# TaQue Android App — Stage 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A signed APK of a native TaQue app (sign in, onboarding, home, quick add, history, receipt scan, savings, profile, offline queue) that uses the same accounts and data as taque.my.id.

**Architecture:** The web gains token sign-in for the app (`mobile_sessions` table, three `/api/mobile/auth/*` routes) and its guard and proxy accept `Authorization: Bearer`, so every existing API route serves the app unchanged. The app is a new single-activity Kotlin/Compose project that only talks to those routes.

**Tech Stack:** Web: Next.js 16.5 App Router, Prisma 6.19/PostgreSQL, zod, `jose` (Google ID token check). App: Kotlin, Jetpack Compose + Material 3, Navigation Compose, Retrofit + OkHttp + kotlinx.serialization, DataStore + Android Keystore, Credential Manager, Room + WorkManager.

**Spec:** `docs/superpowers/specs/2026-12-24-android-app-design.md`

## Global Constraints

- Package / applicationId `id.my.taque`, app name "TaQue", minSdk 26, compile/target the newest installed SDK (android-37).
- Base URL `https://taque.my.id`; debug builds read an override from `local.properties` key `taque.baseUrl`.
- Server is the single source of truth: the app never computes balances or budgets itself, it shows API values.
- Token lifetime 90 days, extended on use; logout or a frozen account ends it immediately; only the SHA-256 hash is stored server-side.
- Login rules identical to the web: verified email, not frozen; Google audience = web `GOOGLE_CLIENT_ID`, `email_verified` must be true.
- App login endpoints: max 10 attempts per IP and 5 per email per 15 minutes, then 429 with Indonesian message.
- All user-facing copy in Indonesian, tone like the web ("Masuk", "Catat", "Simpan").
- Money input in the app behaves like the web AmountInput: no leading zero, clearable, thousand separators "1.500.000".
- Web changes must not alter cookie-based web sign-in or any bot route.
- Keystore file and passwords live outside the repo (`D:\Project_Android\keys\taque-release.jks`, passwords in `keystore.properties`, git-ignored).
- Build with JDK `D:\Program Files\Android\Android Studio\jbr`; AGP 9.2.1 and Gradle 9.6.1 (both already cached on this machine); Compose BOM = latest stable at build time.
- Deploying the web part to production needs the owner's explicit "iya" (standing rule).

## Review Focus

- **Expired or revoked token mid-use** → app clears the token and returns to sign-in with "Sesi berakhir, silakan masuk lagi." instead of crashing or looping. Test in Task 5 (`ApiClientTest.unauthorized_clears_token`).
- **Offline transaction retried after the server already saved it** → no duplicate; same `clientRequestId` is reused on every retry. Test in Task 9 (`PendingSenderTest.retry_reuses_client_request_id`).
- **User signed in but onboarding not finished** → app shows the questionnaire, never a broken home (API returns 401 for unfinished users). Test in Task 6 (`SessionViewModelTest.unfinished_onboarding_routes_to_questionnaire`).
- **Cookie request without Bearer header still works and Bearer for a frozen user is rejected** → web unchanged; frozen = 401. Test in Task 1 (`mobile-session.test.ts`).
- **Receipt photo larger than the 5 MB server limit** → app downscales/compresses to JPEG under 5 MB before upload. Test in Task 10 (`ImageCompressorTest.output_under_limit`).

---

## Part A — Web (repo `D:\Project_Android\TaQue-Web`, branch `feat/whatsapp-settings`)

### Task 1: Mobile sessions and Bearer support in guard and proxy

**Files:**
- Modify: `prisma/schema.prisma` (model `MobileSession`, relation on `User`)
- Create: `prisma/migrations/20261224090000_add_mobile_sessions/migration.sql`
- Create: `src/lib/mobile-token.ts` (pure, no `@/` imports)
- Create: `src/lib/mobile-session.ts`
- Modify: `src/lib/auth-guard.ts`, `src/proxy.ts`, `package.json` (script `test`)
- Test: `tests/mobile-token.test.ts`, `tests/mobile-session.test.ts`

**Interfaces:**
- Produces (`mobile-token.ts`): `generateToken(): string` (32 random bytes, base64url), `hashToken(token: string): string` (hex SHA-256), `readBearer(header: string | null): string | null` (trims, case-insensitive "Bearer", null if empty), `MOBILE_SESSION_DAYS = 90`.
- Produces (`mobile-session.ts`): `createMobileSession(userId: string, deviceName: string): Promise<{ token: string; expiresAt: Date }>`, `findUserByMobileToken(token: string, now?: Date): Promise<User | null>` (null if missing, expired or user frozen; slides `expiresAt` to now+90d and sets `lastUsedAt`, at most once per hour), `deleteMobileSession(token: string): Promise<void>`.
- Model: `MobileSession { id String @id @default(cuid()); userId; tokenHash String @unique; deviceName String @default(""); createdAt; lastUsedAt; expiresAt; user relation onDelete Cascade; @@index([userId]); @@map("mobile_sessions") }`.

- [ ] **Step 1: Write failing tests** — `tests/mobile-token.test.ts` (node:test): `readBearer("Bearer abc ")==="abc"`, `readBearer("bearer abc")==="abc"`, `readBearer("Basic x")===null`, `readBearer(null)===null`, `readBearer("Bearer ")===null`; `hashToken("a")` equals `"ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb"`; two `generateToken()` calls differ and match `/^[A-Za-z0-9_-]{43}$/`. `tests/mobile-session.test.ts` tests the pure decision helper `sessionDecision(session: {expiresAt: Date; lastUsedAt: Date; userFrozen: boolean} | null, now: Date): "reject" | "accept" | "accept-and-touch"` exported from `mobile-token.ts`: null→reject, expired→reject, frozen→reject, used 10 min ago→accept, used 2 h ago→accept-and-touch.
- [ ] **Step 2: Add script** `"test": "node --test --experimental-strip-types --no-warnings tests/*.test.ts"`; run `npm test`; expect FAIL (module not found).
- [ ] **Step 3: Implement `mobile-token.ts`** (node:crypto) and `sessionDecision`.
- [ ] **Step 4: Run `npm test`** → all PASS.
- [ ] **Step 5: Schema + migration** — add the model, write SQL by hand in the style of `20261223140000_add_record_nudges` (FK inside a `DO` block ignoring `duplicate_object`), `npx prisma format && npx prisma generate`, apply locally with `npx prisma db execute --file <migration.sql> --schema prisma/schema.prisma`.
- [ ] **Step 6: Implement `mobile-session.ts`** using `sessionDecision`.
- [ ] **Step 7: Guard** — in `getAuthenticatedUser()` read `(await headers()).get("authorization")` via `next/headers`; if `readBearer` returns a token, return `findUserByMobileToken(token)` (do not fall back to cookie when a Bearer header is present); otherwise keep the current cookie path untouched.
- [ ] **Step 8: Proxy** — in `src/proxy.ts`, for `pathname.startsWith("/api/")` with a non-empty Bearer header, `return NextResponse.next()` before the cookie check (route guard validates). Add `api/mobile/auth` to the matcher's excluded list.
- [ ] **Step 9: Verify** — `npx tsc --noEmit -p .`, `npx eslint` on changed files, `npm test`; start dev server, `curl -H "Authorization: Bearer nope" localhost:3005/api/dashboard` → 401 JSON from the route (body `"Masuk dan selesaikan kuesioner akun untuk melanjutkan."`), and the web dashboard still loads with a normal browser session.
- [ ] **Step 10: Commit** `feat: accept app bearer tokens alongside the web session`.

### Task 2: App email login, logout and rate limit

**Files:**
- Create: `src/lib/rate-limit.ts` (pure, in-memory), `src/app/api/mobile/auth/login/route.ts`, `src/app/api/mobile/auth/logout/route.ts`, `src/lib/mobile-auth-response.ts`
- Test: `tests/rate-limit.test.ts`

**Interfaces:**
- Consumes: Task 1 `createMobileSession`, `deleteMobileSession`, `readBearer`; existing `authenticateEmailPassword(email, password)` (`src/lib/password.ts`).
- Produces: `createRateLimiter({ limit: number; windowMs: number }): { hit(key: string, now?: number): boolean }` (true = allowed). `mobileAuthResponse(user, session)` → JSON `{ token, expiresAt, user: { id, name, email, onboardingCompleted } }` used by Tasks 2 and 3.
- Route contracts: `POST /api/mobile/auth/login` body `{ email, password, deviceName? }` → 200 as above; 401 `{ error: "Email atau kata sandi salah, atau email belum diverifikasi." }`; 429 `{ error: "Terlalu banyak percobaan. Coba lagi dalam 15 menit." }`. `POST /api/mobile/auth/logout` with Bearer → 200 `{ ok: true }` (also when already gone).

- [ ] **Step 1: Failing test** `tests/rate-limit.test.ts`: limiter `{limit:2, windowMs:1000}`: hits at t=0,1 allowed, t=2 blocked, t=1001 allowed again; separate keys independent.
- [ ] **Step 2: `npm test`** → FAIL.
- [ ] **Step 3: Implement `rate-limit.ts`** (Map of key → timestamps, prune on hit, cap map size 10 000).
- [ ] **Step 4: `npm test`** → PASS.
- [ ] **Step 5: Routes** — zod-parse body; IP from `x-forwarded-for` first value (nginx sets it) else `"unknown"`; check IP limiter (10/15 min) and email limiter (5/15 min, lower-cased email) before verifying the password.
- [ ] **Step 6: Verify against dev server** with a local verified test user: login → 200 with token; `curl -H "Authorization: Bearer <token>" /api/profile` → 200 profile; logout → 200; same token → 401; 6th wrong-password attempt for one email → 429. Remove the test user afterwards.
- [ ] **Step 7: tsc + eslint + commit** `feat: add email sign-in and sign-out for the Android app`.

### Task 3: App Google login

**Files:**
- Create: `src/lib/google-id-token.ts`, `src/app/api/mobile/auth/google/route.ts`
- Modify: `package.json` (add `jose` ^4 as a direct dependency; it is already in the tree via next-auth)

**Interfaces:**
- Consumes: `linkGoogleAccount(email, name)` (`src/lib/accounts.ts`), Task 2 `mobileAuthResponse`, limiter.
- Produces: `verifyGoogleIdToken(idToken: string): Promise<{ email: string; name: string | null }>` — `jwtVerify` with `createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"))`, issuer `accounts.google.com` or `https://accounts.google.com`, audience `process.env.GOOGLE_CLIENT_ID`; throws unless `email_verified === true`.
- Route: `POST /api/mobile/auth/google` body `{ idToken, deviceName? }` → 200 `mobileAuthResponse`; 401 `{ error: "Akun Google tidak bisa dipakai masuk." }` (bad token or frozen user); 429 as Task 2; 503 `{ error: "Login Google belum disiapkan." }` when `GOOGLE_CLIENT_ID` is empty.

- [ ] **Step 1: Implement** both files.
- [ ] **Step 2: Verify** — `curl` with `{"idToken":"garbage"}` → 401; empty body → 400; tsc + eslint + `npm run build` pass. (A real Google token is only testable from the app in Task 6.)
- [ ] **Step 3: Commit** `feat: add Google sign-in for the Android app`.

### Task 4: Deploy the web part (owner approval gate)

- [ ] **Step 1:** Report Tasks 1–3 to the owner and ask: "Boleh saya deploy login aplikasi Android ke VPS (termasuk tabel baru mobile_sessions)?" Wait for "iya".
- [ ] **Step 2:** Deploy with the recipe in memory `vps-split-release-state.md` (new release dir, copy `.env`, `npm ci`, `prisma generate`, `prisma migrate deploy`, build, back up and repoint the systemd drop-in, restart, `/welcome` 200 check with rollback; never `c=$(curl …)` under `set -e`). Push to `feat/whatsapp-settings` and `HEAD:master`.
- [ ] **Step 3:** Production check: `curl -X POST https://taque.my.id/api/mobile/auth/login -d '{}'` → 400 JSON (not a 401 from the proxy); web login still works (`/login` 200).

---

## Part B — App (new repo `D:\Project_Android\TaQue-Android`)

Package layout (`app/src/main/java/id/my/taque/`): `data/` (api, models, session store, repositories), `offline/` (Room + worker), `ui/theme`, `ui/<feature>/` (screen + viewmodel per feature), `util/`. One feature per package; screens never call Retrofit directly, only their ViewModel → repository.

### Task 5: Project scaffold, theme and API client

**Files:**
- Create: `settings.gradle.kts`, `build.gradle.kts`, `gradle/libs.versions.toml`, `gradle/wrapper/*` (copy wrapper from `D:\Project_Android\TaQue`, Gradle 9.6.1), `app/build.gradle.kts`, `app/src/main/AndroidManifest.xml` (INTERNET, ACCESS_NETWORK_STATE, CAMERA), `.gitignore` (incl. `keystore.properties`, `local.properties`, `*.jks`)
- Create: `ui/theme/Theme.kt`, `ui/theme/Color.kt`, `ui/theme/Type.kt`, `MainActivity.kt`, `TaqueApp.kt` (Application)
- Create: `data/api/TaqueApi.kt`, `data/api/ApiClient.kt`, `data/api/ApiResult.kt`, `data/session/SessionStore.kt`, `data/models/*.kt`
- Test: `app/src/test/.../data/api/ApiClientTest.kt`, `data/models/ModelsTest.kt`

**Interfaces:**
- Produces: `sealed interface ApiResult<out T> { Success(val data: T); Failure(val message: String, val code: Int?); Unauthorized }`; `suspend fun <T> apiCall(block: suspend () -> T): ApiResult<T>` maps HTTP error bodies `{ "error": "…" }` to `Failure(message)`, IO errors to `Failure("Tidak ada koneksi internet.", null)`, 401 to `Unauthorized` after `SessionStore.clear()`.
- `SessionStore` (DataStore, value encrypted with an AES/GCM key in AndroidKeyStore): `val token: Flow<String?>`, `suspend fun save(token: String, user: SessionUser)`, `suspend fun clear()`, `val user: Flow<SessionUser?>`; `@Serializable data class SessionUser(val id: String, val name: String, val email: String?, val onboardingCompleted: Boolean)`.
- `TaqueApi` (Retrofit, kotlinx-serialization converter, `ignoreUnknownKeys = true`), methods added by later tasks; this task adds `@GET("api/profile") suspend fun profile(): Profile`.
- Theme colours copied from the web's CSS variables (`src/app/globals.css` in TaQue-Web): read the primary deep purple, surface, text and income teal values there; font: the web's font family if bundled as a Google Font, else Material default.

- [ ] **Step 1: Scaffold** the Gradle project (`BuildConfig.BASE_URL` = `https://taque.my.id/`, debug overridable from `local.properties` `taque.baseUrl`); `gradlew.bat assembleDebug` with `JAVA_HOME` = Android Studio jbr → BUILD SUCCESSFUL, empty themed screen.
- [ ] **Step 2: Failing tests** (`MockWebServer`): `success_parses_profile_and_ignores_unknown_fields`; `error_body_message_is_surfaced` (400 `{"error":"Saldo kurang"}` → `Failure("Saldo kurang",400)`); `unauthorized_clears_token` (401 → `Unauthorized`, fake SessionStore cleared); `bearer_header_sent_when_token_present`; `network_error_maps_to_indonesian_message`.
- [ ] **Step 3: `gradlew.bat testDebugUnitTest`** → FAIL.
- [ ] **Step 4: Implement** `ApiClient` (OkHttp interceptor reads token from `SessionStore`, adds `Authorization: Bearer`), `apiCall`, `SessionStore`, models.
- [ ] **Step 5: Tests PASS.** `git init`, commit `chore: scaffold TaQue Android app with theme and API client`.

### Task 6: Sign in (email + Google), session routing, onboarding

**Files:**
- Create: `data/auth/AuthRepository.kt`, `ui/auth/LoginScreen.kt`, `ui/auth/LoginViewModel.kt`, `ui/session/SessionViewModel.kt`, `ui/onboarding/OnboardingScreen.kt`, `ui/onboarding/OnboardingViewModel.kt`, `ui/AppNavHost.kt`
- Test: `ui/auth/LoginViewModelTest.kt`, `ui/session/SessionViewModelTest.kt`, `ui/onboarding/OnboardingViewModelTest.kt`

**Interfaces:**
- Consumes: Task 2/3 route contracts; Task 5 `apiCall`, `SessionStore`.
- Produces: `AuthRepository.loginEmail(email, password): ApiResult<SessionUser>`, `loginGoogle(idToken): ApiResult<SessionUser>`, `logout()`; `SessionViewModel.state: StateFlow<SessionState>` with `SessionState { Loading, SignedOut, NeedsOnboarding, Ready }`; routes `login`, `onboarding`, `home` (+ later tasks add `history`, `savings`, `profile`, `scan`).
- Onboarding posts `POST api/onboarding` with the web's fields (`onboardingGoal` one of `expense-control|build-savings|track-income|manage-debt`, `name` 2–40 chars, `monthlyIncome`, `dailyLimit`, `firstGoalName`, `firstGoalAmount`, `firstGoalTargetDate` yyyy-MM-dd ≥ today, `reminderEnabled`, `recapEnabled`, `recapTime` HH:mm, `phoneWa`, `jobTitle`); labels copied from `src/app/onboarding/page.tsx` in TaQue-Web.
- Google: Credential Manager `GetGoogleIdOption` with `serverClientId` = web client ID `237907450147-qoedj7dvfe82bkhg4v4tgma5spjgc4gl.apps.googleusercontent.com`, `filterByAuthorizedAccounts=false`.

- [ ] **Step 1: Failing tests:** `email_login_success_saves_session`; `email_login_failure_shows_server_message`; `empty_fields_disable_submit`; `unfinished_onboarding_routes_to_questionnaire` (saved user with `onboardingCompleted=false` → `NeedsOnboarding`); `unauthorized_anywhere_returns_to_signed_out`; `onboarding_success_marks_ready`; `onboarding_rejects_past_goal_date`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Manual check on emulator** (debug build pointed at `https://taque.my.id` after Task 4): email login with the owner's account reaches home placeholder; Google button shows the account picker (sign-in itself works only after the owner registers the Android OAuth client — note it, don't block).
- [ ] **Step 6: Commit** `feat: sign in, session routing and onboarding`.

### Task 7: Home and quick add

**Files:**
- Create: `data/finance/FinanceRepository.kt`, `ui/home/HomeScreen.kt`, `ui/home/HomeViewModel.kt`, `ui/add/AddTransactionSheet.kt`, `ui/add/AddTransactionViewModel.kt`, `ui/components/AmountField.kt`, `util/Rupiah.kt`
- Test: `util/RupiahTest.kt`, `ui/components/AmountFieldStateTest.kt`, `ui/add/AddTransactionViewModelTest.kt`, `ui/home/HomeViewModelTest.kt`

**Interfaces:**
- Consumes: `GET api/dashboard?period=today` (`walletBalance`, `totalIncome`, `totalExpense`, `transactions`), `GET api/budget` (daily limit and today's spend — read the route for field names), `POST api/transactions` body `{type, category, amount, date: yyyy-MM-dd, description, source:"MANUAL", clientRequestId}`; 409 with budget warning → show the server message with a "Tetap catat" action that resends with `overrideBudget=true` (read the 409 body shape in the route).
- Produces: `formatRupiah(value: Double): String` ("Rp 1.500.000", negatives "-Rp 25.000"); `AmountFieldState.onInput(raw: String): AmountFieldState` with `display` and `plain` (same rules as web AmountInput: strip non-digits, no leading zero, `""` allowed, thousand dots); `FinanceRepository.addTransaction(input: NewTransaction): ApiResult<Unit>` (Task 9 wraps it with the offline queue). Categories list copied from the web's record form (`src/components/RecordingModal.tsx` / Dashboard category options).

- [ ] **Step 1: Failing tests:** `formatRupiah(1500000.0)=="Rp 1.500.000"`, `formatRupiah(-25000.0)=="-Rp 25.000"`; AmountField: `"0"`+`"5"`→display `"5"`; `"1500000"`→`"1.500.000"`, plain `"1500000"`; clearing → `""`; letters ignored; AddTransaction: amount 0 or empty category disables save; success closes sheet and refreshes home; budget 409 exposes `canOverride=true`; Home: values shown are exactly the API's (no local math).
- [ ] **Step 2–4:** run FAIL → implement → PASS.
- [ ] **Step 5: Emulator check:** record "Kopi 20.000" in the app → it appears on taque.my.id dashboard with the current time.
- [ ] **Step 6: Commit** `feat: home summary and quick add`.

### Task 8: Transaction history with edit and delete

**Files:**
- Create: `ui/history/HistoryScreen.kt`, `ui/history/HistoryViewModel.kt`, `ui/history/EditTransactionSheet.kt`
- Modify: `data/finance/FinanceRepository.kt`, `data/api/TaqueApi.kt`
- Test: `ui/history/HistoryViewModelTest.kt`

**Interfaces:**
- Consumes: `GET api/transactions` (list), `PATCH api/transactions/{id}` (`type, category, amount, date, description`), `DELETE api/transactions/{id}`; transactions with `source == "ASSET"` are read-only (server returns 409) — the app hides edit/delete for them.
- Produces: `HistoryViewModel` grouping by WIB date (`ZoneId.of("Asia/Jakarta")`), newest first, each row showing time HH:mm.

- [ ] **Step 1: Failing tests:** `groups_by_jakarta_date_newest_first` (a transaction at 2026-12-23T17:30Z lands under 24 Des); `asset_rows_are_read_only`; `delete_asks_confirmation_then_removes_row`; `edit_failure_keeps_sheet_open_with_message`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat: transaction history with edit and delete`.

### Task 9: Offline queue

**Files:**
- Create: `offline/PendingTransaction.kt` (Room entity), `offline/PendingDao.kt`, `offline/OfflineDatabase.kt`, `offline/PendingSender.kt`, `offline/SendPendingWorker.kt`
- Modify: `data/finance/FinanceRepository.kt` (`addTransaction` enqueues on network failure), `ui/home/HomeScreen.kt` (banner "N transaksi menunggu dikirim")
- Test: `offline/PendingSenderTest.kt`

**Interfaces:**
- Consumes: `POST api/transactions` with `clientRequestId` (server returns the existing row for a repeated id — see `src/app/api/transactions/route.ts`).
- Produces: `PendingSender.sendAll(): SendReport(sent: Int, failed: Int, needsReview: Int)`; entity keeps `clientRequestId` (UUID generated once at creation), payload, `status` (`PENDING|NEEDS_REVIEW`), `lastError`. 4xx other than 401/409 → `NEEDS_REVIEW` with the server message; 409 budget → `NEEDS_REVIEW` (user decides); IO error → stays `PENDING`. Worker: unique periodic + one-shot work with `NetworkType.CONNECTED` constraint, enqueued on app start and after each enqueue.

- [ ] **Step 1: Failing tests:** `network_failure_enqueues_instead_of_losing`; `retry_reuses_client_request_id` (two sends of one row carry the same id); `success_removes_row`; `validation_error_marks_needs_review_with_message`; `unauthorized_stops_and_keeps_rows`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Emulator check:** airplane mode → add a transaction → banner shows 1 → airplane off → banner clears and the transaction appears once on the web.
- [ ] **Step 6: Commit** `feat: queue transactions recorded offline`.

### Task 10: Receipt scan

**Files:**
- Create: `ui/scan/ScanScreen.kt`, `ui/scan/ScanViewModel.kt`, `util/ImageCompressor.kt`
- Modify: `data/api/TaqueApi.kt` (`@Multipart @POST("api/ocr/receipt")`, part name `file`)
- Test: `util/ImageCompressorTest.kt`, `ui/scan/ScanViewModelTest.kt`

**Interfaces:**
- Consumes: `POST api/ocr/receipt` → `ReceiptDraft` (read `src/lib/receipt-ocr.ts` in TaQue-Web for fields); saving goes through Task 7 `FinanceRepository.addTransaction` with `source = "OCR"`.
- Produces: `ImageCompressor.compress(input: ByteArray, maxBytes: Int = 4_500_000, maxSide: Int = 2000): ByteArray` (JPEG, lowers quality from 90 in steps of 10 down to 50, then halves dimensions until under the limit). Capture via `ActivityResultContracts.TakePicture` into a cache-dir `FileProvider` URI, or the photo picker; image never stored beyond the cache file, which is deleted after upload.

- [ ] **Step 1: Failing tests:** `output_under_limit` (Robolectric, synthetic 4000×4000 noisy bitmap → < 4.5 MB and valid JPEG); `draft_is_editable_before_save`; `ocr_error_message_is_shown`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Emulator check** with a receipt image from the gallery: draft appears, edit amount, save → visible on web with source OCR.
- [ ] **Step 6: Commit** `feat: scan receipts with the camera`.

### Task 11: Savings

**Files:**
- Create: `ui/savings/SavingsScreen.kt`, `ui/savings/SavingsViewModel.kt`, `ui/savings/GoalFormSheet.kt`, `ui/savings/TransferSheet.kt`
- Modify: `data/api/TaqueApi.kt`, new `data/savings/SavingsRepository.kt`
- Test: `ui/savings/SavingsViewModelTest.kt`

**Interfaces:**
- Consumes: `GET api/savings` (`walletBalance`, `assets`, `goals` with `targetAmount`, `currentAmount`, `logs`), `POST api/savings` (`name, category, targetAmount, priority LOW|MEDIUM|HIGH, targetDate, autoAllocateEnabled=false`), `POST api/savings/{id}/transfer` (`type DEPOSIT|WITHDRAW, amount, notes?, assetId?`; no `assetId` = wallet). 409 → show "Saldo baru saja berubah. Muat ulang lalu coba lagi." and reload.
- Produces: transfer max = deposit: min(source balance, target − current); withdraw: current amount (same rule as the web page `src/app/tabungan/page.tsx`).

- [ ] **Step 1: Failing tests:** `deposit_max_is_min_of_source_and_remaining`; `withdraw_max_is_current_amount`; `deposit_from_asset_sends_asset_id`; `conflict_reloads_and_shows_message`; `progress_percent_capped_at_100`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat: savings goals with deposit and withdraw`.

### Task 12: Profile, sign out, bottom navigation

**Files:**
- Create: `ui/profile/ProfileScreen.kt`, `ui/profile/ProfileViewModel.kt`, `ui/MainScaffold.kt` (bottom bar: Beranda, Riwayat, + (quick add), Tabungan, Profil; scan reachable from the + sheet)
- Test: `ui/profile/ProfileViewModelTest.kt`

**Interfaces:**
- Consumes: `GET/PATCH api/profile` (`name`, `phoneWa`, `reminderEnabled`, `recapEnabled`, `recapTime`, `monthlyIncome`, `dailyLimit` — PATCH requires `name`, see `ProfileSchema`), `streakCount` displayed; Task 6 `AuthRepository.logout()` (calls `/api/mobile/auth/logout`, then clears the store even if offline).
- [ ] **Step 1: Failing tests:** `save_sends_name_and_switches`; `logout_clears_session_even_when_offline`; `invalid_recap_time_blocks_save`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat: profile, sign out and bottom navigation`.

### Task 13: Release APK and handover

**Files:**
- Modify: `app/build.gradle.kts` (`signingConfigs.release` reading `keystore.properties`, `isMinifyEnabled = true` with keep rules for kotlinx.serialization models and Retrofit), `app/proguard-rules.pro`
- Create: `README.md` (build, install, base-URL override, Google client setup)

- [ ] **Step 1:** Create keystore with `keytool` (JDK jbr) at `D:\Project_Android\keys\taque-release.jks`, alias `taque`, random passwords written to `D:\Project_Android\TaQue-Android\keystore.properties` (git-ignored).
- [ ] **Step 2:** `gradlew.bat testDebugUnitTest assembleRelease` → all tests PASS, `app/build/outputs/apk/release/app-release.apk` exists; `apksigner verify --print-certs` shows the `taque` certificate; record its SHA-1 (`keytool -list -v`).
- [ ] **Step 3: Smoke test** on the emulator with the release APK: install, email login, add transaction, history, savings deposit, scan from gallery, offline queue, sign out — each step works against taque.my.id; no crash in `adb logcat` (minify keep rules hold).
- [ ] **Step 4:** Copy the APK to `D:\Project_Android\TaQue-APK\taque-1.0.0.apk`; commit `chore: signed release build`.
- [ ] **Step 5: Handover to the owner (Indonesian):** where the APK is; how to install; back up the keystore folder (losing it blocks updates); steps to create the Android OAuth client in Google Cloud Console (type Android, package `id.my.taque`, SHA-1 from Step 2, same project as the web client) so Google sign-in starts working with no app change.
