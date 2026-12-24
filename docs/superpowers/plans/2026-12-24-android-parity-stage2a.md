# Android parity stage 2a Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The app gets the web's menu, look and theme choice, a native Dompet screen identical to `/dompet`, a full Profil identical to `/profil`, and an update notice.

**Architecture:** Web gains one public route (`/api/mobile/version`). The app replaces Home + History with `ui/dompet`, rebuilds `ui/profile` section by section from `src/app/profil/page.tsx`, adds shared web-style components in `ui/components/Web.kt`, and a theme preference in DataStore. All copy is taken verbatim from the named web files.

**Tech Stack:** Next.js 16 route + node:test (web); Kotlin/Compose, Retrofit, DataStore, `com.composables:icons-lucide-android:2.2.1`, JUnit + MockWebServer (app).

**Spec:** `docs/superpowers/specs/2026-12-24-android-app-parity-design.md`

## Global Constraints

- No WebView/TWA anywhere in the app (owner's decision).
- Copy (titles, labels, hints, errors, empty states) is copied word for word from the web file each task names.
- Colours from TaQue-Web `src/app/globals.css`: deep `#26135c`, deep-2 `#341c78`, teal `#17aeb4`, orange/amber-500 `#f59a2a`, coral/red-500 `#f26b4f`, background `#f6f3fd`, card `#ffffff`, card border `#ece6f8`, muted `#5b5078`; dark: background `#140b30`, foreground `#f2edff`, card `#1d1242`, card border `#33265f`, muted `#b8acd9`, dark primary button `#a98bff` on `#140b30`.
- Card radius 20 dp (1.25rem), hero radius 24 dp with gradient `#26135c → #341c78 → #2a1766` (135°) plus teal glow top-right; buttons 44 dp high (md), radius 12 dp.
- Font Plus Jakarta Sans (already bundled), including weight 900 for the web's `font-black`.
- Icons: lucide, same names as the web file uses.
- Server is the only source of truth; no client-side balance math beyond what the web page itself computes.
- Tests: app `./run-tests.sh`, web `npm test`. Web changes are committed locally only; deploy needs the owner's "iya".

## Review Focus

- Switching period quickly (Bulan ini → Minggu ini → Hari ini): only the last chosen period's numbers may show. Test `latest_period_wins` in Task 3.
- PDF route answers JSON error (401/500) instead of a PDF: show the error, never open a broken file. Test `pdf_error_is_reported_not_saved` in Task 4.
- Photo larger than 2 MB or a PNG/WEBP: compressed to JPEG ≤ 2 MB before upload; a 413 shows the server message. Test `photo_is_compressed_under_2mb` in Task 5.
- Account deleted: session cleared and this owner's offline queue emptied, so nothing is sent for a deleted account. Test `delete_account_signs_out_and_clears_queue` in Task 7.
- Theme "Sistem" while the phone switches dark mode: follows the phone without restart. Test `system_mode_follows_phone` in Task 2.

---

### Task 1: Web — app version route

**Files:**
- Create: `src/lib/android-release.ts`, `src/app/api/mobile/version/route.ts`, `tests/android-release.test.ts`
- Modify: `src/proxy.ts` (matcher excludes `api/mobile/version`)

**Interfaces:**
- Produces: `GET /api/mobile/version` → `{ versionCode: number, versionName: string, downloadUrl: string }`, public, `Cache-Control: no-store`.

- [ ] **Step 1: Write the failing test** `tests/android-release.test.ts`:
  - `latestAndroidRelease({ ANDROID_VERSION_CODE: "2", ANDROID_VERSION_NAME: "1.1.0", ANDROID_APK_URL: "https://taque.my.id/download/taque.apk" })` deep-equals `{ versionCode: 2, versionName: "1.1.0", downloadUrl: "https://taque.my.id/download/taque.apk" }`.
  - Missing or non-numeric code → `{ versionCode: 0, versionName: "", downloadUrl: "" }` (no update offered).
  - A URL that is not `https://` → same "no update" result.
- [ ] **Step 2:** `npm test` → FAIL (module missing).
- [ ] **Step 3:** Implement `latestAndroidRelease(env: Record<string, string | undefined>)` and the route (reads `process.env`), add `api/mobile/version` to the proxy matcher exclusion next to `api/mobile/auth`.
- [ ] **Step 4:** `npm test` → PASS; `npx tsc --noEmit` clean.
- [ ] **Step 5:** Commit `feat: app version route for update notices`.

### Task 2: App — theme, tokens, lucide, web components

**Files:**
- Create: `ui/theme/ThemeMode.kt`, `data/settings/ThemeStore.kt`, `ui/components/Web.kt`, test `ui/theme/ThemeModeTest.kt`
- Modify: `ui/theme/Color.kt`, `Theme.kt`, `Type.kt`, `MainActivity.kt`, `TaqueApp.kt`, `gradle/libs.versions.toml`, `app/build.gradle.kts`

**Interfaces:**
- Produces:
  - `enum class ThemeMode(val key: String) { Light("light"), Dark("dark"), System("system") }`, `fun ThemeMode.isDark(systemDark: Boolean): Boolean`, `fun themeModeOf(key: String?): ThemeMode` (unknown → System).
  - `interface ThemeStore { val mode: Flow<ThemeMode>; suspend fun set(mode: ThemeMode) }`, `DataStoreThemeStore(context)`; `AppContainer.theme: ThemeStore`.
  - `TaqueTheme(mode: ThemeMode, content)`.
  - In `Web.kt`: `WebCard(modifier, padded = true, danger = false, content)`, `HeroCard(modifier, content)`, `Eyebrow(text)`, `PageHeader(eyebrow, title, description?, actions: @Composable RowScope.() -> Unit = {})`, `CardHeader(title, icon: ImageVector?, description?)`, `Segmented(options: List<Pair<String,String>>, value, onChange)`, `WebButton(text, onClick, variant: ButtonVariant = Primary, size = Md, icon?, enabled)` with `enum ButtonVariant { Primary, Accent, Secondary, Ghost, Danger, Soft }`, `WebSwitchRow(icon, label, description, checked, onChange)`, `WebField(label, hint?, content)`.

- [ ] **Step 1: Failing test** `ThemeModeTest`: `system_mode_follows_phone` (System.isDark(true) == true, System.isDark(false) == false), `light_and_dark_ignore_phone`, `unknown_key_is_system` (`themeModeOf("blue") == ThemeMode.System`, `themeModeOf(null) == System`).
- [ ] **Step 2:** `./run-tests.sh` → FAIL (unresolved).
- [ ] **Step 3:** Implement. Add `FontWeight.Black` to `Jakarta`. Dark primary `#a98bff`, onPrimary `#140b30`. Button colours from `buttonClass` in TaQue-Web `src/components/ui.tsx` (map Tailwind names to the `globals.css` palette). `MainActivity` collects `container.theme.mode` and passes it to `TaqueTheme`. Add `icons-lucide-android = "2.2.1"` (`com.composables:icons-lucide-android`); if it does not resolve, ledger a ruling and generate the needed `ImageVector`s from `node_modules/lucide-react` in TaQue-Web.
- [ ] **Step 4:** `./run-tests.sh` → all pass.
- [ ] **Step 5:** Commit `feat: web theme, colours, icons and shared components`.

### Task 3: App — Dompet data

**Files:**
- Create: `ui/dompet/DompetViewModel.kt`, `ui/dompet/DompetCopy.kt`, test `ui/dompet/DompetViewModelTest.kt`, `ui/dompet/DompetCopyTest.kt`
- Modify: `data/models/Finance.kt`, `data/api/TaqueApi.kt`, `data/finance/FinanceRepository.kt`
- Delete: `ui/home/HomeViewModel.kt`, `ui/history/HistoryViewModel.kt` and their tests (edit/delete tests move to `DompetViewModelTest`)

**Interfaces:**
- Consumes: `FinanceRepository` (stage 1), `TestServer.route` (tests).
- Produces:
  - `Dashboard` gains `totalSavings`, `totalAssets`, `totalWealth`, `assets: List<DashboardAsset(id, name, category, providerCode?, balance)>`, `nearestCredit: NearestCredit?(title, personName, totalAmount, paidAmount, dueDate)`, `prioritySaving: PrioritySaving?(name, targetAmount, currentAmount, targetDate)`; `Transaction` gains `isRead: Boolean = true`.
  - `FinanceRepository.dashboard(period: Period): ApiResult<Dashboard>`, `markRead(id): ApiResult<Unit>` (PATCH `{ "isRead": true }`).
  - `enum class Period(val key: String, val label: String) { Today("today","Hari ini"), Week("week","Minggu ini"), Month("month","Bulan ini"), All("all","Semua") }`.
  - `fun dashboardInsight(income: Double, expense: Double, period: Period): Pair<String, String>` and `fun dynaTip(data: Dashboard?, loading: Boolean): String` — ports of `getDashboardInsight` (TaQue-Web `src/lib/finance-insights.ts`) and `dynaTip` (`src/components/Dashboard.tsx`), same strings including emoji.
  - `DompetState(loading, loaded, period = Month, data: Dashboard?, search: String, searchOpen, showBalance = true, groups: List<HistoryGroup>, editing: EditDraft?, confirmDelete: Transaction?, deleting, error)`; `DompetViewModel(finance)` with `refresh()`, `setPeriod(Period)`, `setSearch(String)`, `toggleSearch()`, `toggleBalance()`, `open(Transaction)` (marks read then edit), plus the stage 1 edit/delete functions moved unchanged (`onEditType`, `onEditCategory`, `onEditAmount`, `onEditDescription`, `saveEdit`, `cancelEdit`, `askDelete`, `confirmDelete`, `cancelDelete`). `HistoryGroup`/`HistoryRow`/`EditDraft` move to `ui/dompet`.

- [ ] **Step 1: Failing tests**
  - `DompetCopyTest`: one test per insight branch with exact web strings, e.g. `dashboardInsight(0.0, 0.0, Period.Month)` == `"Mulai dari satu langkah kecil 🌱" to "Belum ada transaksi tercatat bulan ini. Catat satu saja dulu, biar pola keuanganmu mulai kelihatan."`; `dashboardInsight(500_000.0, 200_000.0, Period.Week).first == "Cash flow kamu positif! 🎉"` and second contains `"Rp 300.000"` and `"minggu ini"`; Period.All uses `"sejak mulai mencatat"`; `dynaTip` returns the prioritySaving sentence with the goal name in “ ”.
  - `DompetViewModelTest`: `loads_month_by_default` (request path `/api/dashboard?period=month`); `latest_period_wins` (slow month response, then `setPeriod(Today)`: state shows today's numbers); `search_filters_category_description_amount` (`"kopi"` keeps only the "Kopi" row, case-insensitive, `"25000"` matches amount); `groups_by_jakarta_day_newest_first`; `open_unread_marks_read` (PATCH body `{"isRead":true}` sent, then edit draft open); moved stage 1 edit/delete tests pass.
- [ ] **Step 2:** `./run-tests.sh` → FAIL.
- [ ] **Step 3:** Implement. Cancel the previous load job when the period changes.
- [ ] **Step 4:** `./run-tests.sh` → all pass.
- [ ] **Step 5:** Commit `feat: Dompet data with periods, insight and search`.

### Task 4: App — Dompet screen, new menu, PDF

**Files:**
- Create: `ui/dompet/DompetScreen.kt`, `ui/dompet/QuickSheet.kt`, `data/finance/ReportRepository.kt`, test `data/finance/ReportRepositoryTest.kt`
- Modify: `ui/main/MainScaffold.kt`, `ui/savings/SavingsScreen.kt` (title "Target tabungan", web look), `data/api/TaqueApi.kt`, `res/xml/file_paths.xml`
- Delete: `ui/home/HomeScreen.kt`, `ui/history/HistoryScreen.kt`

**Interfaces:**
- Consumes: Task 2 components, Task 3 `DompetViewModel`.
- Produces: `TaqueApi.reportPdf(@Query("period") period: String): ResponseBody` (`@Streaming`); `ReportRepository(client, cacheDir: File).download(period: Period): ApiResult<File>` writing `cacheDir/reports/laporan-taque-<period>.pdf`; `Tab` enum becomes `Dompet("Dompet", Lucide.House)`, `Target("Target", Lucide.PiggyBank)`, `Profil("Profil", Lucide.UserRound)` in that order (Budget, Chat, Kredit, Admin are inserted in web order by later stages).

- [ ] **Step 1: Failing test** `ReportRepositoryTest`: `pdf_is_saved` (200 with bytes `%PDF-1.4…` → file exists with the same bytes); `pdf_error_is_reported_not_saved` (500 `{"error":"Gagal membuat laporan."}` → `Failure("Gagal membuat laporan.")`, no file left); a 200 whose body does not start with `%PDF` → Failure, no file.
- [ ] **Step 2:** `./run-tests.sh` → FAIL.
- [ ] **Step 3:** Implement. `DompetScreen` follows `src/components/Dashboard.tsx` top to bottom on a phone: PageHeader (eyebrow "Dompet", insight title/subtitle, actions: search, PDF, "Catat transaksi"), search bar, error, hero "Total kekayaan" with eye toggle and Dompet/Tabungan/Aset tiles, "Catatan Dyna" card (robot image placeholder `taque-mark` until stage 2c; "Ngobrol dengan Dyna" hidden until Chat exists), "Arus uang" card with Segmented periods and two flow tiles that open the income/expense detail list, "Target tabungan" card (opens Target tab), "Aset" card with the asset list (Isi/Tarik/Tambah aset arrive in 2b, so they are not shown), "Utang & piutang" row (not tappable until 2b), "Riwayat transaksi" grouped by day with unread dot, `+`/`−` amounts, empty states, and the stage 1 pending banner above the hero. "Catat transaksi" opens `QuickSheet` (title "Catat transaksi", "Pilih cara yang paling praktis.", options "Catat manual" / "Scan struk" with the web descriptions) leading to the stage 1 add sheet / scan screen. PDF opens via `ACTION_VIEW` (`application/pdf`) through the FileProvider. Remove the centre `+`. App opens on Dompet.
- [ ] **Step 4:** `./run-tests.sh` → all pass; `./gradlew -q installDebug`; on the emulator against the local server: Dompet shows the hero, periods switch, search filters, a transaction opens for edit, PDF opens in a viewer.
- [ ] **Step 5:** Commit `feat: Dompet screen and web menu`.

### Task 5: App — Profil hero, form, theme, report, help

**Files:**
- Create: `data/profile/PhotoRepository.kt`, test `data/profile/PhotoRepositoryTest.kt`
- Modify: `ui/profile/ProfileScreen.kt`, `ui/profile/ProfileViewModel.kt`, `data/api/TaqueApi.kt`, `data/models/Profile.kt`, `util/ImageCompressor.kt` (max bytes parameter already exists), test `ui/profile/ProfileViewModelTest.kt`

**Interfaces:**
- Consumes: Task 2 `ThemeStore`, components; Task 4 `ReportRepository`.
- Produces: `TaqueApi.profilePhoto(): ResponseBody`, `uploadProfilePhoto(@Part photo: MultipartBody.Part): MessageResponse`, `deleteProfilePhoto(): MessageResponse`; `@Serializable data class MessageResponse(val message: String = "")`; `PhotoRepository(client).load(): ApiResult<ByteArray?>` (404 → Success(null)), `upload(jpeg: ByteArray): ApiResult<String>` (part name `photo`, `profile.jpg`, `image/jpeg`), `delete(): ApiResult<String>`; `ProfileViewModel` gains `photo: ByteArray?`, `photoBusy`, `photoMessage`, `themeMode`, `setTheme(ThemeMode)`, `budgetSummary` (port of `getDailyBudgetSummary`).

- [ ] **Step 1: Failing tests** `PhotoRepositoryTest`: `no_photo_is_null` (404 → Success(null)); `upload_sends_photo_part` (request is multipart with part name `photo`); `photo_is_compressed_under_2mb` (ProfileViewModel given a 3 MB image source uploads ≤ 2_000_000 bytes JPEG; 413 `{"error":"Ukuran foto maksimal 2 MB."}` → that message in state). `ProfileViewModelTest`: `budget_summary_matches_web` (dailyLimit 100_000, income 2_500_000 → estimatedMonthlySpend 3_000_000, exceedsIncome true, shortfall 500_000); `theme_choice_is_stored`.
- [ ] **Step 2:** `./run-tests.sh` → FAIL.
- [ ] **Step 3:** Implement the screen from `src/app/profil/page.tsx` in order: PageHeader ("Akun", "Profil & pengaturan", description), hero (photo or `UserRound`, camera badge, name, job title or "Mengatur keuangan pribadi", streak chip with `Flame`, "Ganti foto"/"Hapus"), "Data diri & anggaran", "Pengingat & rekap", "WhatsApp Dyna", sticky save bar ("Perubahan sudah tersimpan." / "Simpan setelah mengubah data di atas.", "Simpan profil"), "Tampilan" (Terang/Gelap/Sistem), "Data & laporan" (monthly PDF via `ReportRepository`), "Bantuan" (text; the website link opens the browser at `https://taque.my.id/welcome`). Photo picker: `PickVisualMedia` image only, compressed with `ImageCompressor.compress(input, maxBytes = 2_000_000, maxSide = 1024)`.
- [ ] **Step 4:** `./run-tests.sh` → all pass.
- [ ] **Step 5:** Commit `feat: Profil like the web, with photo and theme`.

### Task 6: App — Akun & keamanan (email, password)

**Files:**
- Create: `data/account/AccountRepository.kt`, `ui/profile/SecurityViewModel.kt`, `ui/profile/SecuritySection.kt`, test `ui/profile/SecurityViewModelTest.kt`
- Modify: `data/api/TaqueApi.kt`, `TaqueApp.kt`

**Interfaces:**
- Produces: `AccountRepository(client)` with `requestEmailChange(email): ApiResult<String>` (POST `api/account/email` `{email}`), `confirmEmailChange(code): ApiResult<String>` (POST `api/account/email/confirm` `{code}`), `changePassword(current, new): ApiResult<String>` (PATCH `api/account/password` `{currentPassword,newPassword}`), `deleteAccount(email, password?): ApiResult<String>` (DELETE `api/account` `{email, confirmation:"HAPUS", password?}`), `resetFinance(): ApiResult<String>` (POST `api/finance/reset` `{confirmation:"RESET_KEUANGAN"}`). `SecurityViewModel(accounts, session)`.

- [ ] **Step 1: Failing tests**: `email_change_two_steps` (request → pending email shown with "Masukkan kode yang dikirim ke …"; confirm with `"123456"` → session user email becomes the new email, message from server shown); `code_must_be_six_digits` (no request for `"12a"`); `passwords_must_match` (no request; error "Kata sandi baru dan ulangannya belum sama." — copy from `AccountSecuritySettings.tsx`); `password_change_shows_server_message`; `google_only_account_hides_password_form` (`hasPassword=false`).
- [ ] **Step 2:** `./run-tests.sh` → FAIL.
- [ ] **Step 3:** Implement from `src/components/AccountSecuritySettings.tsx` (labels, hints, messages verbatim) inside the "Akun & keamanan" card with "Masuk sebagai" + email.
- [ ] **Step 4:** `./run-tests.sh` → all pass.
- [ ] **Step 5:** Commit `feat: change email and password in the app`.

### Task 7: App — zona berbahaya, masukan, kebijakan

**Files:**
- Create: `ui/profile/DangerZone.kt`, `ui/profile/FeedbackSection.kt`, `ui/legal/LegalScreen.kt`, `ui/legal/LegalTexts.kt`, test `ui/profile/DangerZoneTest.kt`, `ui/profile/FeedbackTest.kt`
- Modify: `ui/profile/SecurityViewModel.kt`, `data/api/TaqueApi.kt`, `offline/OfflineQueue.kt` (`clearOwner(ownerId)`), `ui/profile/ProfileScreen.kt`

**Interfaces:**
- Consumes: Task 6 `AccountRepository`.
- Produces: `TaqueApi.sendFeedback(@Body FeedbackRequest(category: "MASUKAN"|"SARAN", message, website = ""))`; `OfflineQueue.clearOwner(ownerId: String)`; `LegalTexts.privacy`, `LegalTexts.terms` as `LegalDoc(title, description, sections: List<LegalSection(title, paragraphs)>)` copied from `src/app/kebijakan-privasi/page.tsx` and `src/app/ketentuan-penggunaan/page.tsx`.

- [ ] **Step 1: Failing tests** `DangerZoneTest`: `reset_needs_exact_phrase` (button disabled until "RESET KEUANGAN"; then POST body `{"confirmation":"RESET_KEUANGAN"}` and `onFinanceReset` callback fires so Dompet/Target refresh); `delete_requires_email_and_hapus`; `delete_account_signs_out_and_clears_queue` (after 200: session cleared, `clearOwner(userId)` called). `FeedbackTest`: `message_needs_three_chars`; `sends_category_and_message` and shows "Terima kasih! Masukanmu sudah diterima dan hanya bisa dilihat pengelola TaQue." (FeedbackForm.tsx success copy).
- [ ] **Step 2:** `./run-tests.sh` → FAIL.
- [ ] **Step 3:** Implement from `FinanceResetSettings.tsx`, `AccountDeletionSettings.tsx`, `FeedbackForm.tsx` (copy verbatim). Below the security card: "Zona berbahaya" (reset, hapus akun), a "Kirim masukan" card, links "Kebijakan Privasi" and "Ketentuan Penggunaan" opening `LegalScreen`, then "Keluar" (stage 1 sign-out).
- [ ] **Step 4:** `./run-tests.sh` → all pass.
- [ ] **Step 5:** Commit `feat: danger zone, feedback and legal pages`.

### Task 8: App — update notice

**Files:**
- Create: `data/update/UpdateRepository.kt`, `ui/main/UpdateBanner.kt`, test `data/update/UpdateRepositoryTest.kt`
- Modify: `data/api/TaqueApi.kt`, `ui/main/MainScaffold.kt`, `data/settings/ThemeStore.kt` (also stores dismissed version code; rename file to `AppSettings.kt` if it grows)

**Interfaces:**
- Consumes: Task 1 route.
- Produces: `TaqueApi.appVersion(): AppVersion(versionCode: Int, versionName: String, downloadUrl: String)`; `UpdateRepository(client, currentCode: Int).check(): AppVersion?` (null when no newer version, on error, or URL not https).

- [ ] **Step 1: Failing tests**: `newer_version_is_offered` (server 2, app 1 → AppVersion); `same_version_is_not`; `network_error_is_silent` (→ null); `http_url_is_ignored`.
- [ ] **Step 2:** `./run-tests.sh` → FAIL.
- [ ] **Step 3:** Implement. Banner at the top of the signed-in screens: "Versi baru TaQue tersedia (<versionName>)." with "Unduh" (opens the URL in the browser) and "Nanti" (hides it for that version code).
- [ ] **Step 4:** `./run-tests.sh` → all pass.
- [ ] **Step 5:** Commit `feat: tell users when a new APK is ready`.

### Task 9: Release 1.1.0

**Files:**
- Modify: `app/build.gradle.kts` (`versionCode = 2`, `versionName = "1.1.0"`), `README.md` (version route env vars)

- [ ] **Step 1:** `./gradlew -q testDebugUnitTest assembleRelease` → exit 0.
- [ ] **Step 2:** `apksigner verify --print-certs` → same SHA-1 as 1.0.0 (`AE:4E:8B:01:…:CF:DA`).
- [ ] **Step 3:** Minified debug check on the emulator against the local server (as in stage 1 Task 13): Dompet, period switch, search, edit, PDF, Profil save, photo upload, theme switch, Target.
- [ ] **Step 4:** Copy to `D:\Project_Android\TaQue-APK\taque-1.1.0.apk`.
- [ ] **Step 5:** Commit `chore: release 1.1.0`.
