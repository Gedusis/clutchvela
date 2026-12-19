# Valorant catalog

## 1. Audit
Clean start from codex/refund-safety-net. Admin lives in src/pages/Admin.tsx behind the App route guard. SQL has_role is authoritative. CoachingStudio uses a UUID object path and storage.upload. No existing account inventory. Keep orders and order_private_credentials separate and untouched. App.tsx lazy routes, Header/ProductNavigation/Footer and authored dist/index.html need links. public/sitemap.xml substitutes __PUBLIC_ORIGIN__. src/test/i18n-parity.test.ts compares flattened keys across en/fr/de/es. No Lithuanian locale is registered.

## 2. Database\n20261219000100_account_catalog.sql and supabase/tests/catalog.sql. PGlite passed. Verify sold images disappear with anonymous access.

## 3. Admin and shared previews
AccountAdmin, AccountListing, catalog.ts/css, Admin, database types, market translations and registration. Check ordering, cover selection and keyboard preview. Typecheck and 8 parity tests passed. Review every photo before upload. The standard lobby band safeguard is not general ID detection. Removed photos remain private until storage cleanup.

## 4. Browse
Accounts, catalogFilters, catalog.test, Contact, App, Header, ProductNavigation, Footer, landing, sitemap and catalog.css. Typecheck and 4 tests passed. Check filter history, mobile sheet, currency, one-off availability and inquiry subject. Count uses a local integer tween because SummaryPrice formats currency.

## 5. Detail
Accounts, AccountListing, Seo, catalog.css, accountGallery.test. Typecheck and keyboard test passed. Check zoom, touch swipes, email and optional warranty, similar inventory, mobile contact and sold states. Reserved is unavailable for new purchases. Draft/unknown pages stay noindex.

<!-- earlier work -->
# Discord live sync — completed offline

## Final summary
- Finished: strict public schema, privacy-filtered bot edge function, public registration, live landing renderer, labeled local fallback, visibility polling/count tweening, setup guide, and mocked tests. No tasks reverted; nothing pushed/deployed. Branch: codex/discord-live.
- Validation: typecheck passed; 356 tests across 60 files passed; lint passed with the same 23 pre-existing warnings; production build passed. First lint failure was fixed and the full checks rerun. Browser bundles contain no server-only Discord configuration names. No network, browser checks, dependency installs, actual tokens or env edits.
- Owner steps: (1) create a bot with Members/Message Content intents; (2) invite it with View Channels/Read Message History only; (3) save DISCORD_BOT_TOKEN, DISCORD_GUILD_ID, DISCORD_INVITE_CODE in Supabase plus the exact-origin list; (4) deploy only discord-preview using the command in docs/discord-preview-setup.md; (5) inspect its public JSON, then publish the frontend when ready. Never paste the token into chat or a file.
- Published: eligible public channel names and recent bot/staff posts, eligible hoisted staff roster, real aggregate member/online counts. Excluded: private/uncertain/NSFW/support/ticket channels, regular/customer posts, customer identities, DMs and raw user/role ID fields. No fabricated live reactions or presence.
- Risks/limits: mixed staff/customer/Verified roles remain anonymous, so staff can be missing. Category denies veto children conservatively. At most 40 eligible channels/20 member pages. Stale data can persist for six minutes after permission changes. REST has no individual presence. CORS is not authentication; public posts need owner review. No live API interoperability or visual verification was claimed.
- Manual checks: JSON privacy review, 360/768/1024/1440 layouts, keyboard channel selection, enlarged view, reduced motion, visible/hidden polling, stale Live expiry, offline fallback, long names and embeds. Full instructions: docs/discord-preview-setup.md.


Branch: codex/discord-live. Starting tree was clean; no WIP commit needed. No network, deploy or push authorized in this run.

Safest choices: the referenced schema/getPreviewData did not exist, so added an explicit strict shared contract. Discover only hoisted staff-like roles, never every arbitrary hoisted role. A staff/customer overlap is anonymous. Include overrides cannot bypass exclusions. Category denies remain a conservative veto even on unsynced channels; this may omit some truly public channels. No presence is fabricated. Existing static preview remains the fallback until the client step is complete.

## 1. Server and public schema
Added the new discord-preview function only, with pure shared schema/model/handler and config, and registered its public GET endpoint. No other function/schema/auth changes. Typecheck and nine mocked-fetch/model tests pass. Manual: after setup, inspect the JSON for excluded channels and anonymous customer counts. Role discovery deliberately requires staff-like role names as well as hoisting; REST status is omitted. Bounded to 40 publishable channels and 20 member pages, fail closed beyond that.

## 2. Landing client
Added the missing getPreviewData and bundled dist/data/discord-preview.json fallback, shared validation, a four-second timeout, 60-second polling only while onscreen/visible, Live expiry after two minutes, safe text-only DOM rendering and keyboard-accessible channel buttons. Kept the existing public-invite counters outside the window. Real reactions replace simulated activity; samples are explicitly labeled. Existing tilt/enlarge and responsive breakpoints are reused. Typecheck and all 25 related tests pass. No CSP found in public/index/landing HTML, so no CSP change. No browser checks, as requested. Manual: channel changes, mobile clipping and enlarged view after deploying.

## 3. Setup documentation
Added docs/discord-preview-setup.md: bot intents/read-only invite, direct dashboard secrets, exact-origin CORS setting, one-function deployment/curl, frontend connection, rotation, explicit public-data limits and manual checks. This offline session cannot verify live server roles or Discord API interoperability; owner must inspect JSON after deployment. No browser checks, external calls, push, deployment, secret writes or dependencies.

Validation follow-up: first full lint found a control-character regex rule error in the new text sanitizer. Replaced that regex with character-code filtering (no lint suppression). Code review also found that the old invite refresher could overwrite the window fallback/tween; gave the live window its own counters while preserving public counters elsewhere, with a regression test. Revalidating before the final commit.
