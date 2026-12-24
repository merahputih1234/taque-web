# Android parity stage 2b Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The app gets the web's Budget, Kredit, asset (add, Isi, Tarik) and full Tabungan features, with the same copy and look, all native.

**Architecture:** One repository per web API family (budget + recurring, credits, assets), one ViewModel per screen with pure state helpers that unit tests pin, Compose screens built from the web primitives in `ui/components/Web.kt`. Menu becomes Dompet, Target, Budget, Kredit, Profil (Chat joins in 2c, Admin in 2d).

**Tech Stack:** Kotlin, Jetpack Compose (Material 3), Retrofit + kotlinx.serialization, JUnit + MockWebServer (`TestServer`).

**Spec:** `docs/superpowers/specs/2026-12-24-android-app-parity-design.md` (stage 2b).

App repo: `D:\Project_Android\TaQue-Android`, branch `stage-2b` off `stage-2a`. Paths below are relative to `app/src/main/java/id/my/taque/` (main) and `app/src/test/java/id/my/taque/` (test).

## Global Constraints

- All copy is word for word from the web file named in each task (`TaQue-Web/src/app/budget/page.tsx`, `src/app/kredit/page.tsx`, `src/components/Dashboard.tsx`, `src/app/tabungan/page.tsx`, `src/lib/financial-providers.ts`).
- No WebView. Same colours and primitives as the web (`ui.tsx` → `Web.kt`).
- TaqueJson does not encode defaults: every request body passes every field explicitly.
- No web code changes in 2b (all routes already accept the app's Bearer token through `getCurrentUser`).
- Release 1.2.0, versionCode 3, signed with the same key (SHA-1 ae4e8b01…cfda).
- Test command: `./run-tests.sh` (prints TOTAL); compile errors show as `e:` lines.

## Review Focus

- Server error text: when an API returns `{error}`, the screen shows that text, else the web's fallback sentence.
- Amount limits: a payment above the remaining debt, a transfer above the source balance, and an asset withdraw above its balance are refused before sending (web sets `max`).
- WhatsApp numbers: `0812…` becomes `62812…`, `+62 812-…` becomes `62812…`; no number means no reminder button.
- A budget saved with 0 or empty category limits sends only the categories with a limit > 0.
- Stale numbers after a change: every successful save reloads its screen and the Dompet totals.

---

### Task 1: Web primitives the 2b screens need

**Files:**
- Modify: `ui/components/Web.kt`
- Create: `ui/components/WebInputs.kt`
- Test: `ui/components/WebPrimitivesTest.kt`

**Interfaces:**
- Produces: `enum class BadgeTone { Default, Success, Warning, Danger, Muted }`, `@Composable WebBadge(text, tone)`; `enum class ProgressTone { Brand, Income, Warning, Light }`, `@Composable WebProgress(value: Double, tone)`, `fun progressFraction(value: Double): Float` (clamps 0..100, NaN → 0, returns 0f..1f); `enum class StatTone { Default, Income, Expense, Accent }`, `@Composable StatTile(label, value, hint?, icon?, tone)`; `Segmented` gains `counts: List<Int>? = null`; `@Composable WebModal(title, description?, onDismiss, footer: @Composable RowScope.() -> Unit, content)` (bottom sheet with the web modal's header, divider, close X, footer row); `@Composable WebTextInput(value, onChange, placeholder?, keyboard, modifier)`, `@Composable WebAmountInput(plain, onChange, placeholder = "0", large = false)` (AmountFieldState rules, no label, web field look); `@Composable WebSelect(options: List<Pair<T,String>>, value, onChange)` (field-look dropdown); `@Composable WebInfo(message)` (Alert tone info); Lucide additions: Target, History, ArrowDownToLine, ArrowUpFromLine, Repeat, Users, HandCoins, MessageCircleMore→`MessageCircle` exists, Calculator, Lightbulb, CircleCheck, Clock.

- [ ] **Step 1:** Test `progressFraction`: `progressFraction(50.0) == 0.5f`, `progressFraction(140.0) == 1f`, `progressFraction(-3.0) == 0f`, `progressFraction(Double.NaN) == 0f`.
- [ ] **Step 2:** Run, expect FAIL (unresolved reference).
- [ ] **Step 3:** Implement the primitives above with the Tailwind colours from `ui.tsx` (Badge tones lines 394–402, Progress 226–247, StatTile 189–224, Modal 457–505, Alert info 354).
- [ ] **Step 4:** Run, expect PASS; suite green.
- [ ] **Step 5:** Commit `feat: web primitives for budget, credit and asset screens`.

### Task 2: Budget and recurring data

**Files:**
- Modify: `data/models/Finance.kt`, `data/api/TaqueApi.kt`
- Create: `data/finance/BudgetRepository.kt`
- Test: `data/finance/BudgetRepositoryTest.kt`

**Interfaces:**
- Produces: `Budget` gains `categories: List<CategoryBudget> = emptyList()`; `@Serializable CategoryBudget(id: String = "", category: String, monthlyLimit: Double = 0.0, spent: Double = 0.0, remaining: Double = 0.0, suggestedMonthlyLimit: Double = 0.0)`; `@Serializable BudgetUpdate(dailyLimit: Double, categories: List<CategoryLimit>)`, `CategoryLimit(category: String, monthlyLimit: Double)`; `RecurringOverview(routines: List<Routine>, suggestions: List<RoutineSuggestion>)`, `Routine(id, title, category, amount, dayOfMonth: Int, active: Boolean)`, `RoutineSuggestion(title, category, amount, dayOfMonth: Int, occurrences: Int)`, `RoutineToggle(id, active)`.
- API: `@PUT("api/budget") saveBudget(BudgetUpdate): OkResponse`, `@GET("api/recurring-expenses") recurring(): RecurringOverview`, `@POST("api/recurring-expenses") createRoutine(RoutineSuggestion): ResponseBody`, `@PATCH("api/recurring-expenses") toggleRoutine(RoutineToggle): OkResponse`.
- `class BudgetRepository(client: ApiClient)`: `load(): ApiResult<Budget>`, `save(daily: Long, limits: Map<String, Long>): ApiResult<Unit>` (drops limits ≤ 0), `recurring(): ApiResult<RecurringOverview>`, `makeRoutine(s: RoutineSuggestion): ApiResult<Unit>`, `setActive(id, active): ApiResult<Unit>`.

- [ ] **Step 1:** Tests: `load parses categories` (body with one category → fields equal); `save sends only positive limits` (map Makanan 500000, Hiburan 0 → body JSON `{"dailyLimit":100000.0,"categories":[{"category":"Makanan","monthlyLimit":500000.0}]}` and method PUT); `makeRoutine posts the suggestion`; `setActive patches id and flag`.
- [ ] **Step 2:** Run, expect FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run, PASS.
- [ ] **Step 5:** Commit `feat: budget and recurring expense data`.

### Task 3: Budget screen

**Files:**
- Create: `ui/budget/BudgetViewModel.kt`, `ui/budget/BudgetScreen.kt`, `ui/budget/BudgetSheet.kt`
- Test: `ui/budget/BudgetViewModelTest.kt`

**Interfaces:**
- Consumes: Task 1 primitives, Task 2 repository.
- Produces: `BudgetState(loading, budget: Budget?, recurring: RecurringOverview?, error, edit: BudgetDraft?, savingRoutine: String?, routineError)`, with `categoryUsage: Int` (average of min(100, spent/limit·100) over categories with a limit, rounded; 0 when none), `limitedCount`, `monthlyLimit`, `monthlySpent`, `dailyPercent`; `BudgetDraft(dailyPlain, limits: Map<String,String>, showAll: Boolean, saving, error)`; `fun budgetCategories(server: List<CategoryBudget>): List<String>` (the web's 8 names then server-only names, no duplicates); `class BudgetViewModel(repo: BudgetRepository, onSaved: () -> Unit = {})` with `refresh()`, `startEdit()`, `onDaily`, `onLimit(category, plain)`, `useSuggestion(category)`, `toggleShowAll()`, `cancelEdit()`, `save()`, `makeRoutine(s)`, `toggleRoutine(r)`.

- [ ] **Step 1:** Tests: `usage averages capped percentages` (Makanan 150/100, Hiburan 50/100 → 75); `categories keep web order then extras` (server "Kopi" → last); `save sends draft and reloads` (TestServer: PUT then GET); `save failure shows web fallback` (500 without error → "Perubahan anggaran belum tersimpan. Coba lagi."); `routine failure shows message` ("Tagihan rutin belum tersimpan."); `toggle failure shows message` ("Status tagihan rutin belum berubah.").
- [ ] **Step 2:** Run, FAIL.
- [ ] **Step 3:** Implement the VM, then the screen from `budget/page.tsx` section by section (header, hero, Bulan ini, Limit per kategori, Langganan & tagihan rutin, 50/30/20 tip) and the sheet (Atur batas anggaran). Load error text "Anggaran belum bisa dimuat. Coba lagi sebentar.".
- [ ] **Step 4:** Run, PASS.
- [ ] **Step 5:** Commit `feat: budget screen like the web`.

### Task 4: Credit data and Kredit screen

**Files:**
- Create: `data/models/Credit.kt`, `data/credit/CreditRepository.kt`, `ui/kredit/KreditViewModel.kt`, `ui/kredit/KreditScreen.kt`, `ui/kredit/CreditFormSheet.kt`
- Modify: `data/api/TaqueApi.kt`
- Test: `data/credit/CreditRepositoryTest.kt`, `ui/kredit/KreditViewModelTest.kt`

**Interfaces:**
- Produces: `Credit(id, type, title, personName, personWa: String? , totalAmount, paidAmount, dueDate: String?, status, isSplitBill, payments: List<CreditPayment>)` with `remaining`; `CreditPayment(id, amount, paidAt, notes: String?)`; `NewCredit(type, title, personName, personWa, totalAmount, dueDate, isSplitBill, participants: List<String>, notes)`; `NewPayment(amount, notes)`. API `GET api/credits`, `POST api/credits` (ResponseBody), `POST api/credits/{id}/payments` (ResponseBody). `CreditRepository(client)`: `list()`, `create(NewCredit)`, `pay(id, amount, notes)`.
- `fun waLink(phone: String?, name: String, title: String, remaining: Double): String?` → `https://wa.me/62…?text=` URL-encoded "Hai {name}, mengingatkan tagihan {title} sebesar {formatRupiah}. Terima kasih!"; null when no digits.
- `KreditState(loading, credits, tab: CreditTab { Receivable, Debt, Split }, error, form: CreditDraft?, paying: PaymentDraft?, openHistory: Set<String>)` with `net`, `receivable`, `debt` (sums of remaining on non-PAID), `visible` (per tab: Split = isSplitBill; Receivable = RECEIVABLE && !split; Debt = DEBT), `counts`.
- `CreditDraft(split, type = "RECEIVABLE", title, people, wa, amountPlain, dueDate: LocalDate?, notes, saving, error)`; `PaymentDraft(creditId, amountPlain, notes, saving, error)` with max = remaining.

- [ ] **Step 1:** Tests: `waLink normalises 0 and +62` (`"0812-3456"` → starts `https://wa.me/628123456?text=Hai%20`), `waLink null without digits`; `totals ignore paid credits`; `split tab shows split bills only`; `create split sends participants` (body has `"isSplitBill":true,"participants":["Andi","Budi"]`); `payment above remaining is refused` (no request, canPay false); `payment failure shows web text` ("Cicilan belum tersimpan. Coba lagi.").
- [ ] **Step 2:** Run, FAIL.
- [ ] **Step 3:** Implement repo, VM, screen and sheet from `kredit/page.tsx`.
- [ ] **Step 4:** Run, PASS.
- [ ] **Step 5:** Commit `feat: kredit screen like the web`.

### Task 5: Assets in Dompet (add, Isi, Tarik)

**Files:**
- Create: `data/assets/FinancialProviders.kt` (44 providers copied from `financial-providers.ts`), `data/assets/AssetRepository.kt`, `ui/dompet/AssetsViewModel.kt`, `ui/dompet/AssetSheets.kt`
- Modify: `data/api/TaqueApi.kt`, `ui/dompet/DompetScreen.kt` (AssetsCard rows, buttons, CreditRow click), `ui/main/MainScaffold.kt`
- Test: `data/assets/AssetRepositoryTest.kt`, `ui/dompet/AssetsViewModelTest.kt`

**Interfaces:**
- Produces: `FinancialProvider(code, kind: "BANK"|"EWALLET", name, initials, background: Long, color: Long)`, `FINANCIAL_PROVIDERS`, `fun providerFor(code: String?): FinancialProvider?`, `fun assetCategoryDescription(category, providerCode): String` ("{label} · {provider name}" or label); `NewAsset(name, category, providerCode: String?, initialBalance: Double?)`; `AssetTransfer(type, amount, notes)`; API `POST api/assets`, `POST api/assets/{id}/transfer`; `AssetRepository(client)`: `create(NewAsset)`, `transfer(id, type, amount, notes)`.
- `AssetsViewModel(repo, onChanged: () -> Unit)`: `create: AssetDraft?` (category, providerCode, search, name, balancePlain, saving, error), `transfer: AssetTransferDraft?` (asset, type, amountPlain, notes, saving, error); `startCreate()`, `onCategory`, `onProvider`, `onSearch`, `onName`, `onBalance`, `submitCreate()`, `startTransfer(asset, type, walletBalance)`, `useAll()`, `onAmount`, `onNotes`, `submitTransfer()`; `fun providersFor(category, search): List<FinancialProvider>`.

- [ ] **Step 1:** Tests: `providers has 44 entries with BANK_OTHER and WALLET_OTHER`; `providersFor filters by kind and name`; `account needs provider and balance` (error "Pilih penyedia dan masukkan saldo awal.", no request); `other provider sends typed name`; `gold sends name and category only` (body `{"name":"Emas","category":"GOLD"}`… with explicit nulls dropped); `deposit above wallet is refused`; `transfer posts DEPOSIT and calls onChanged`; `transfer failure shows server error else "Transfer belum berhasil."`.
- [ ] **Step 2:** Run, FAIL.
- [ ] **Step 3:** Implement; AssetsCard rows get ProviderMark, description, Isi/Tarik, "Tambah aset"; CreditRow opens Kredit.
- [ ] **Step 4:** Run, PASS.
- [ ] **Step 5:** Commit `feat: add assets and move money like the web`.

### Task 6: Tabungan parity

**Files:**
- Modify: `data/models/Savings.kt`, `ui/savings/SavingsViewModel.kt`, `ui/savings/SavingsScreen.kt`, `ui/savings/GoalFormSheet.kt`, `ui/savings/TransferSheet.kt`, `data/savings/SavingsRepository.kt`
- Test: `ui/savings/SavingsViewModelTest.kt`

**Interfaces:**
- Produces: `SavingsOverview.today: String = ""`; `SavingsGoal` gains `autoAllocateEnabled`, `autoAllocateAmount`, `logs: List<GoalLog>`; `GoalLog(id, type, amount, createdAt, notes: String?)`; `NewGoal` gains `autoAllocateDay: Int?`, `autoAllocateAmount: Double`; `GoalTransfer` gains `notes: String` ("Dari aplikasi TaQue"); `fun recommendedPerDay(goal, today: String): Long` (ceil(remaining / max(1, calendar days today→targetDate in Jakarta))); `SavingsState.view: SavingsView { Goals, Logs }`, `allLogs` (all goals' logs, newest first, with goal name); `GoalDraft` gains `autoAllocate: Boolean`, `autoAmountPlain`, default category "Dana Darurat"; `applyTemplate(name, category)`; `useAllTransfer()`.

- [ ] **Step 1:** Tests: `recommended per day rounds up` (remaining 1_000_000, 3 days → 333_334); `logs merge newest first`; `goal body carries auto allocation` (`"autoAllocateEnabled":true,"autoAllocateAmount":50000.0`); `auto allocation needs amount` (canSave false when enabled and amount empty); `transfer sends the web note`; `template sets name and category` (Gadget → Elektronik).
- [ ] **Step 2:** Run, FAIL.
- [ ] **Step 3:** Implement; screen gets Segmented Target/Mutasi with counts, goal cards per web, sheets as WebModal.
- [ ] **Step 4:** Run, PASS.
- [ ] **Step 5:** Commit `feat: tabungan matches the web`.

### Task 7: Menu, wiring and release 1.2.0

**Files:**
- Modify: `ui/main/MainScaffold.kt`, `app/build.gradle.kts`, `README.md`

**Interfaces:**
- Consumes: every screen above.
- Produces: `Tab` = Dompet (House), Target (PiggyBank), Budget (SlidersHorizontal), Kredit (CreditCard), Profil (UserRound); selecting a tab refreshes it; budget/kredit/asset saves refresh Dompet.

- [ ] **Step 1:** Wire tabs, overlays and refreshes.
- [ ] **Step 2:** `./run-tests.sh` → TOTAL all passing, no `e:` lines.
- [ ] **Step 3:** Emulator against local server: set a budget and category limit, make a routine from a suggestion if any, add a credit and a payment, open the WhatsApp link, add a bank asset and Isi/Tarik, create a goal with auto allocation, Setor, see Mutasi. Expected: each matches the web page and the web shows the same data.
- [ ] **Step 4:** versionCode 3, versionName "1.2.0"; `assembleRelease`; signer SHA-1 matches; copy APK to `D:\Project_Android\TaQue-APK\taque-1.2.0.apk`.
- [ ] **Step 5:** Commit `chore: release 1.2.0`.
