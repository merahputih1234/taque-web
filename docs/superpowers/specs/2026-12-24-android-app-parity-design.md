# TaQue Android: same features and look as the web

Builds on `2026-12-24-android-app-design.md` (stage 1, done) and replaces its
stage 2. Stage 3 (phone notifications, balance widget) is unchanged.

## Intent

The owner wants the Android app to have every feature of taque.my.id,
including the admin dashboard, and to look the same. The reason: if the app
looks or works worse than the web, users will complain ("kok lebih bagus di
web"). The two must stay in sync. Everything is a real native screen: no web
pages shown inside the app (owner's decision).

## Goals

- Every web feature is in the app as a native screen, for users and for the admin.
- Same structure as the web on a phone: same menu, same order, same names,
  same icons, same colours, same font, same light/dark/system theme choice,
  same wording.
- Same data everywhere: the server stays the only source of truth.
- When the web changes, the app follows in the next APK, and users with an old
  APK are told a new version is ready.

## Non-goals

- Play Store listing (still later).
- Changing how the web looks or works for web users.
- iOS.

## Anti-goals

- Web pages inside the app (WebView, TWA) — the owner does not want them.
- Data that disagrees with the web (own balance math, own categories).
- Admin features reachable by anyone except the admin account.
- Breaking web sign-in, the WhatsApp bot, or stage 1 app behaviour.

## Approaches

- **All native (chosen by the owner).** Every screen, admin included, rebuilt
  in Compose and copied from the web's layout, look and wording. Feels like a
  real app; daily screens keep working offline. Cost: about 2 to 3 times the
  work of stage 1, and a web redesign has to be done in the app too and shipped
  as a new APK.
- Hybrid (native daily screens, admin and rare settings as web pages inside the
  app): stays in sync by itself, but the owner rejected web inside the app.
- Wrap the whole website: rejected earlier by the owner.

Staying in sync, given all native: data is always in sync (same server). Text
the admin edits in "site content" is read from the server, so it changes
without an APK. Layout and new features need a new APK; the app checks for a
newer version on launch and offers the download.

## What the user sees

Bottom menu, same as the web's phone menu and in the same order:
**Dompet, Target, Budget, Chat (big centre button), Kredit, Profil**, plus
**Admin** only for the admin account. The app opens on Chat, like taque.my.id.
The stage 1 tabs (Beranda, Riwayat, +, Tabungan, Profil) are replaced; Beranda
and Riwayat move into Dompet as on the web.

| Screen | Matches web page |
| --- | --- |
| Dompet: dashboard title/subtitle from site content, Dyna's note, period summary (today/week/month/…), income/expense detail, history with search, edit/delete, "Catat transaksi" (manual or scan struk), assets and transfers, PDF report download | `/dompet` |
| Target tabungan (exists, restyle) | `/tabungan` |
| Budget: daily limit, per-category budget, recurring expenses | `/budget` |
| Chat Dyna with the 3D robot (same `.glb` model) | `/chat` |
| Kredit: debts and receivables, payments | `/kredit` |
| Profil: photo, name, WhatsApp number, daily limit, reminders, theme, change email, change password, reset finances, delete account, send feedback, privacy policy and terms | `/profil`, legal pages |
| Admin: overview, users (search, detail, freeze), feedback, site content, WhatsApp settings and status, announcements with templates | `/admin`, `/admin/whatsapp` |

Look: colours from the web's `globals.css` (deep `#26135c`, teal `#17aeb4`,
orange `#f59a2a`, background `#f6f3fd`, card border `#ece6f8`, the violet
scale, and the dark-mode values), font Plus Jakarta Sans bundled in the app,
the same lucide icons, the same card shapes, and copy taken word for word
from the web.

## Web changes (TaQue-Web)

Needed first: the stage 1 mobile auth deploy (still waiting for the owner).

1. **Admin API accepts the app.** `getAdminAccount` also accepts the app's
   Bearer token, but only when that token's user is the admin email and not
   frozen. Same rule as today, one more way to prove who you are. Covered by
   tests for: admin token allowed, normal user token refused, frozen admin
   refused, cookie path unchanged.
2. **Every other API the native screens use** (assets, credits, recurring
   expenses, Dyna chat, PDF report, profile photo, account email/password,
   finance reset, account deletion, feedback, site content) must work with the
   Bearer token. Most already go through `getAuthenticatedUser`; any that read
   the cookie directly are switched to it.
3. **App version check.** `GET /api/mobile/version` returns the newest APK
   version and its download link; the owner updates it when releasing.

## App changes

- New menu, theme (light/dark/system), font, icons and colours; existing
  screens restyled.
- New native screens per stage below.
- On launch, compare the app version with `/api/mobile/version` and offer the
  new APK.

## Stages (each ends with a signed APK the owner installs)

1. **2a:** new menu and look; Dompet (merges Home + History, period summary,
   PDF); full Profil (security, reset, delete, feedback, legal, theme); version
   check.
2. **2b:** Budget per category, recurring expenses, Kredit, assets and transfers.
3. **2c:** Chat Dyna with the 3D robot.
4. **2d:** Admin dashboard (web change 1 ships with it).

## Left to the builder

- How to render the `.glb` robot natively (e.g. SceneView/Filament), close to
  the web's animation.
- Exact Compose structure, naming, and test layout, following stage 1.
- Where the theme choice is stored (on the phone, like the web's browser setting).

## Calls I made (owner can correct)

- The app opens on Chat, because the web does.
- Admin comes last (2d): only the owner uses it, and every user sees the other stages.
- The APK update is offered, not forced.
