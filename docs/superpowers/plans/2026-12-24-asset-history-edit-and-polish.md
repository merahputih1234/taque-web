# Asset history edit + app polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Editable/deletable asset-linked entries with correct balances (web + app), popup strip fix, adaptive icon, launch animation, APK download on /welcome.

**Architecture:** Link columns on `asset_transfers` (`transactionId`, `groupId`) + backfill; pure effect math in alias-free `src/lib/asset-entry-rules.ts`; DB work in `src/lib/asset-accounting.ts`; routes reuse it. App mirrors the web UI.

**Tech Stack:** Next.js 16.5, Prisma 6.19, zod, node --test; Kotlin/Compose, androidx.core:core-splashscreen.

**Spec:** docs/superpowers/specs/2026-12-24-asset-history-edit-and-polish-design.md

## Global Constraints
- Never `prisma migrate dev`; local DB via `npx prisma db execute`.
- No commit or deploy without the owner's explicit approval; production migration needs "iya".
- Copy in Indonesian, matching existing wording.
- APK version 1.5.1, versionCode 7.

## Review Focus
- Edit that lowers an asset below zero (e.g. reduce an ACCOUNT_INCOME after spending) → refused, nothing changed.
- Legacy unlinked ACCOUNT row (savings ↔ asset) edited or deleted from Dompet → 409, not a silent change.
- Date unchanged in the form → original timestamp kept (transfer and transaction stay equal).
- BETWEEN edit from either leg updates both legs.
- Concurrent change → Serializable P2034 → 409 "Saldo baru saja berubah".

---

### Task 1: Effect math (pure)
**Files:** Create `src/lib/asset-entry-rules.ts`, `tests/asset-entry-rules.test.ts`
**Interfaces — Produces:**
- `type AssetEntryKind = "ACCOUNT_INCOME"|"ACCOUNT_EXPENSE"|"WALLET_TO_ASSET"|"ASSET_TO_WALLET"|"BETWEEN"`
- `type EntryAssets = { assetId: string; toAssetId?: string }`
- `entryEffects(kind, amount, assets): { assets: Record<string, number>; wallet: number }`
- `changeEffects(kind, oldAmount, newAmount, assets)` = new − old; `removeEffects(kind, amount, assets)` = −old
- `entryKind({source?, type?, transferType, grouped}): AssetEntryKind | null`
- [ ] Tests: each kind's effects; edit ACCOUNT_INCOME 100→60 gives asset −40; remove WALLET_TO_ASSET 50 gives asset −50, wallet +50; BETWEEN 30→45 gives from −15, to +15; entryKind mapping incl. null for ungrouped unlinked.
- [ ] Implement, `npm test` green.

### Task 2: Schema, migration, backfill
**Files:** `prisma/schema.prisma`, `prisma/migrations/20261224190000_link_asset_transfers/migration.sql`
- [ ] AssetTransfer: `transactionId String? @unique`, `groupId String?`, relation to Transaction `onDelete: SetNull`, `@@index([groupId])`; Transaction: `assetTransfer AssetTransfer?`.
- [ ] SQL: add columns, unique index, index, FK; backfill unique 1:1 matches (ACCOUNT: amount, date=createdAt, notes=description, type pairing; ASSET: amount, date=createdAt, opposite type pairing, description contains asset name); BETWEEN legs (same user, amount, createdAt, notes, WITHDRAW+DEPOSIT, different assets) get `groupId = 'legacy_' || withdrawId`.
- [ ] Apply locally with `prisma db execute`, `prisma generate`; verify counts by query.

### Task 3: Accounting + routes
**Files:** `src/lib/asset-accounting.ts`, `src/app/api/transactions/[id]/route.ts`, `src/app/api/assets/[id]/history/route.ts`, `src/app/api/assets/transfers/[id]/route.ts`, `src/app/api/dashboard/route.ts`, `src/app/api/transactions/route.ts`
**Produces:** `editAssetEntry(tx, userId, ref, patch)`, `deleteAssetEntry(tx, userId, ref)` where `ref = {transactionId} | {transferId}`, `patch = {amount?, date?, description?, category?}`; `class AssetEntryError extends Error { status: number }`; `listAssetHistory(db, userId, assetId)`.
- [ ] Creation paths set links (recordAccountTransaction, transferAssetWithWallet → transactionId; transferBetweenAssets → shared groupId).
- [ ] transactions/[id]: ACCOUNT/ASSET non-isRead PATCH → editAssetEntry (type change → 400); SAVINGS/CREDIT non-isRead → 409; DELETE ACCOUNT/ASSET → deleteAssetEntry.
- [ ] History GET returns `{id, type, amount, notes, createdAt, kind, editable, category, transactionId}` ≤50.
- [ ] dashboard + transactions list add `assetLinked`.
- [ ] Push hook covers new routes (check `src/lib/push-hook.ts`).
- [ ] Local smoke via script against dev DB: create, edit, delete for each kind; balances checked.

### Task 4: Web UI
**Files:** `src/components/Dashboard.tsx` (+ new `src/components/AssetHistoryModal.tsx`)
- [ ] Riwayat button per asset → history modal → entry modal (Nominal, Tanggal, Kategori for ACCOUNT_*, Catatan; Hapus/Simpan).
- [ ] TransactionModal: canEdit includes ACCOUNT && assetLinked (no Tipe field); Hapus hidden for unlinked ACCOUNT.
- [ ] tsc, build.

### Task 5: Web download button
**Files:** `src/app/welcome/page.tsx`
- [ ] Read `ANDROID_APK_URL`, `ANDROID_VERSION_NAME` server-side; button in hero and bottom CTA; hidden when unset.

### Task 6: App asset history + edit
**Files:** `data/models/Finance.kt`, `data/api/TaqueApi.kt`, `data/assets/AssetRepository.kt`, `ui/dompet/AssetHistory*.kt`, `ui/dompet/DompetViewModel.kt`, `ui/dompet/EditTransactionSheet.kt`, `ui/dompet/DompetScreen.kt`, `ui/main/MainScaffold.kt`, tests.
- [ ] `Transaction.assetLinked`; EditDraft.canEdit includes linked ACCOUNT, hides Tipe; canDelete excludes unlinked ACCOUNT.
- [ ] `AssetHistoryViewModel` (load, open entry, edit fields, save, delete) with unit tests (fake repo).
- [ ] Riwayat button in AssetsCard, sheets.

### Task 7: App polish
- [ ] Popup theme fix; adaptive icon; core-splashscreen + Compose intro (`ui/intro/LaunchIntro.kt`); version 1.5.1 (7).
- [ ] `./run-tests.sh`, assembleDebug, emulator check of popup, icon, intro, history edit.
