# Android parity stage 2c — Chat Dyna with the 3D robot

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The app gets the web's `/chat` page natively, Dyna rendered from the same `.glb` with the web's animation, Chat as the big centre menu button and the start tab, plus the robot in Dompet's "Catatan Dyna" card and the floating companion on Target, Budget and Kredit.

**Architecture:** `ChatViewModel` mirrors `src/app/chat/page.tsx` state (messages, speech, quota, draft, budget warning, reset). The robot is a Filament (gltfio) scene in a transparent `TextureView` inside `AndroidView`; all motion maths lives in a pure-Kotlin `DynaMotion` class that is unit tested, the renderer only applies its numbers.

**Tech Stack:** Kotlin, Compose, Filament `filament-android` / `gltfio-android` / `filament-utils-android` 1.82.0, Retrofit, existing `TestServer` tests.

**Spec:** `docs/superpowers/specs/2026-12-24-android-app-parity-design.md` (stage 2c).

## Global Constraints

- Native only, no WebView. Copy word for word from the web.
- Same model file: `public/models/dyna-robot-v2.glb`. The app copy may only add node/material names and the material upgrades the web applies at runtime (clearcoat, sheen, roughness clamp); geometry untouched.
- `api/ai/dyna-parse` (GET quota, POST message), `api/transactions`, `api/finance/reset` already accept Bearer via `getCurrentUser`: no web change.
- Menu: Dompet, Target, Budget, Chat (big centre button), Kredit, Profil. App opens on Chat.
- versionCode 4 / versionName "1.3.0" at the end.

## Review Focus

1. Quota 0 or quota load failure: input, example chips and send locked, the web's texts shown.
2. 409 budget warning on confirm: warning box with "Tetap catat" resends with overrideBudget.
3. Reset flow: input locked while the reset box is open; button only enabled on exact "RESET KEUANGAN".
4. Robot fails to load (no GLES3 / bad file): a Bot icon fallback, the chat still works.
5. Robot off screen or app in background: rendering stops (web pauses when hidden).

---

### Task 1: Chat data and ViewModel

**Files:** Create `data/models/Dyna.kt`, `data/dyna/DynaRepository.kt`, `ui/chat/ChatViewModel.kt`; modify `data/api/TaqueApi.kt`; test `ui/chat/ChatViewModelTest.kt`.

**Interfaces — produces:**
- `DynaQuota(limit:Int, used:Int, remaining:Int)`; `DynaReply(kind:String?, answer:String?, type, amount, date, category, description, confidence, limit?, used?, remaining?, error?)`.
- `FinanceResetResult(deleted: ResetCounts(transactions, credits, savingsGoals, budgetLimits, notifications))`.
- `speechPreview(message:String):String` — whitespace collapsed, >36 code points → first 35 trimmed + "…".
- `ChatDraft(type, amountPlain, date:LocalDate, time:String "HH:mm", category, description)`.
- `ChatState(messages, speech, quota, quotaLoading, quotaError, busy, error, draft, budgetWarning, resetRequested, resetConfirmation, saved, text)` with `inputLocked`, `canSend`, `canConfirm`, `canReset`.
- `ChatViewModel(dyna: DynaRepository, finance: FinanceRepository, onSaved: () -> Unit)`: `send(text)`, `onText`, `example(text)`, `confirm(override=false)`, draft setters, `onResetText`, `cancelReset`, `reset()`, `receiptSaved()`.

- [ ] Tests first (RED): speech preview cut; quota load; quota error texts ("Kuota chat belum bisa dicek. Muat ulang halaman untuk mencoba lagi." / speech "Kuota belum bisa dicek. Coba muat ulang, ya."); quota 0 send shows "Jatah 35 chat hari ini sudah habis. Coba lagi besok, ya." without a request; transaction reply makes a draft and the web message; question reply appends answer; reset_confirmation locks input; 422 error text appended as assistant message; confirm body `{"type","category","amount","date"(ISO from date+time WIB),"description","source":"DYNA_AI","clientRequestId","overrideBudget":false}` and "Sudah dicatat: pengeluaran Rp 15.000."; 409 sets budgetWarning; reset sends RESET_KEUANGAN and the web's counts message.
- [ ] Implement, `./run-tests.sh` GREEN, commit `feat: chat dyna data and state like the web`.

### Task 2: Robot motion maths

**Files:** Create `ui/dyna/DynaMotion.kt`; test `ui/dyna/DynaMotionTest.kt`.

**Produces:** `DynaMotion(reduceMotion:Boolean, random: () -> Double)` with `step(dt)`, `drag(dx)`, `release(velocity)`, `react()`, and read-only pose: `botYaw, botScale, botY, bodyY, headYaw, headPitch, headRoll, armRight(x,z), elbowRightZ, armLeftZ, jetOpacity, jetScaleX/Y, mood, blink`. Numbers copied from `DynaRobot3D.tsx` render loop (entrance 0.9 s overshoot, bob, wave every 6 s for 2.6 s, blink 2.4–4.9 s, homing after 2.2 s idle, spin 2π at 9 rad/s, hop decay 1.6, moods happy→star→wink→happy for 1.8 s).

- [ ] Tests first: entrance ends at scale 1 / y 0 after 0.9 s; react cycles moods and returns to idle after 1.8 s; spin adds exactly 2π; yaw homes to nearest full turn after idle; blink closes then reopens; reduceMotion gives the static arm pose (1.9 / 0.5 / -0.28).
- [ ] Implement, GREEN, commit `feat: dyna motion like the web`.

### Task 3: Filament robot view

**Files:** Add Filament deps to `gradle/libs.versions.toml` + `app/build.gradle.kts`; create `tools/prepare-dyna-model.py`, `app/src/main/assets/models/dyna-robot-v2.glb`, `ui/dyna/DynaRobotView.kt`, `ui/dyna/DynaFace.kt`.

- `prepare-dyna-model.py <web glb> <out glb>`: names nodes (Dyna/bot/body/head/armLeft/armRight/elbowLeft/elbowRight/orbit/ringA/ringB) from the structure the web uses, names material 3 `visor`, adds `KHR_materials_clearcoat`/`KHR_materials_sheen` and roughness clamp to plain opaque non-emissive materials exactly as `upgradeMaterials`.
- `DynaFace.draw(canvas, mood, blink, lookX, lookY)` ports `drawFace` to `android.graphics.Canvas` on a 512×256 bitmap, uploaded every 2nd frame to the visor's `emissiveMap`.
- `@Composable DynaRobot(modifier, compact=true, reactSignal:Int=0, onTap:(()->Unit)?=null)`: one shared Engine, transparent TextureView, studio lighting (hemisphere-like SH from the web's panel colours, key white, rim teal, warm point), camera framing from the web's `frame` values, Choreographer loop paused when not resumed/visible, drag rotates, tap reacts, fallback Bot icon on failure.
- [ ] `./run-tests.sh` still GREEN (no `e:`), emulator: robot visible, blinks, waves, drag/tap work. Commit `feat: native 3d dyna robot`.

### Task 4: Chat screen, menu, robot placements, release 1.3.0

**Files:** Create `ui/chat/ChatScreen.kt`, `ui/dyna/DynaCompanion.kt`; modify `ui/main/MainScaffold.kt` (Tab.Chat centre button, start tab Chat), `ui/dompet/DompetScreen.kt` (robot in DynaNote), `README.md`, `app/build.gradle.kts`.

- Chat screen = web layout: eyebrow "Chat Dyna", title "Teman keuanganmu", quota badge, hero with "Tanya atau catat uang" + speech + compact robot, example chips + "Scan struk" (opens existing ScanScreen; after save append the web's struk message), conversation card with bubbles / busy row / error / draft card / reset box / saved line, input bar with send icon, footnote "Jatah chat direset setiap 00.00 WIB.".
- Companion on Target/Budget/Kredit: draggable robot bottom-right above the menu, tap toggles the bubble ("Dyna siap bantu", "Catat uang, yuk!", "Chat Dyna →", "Seret robot untuk memindahkan"), position saved on the phone.
- [ ] Tests GREEN, emulator check against local server, versionCode 4 / "1.3.0", assembleRelease, SHA-1 check, copy `taque-1.3.0.apk`, commit `chore: release 1.3.0`.
