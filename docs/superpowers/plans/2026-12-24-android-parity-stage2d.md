# Android Parity Stage 2d Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The admin account gets the web's admin panel (`/admin`, `/admin/whatsapp`) as native screens in the app, and every user sees the admin's site announcement and Dompet greeting, as on the web.

**Architecture:** Web change 1: `getAdminAccount` accepts the app's Bearer token for the admin email only (decision in a pure, tested function). App: `AdminRepository` over the existing `/api/admin/*` routes, two ViewModels (`AdminViewModel` for the five panel tabs, `WhatsAppSettingsViewModel`), screens built from the existing Web* components, an "Admin" menu item shown only when `/api/onboarding` says `isAdmin`. A `SiteContentRepository` reads `/api/site-content` for the announcement card and the Dompet title.

**Tech Stack:** Next.js 16 + node:test (web); Kotlin, Compose, Retrofit/kotlinx.serialization, JUnit + TestServer (app).

**Spec:** docs/superpowers/specs/2026-12-24-android-app-parity-design.md

## Global Constraints

- All native, no WebView. Copy text, limits and order exactly from `src/components/AdminPanel.tsx`, `AnnouncementTemplatePicker.tsx`, `WhatsAppSettingsPage.tsx`, `SiteAnnouncement.tsx`.
- Admin features reachable by no one except the admin account (server enforces; the menu item is only a convenience).
- Web change needs tests: admin token allowed, normal user token refused, frozen admin refused, cookie path unchanged. The web commit and deploy wait for the owner's approval.
- Limits: users page 20, feedback page 20, recipients max 100, WA message 1000, template title 60, site content title 100 / subtitle 200 / announcement title 80 / body 2000.
- Confirmations the web asks with `window.confirm` become dialogs with the same text.

## Review Focus

1. A Bearer token that is present but invalid must not fall back to the admin's browser cookie (Task 1 test `bearer refused never falls back to cookie`).
2. Selecting the 101st recipient is refused with "Maksimal 100 penerima untuk satu kali pengiriman." (Task 3 test).
3. After a send with failures, only the failed recipients stay selected (Task 3 test).
4. A non-admin token reaching an admin route gets 403 and the screen shows "Akses khusus admin." rather than crashing (Task 3 test on load failure).
5. Bot status polling stops when the WhatsApp settings screen leaves (Task 4 test with virtual time).

---

### Task 1: Web — admin routes accept the admin's app token

**Files:**
- Create: `src/lib/admin-access.ts` (pure, no `server-only`)
- Modify: `src/lib/admin.ts`
- Test: `tests/admin-access.test.ts`

**Interfaces:**
- Produces: `chooseAdmin<U extends { email: string | null; isFrozen: boolean }>(input: { hasBearer: boolean; bearerUser: U | null; cookieUser: U | null }, adminEmail: string | undefined): U | null`

- [ ] Write tests: `admin token allowed`, `normal user token refused`, `frozen admin token refused`, `bearer refused never falls back to cookie`, `cookie admin allowed without bearer`, `cookie non-admin refused`. Run `npm test` → fail (module missing).
- [ ] Implement `chooseAdmin`; `getAdminAccount` reads `readBearer(headers().get("authorization"))`; with a bearer it uses `findUserByMobileToken`, else the session path exactly as today.
- [ ] `npm test` and `npx tsc --noEmit` pass. Do not commit (owner approval).

### Task 2: App — site announcement and Dompet greeting

**Files:**
- Create: `data/site/SiteContentRepository.kt`, `ui/components/SiteAnnouncement.kt`
- Modify: `TaqueApi.kt` (`@GET("api/site-content")`), `MainScaffold.kt`, `DompetScreen.kt`, `DompetViewModel` (title/subtitle from content)
- Test: `SiteContentRepositoryTest`

**Interfaces:**
- Produces: `SiteContent(dashboardTitle, dashboardSubtitle, announcementTitle, announcementBody, announcementEnabled)`; `SiteContentRepository.load(): ApiResult<SiteContent>`; `SiteContent.showAnnouncement: Boolean` (enabled and body not blank).

- [ ] Tests: parses `{content:{...}}`; `showAnnouncement` false when disabled or body blank.
- [ ] Card like SiteAnnouncement.tsx (amber bar, title bold 14sp, body 14sp/24) at the top of every tab's content; load error shows "Pengumuman belum bisa dimuat. Coba muat ulang halaman." in red.
- [ ] Dompet uses `dashboardTitle/dashboardSubtitle` where the web does (the non-tip greeting); defaults stay while loading.

### Task 3: App — admin data and AdminViewModel

**Files:**
- Create: `data/models/Admin.kt`, `data/admin/AdminRepository.kt`, `ui/admin/AdminViewModel.kt`
- Modify: `TaqueApi.kt`, `Auth.kt` (`OnboardingStatus.isAdmin = false`)
- Test: `AdminViewModelTest`

**Interfaces:**
- Produces models `AdminOverview`, `AdminUser`, `AdminUsersPage(users,total)`, `SiteFeedback`, `AnnouncementTemplate(id,title,message,builtIn)`, `DeliveryResult(userId,name,status,reason?)`, `AnnouncementResult(sentCount,failedCount,results)`; `AdminTab { Overview, Users, WhatsApp, Content, Feedback }` labels Ringkasan/Akun/Pengumuman WA/Konten situs/Masukan.
- AdminViewModel: `setTab`, `search(query)`, `nextPage/prevPage`, `toggleEdit(id)`, `saveUser(edit)`, `toggleRecipient(id, selected)`, `selectAllRecipients()`, `clearRecipients()`, `onMessage`, `send(confirmed)`, templates `applyTemplate(id, confirmed)`, `startSaveTemplate/saveTemplate/updateTemplate/deleteTemplate`, `onContent`, `saveContent`, feedback `reloadFeedback/nextFeedback/prevFeedback`.

- [ ] Tests: loads overview+content+users+feedback; recipient cap message; select-all over 100 → web's error text; send keeps failed selected and shows "Pengiriman selesai: X terkirim, Y gagal. Penerima yang gagal tetap dipilih agar bisa dicoba lagi."; bracket text asks a second confirmation; saveUser notice "Perubahan akun … sudah disimpan."; 403 shows server error text; content save notice "Pengumuman situs sudah disimpan."; template save/update/delete notices.

### Task 4: App — WhatsAppSettingsViewModel

**Files:** Create `ui/admin/WhatsAppSettingsViewModel.kt`; Test `WhatsAppSettingsViewModelTest`.

- [ ] Tests: load settings+accounts; save success notice "Semua pengaturan WhatsApp berhasil disimpan dan disinkronkan."; botSync false → warning text; status polled every 15 s and stops on `stop()`; bad status body → "error".

### Task 5: App — admin screens and menu

**Files:** Create `ui/admin/AdminScreen.kt`, `ui/admin/WhatsAppSettingsScreen.kt`; Modify `MainScaffold.kt` (Tab.Admin with ShieldCheck icon, visible only when `isAdmin`), `Web.kt` (icons as needed).

- [ ] Layout per AdminPanel.tsx/WhatsAppSettingsPage.tsx; Segmented tab bar with counts; StatTiles 2-column; user rows with checkbox/initials/badges/edit form; template picker; recipients card; content form with Switch; feedback list with pager; WhatsApp page with status card, three cards, sticky save bar.
- [ ] Emulator check with the local admin account; run tests; commit "feat: native admin panel like the web".

### Task 6: Release 1.4.0

- [ ] versionCode 5 / "1.4.0", README (Admin menu), assembleRelease, apksigner SHA-1 ae4e8b01…cfda, copy `taque-1.4.0.apk`, commit "chore: release 1.4.0".
