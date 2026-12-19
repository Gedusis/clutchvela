# Valorant catalog

## Final summary
Finished audit, database, admin, catalog, details and offline QA. Nothing reverted. No deployment, network calls to providers, push or live listing. Apply supabase/migrations/20261219000100_account_catalog.sql before publishing the frontend. Review account transfer restrictions, terms, delivery process and warranty first. TODO confirm any trust claims and warranty terms. No guarantee or automatic payment flow added.

### First draft and manual review
On this computer only, open Admin > New listing > Photos and select listing.json plus all 11 WebPs together from .openai/valorant-542. Save as draft, check the cover, alt text and each full-size image. The local package is intentionally ignored by Git. Original files were never copied into the repo. The lobby name pixels were replaced permanently before encoding. The optional CLI importer was skipped in favor of local multi-file import. For future images always redact IDs yourself before upload. Automatic masking only recognizes a standard lobby layout.

Price EUR 300, level 542, 130 VP, 830 RP. Confirm region, current rank, actual peak RR and rank, total agents and skins, email access, warranty and price. V26 Act V Immortal 3 badge differs from the Immortal 1 finish (9 RR). Neither establishes lifetime peak RR. Eight suggested skins need verification. Check the names, tiers, weapons and featured choices. No skin totals inferred from locked tiles.

### 6. QA
PGlite role tests, typecheck, 538 tests and production build passed. ESLint raced Vite replacing release assets, then passed separately with 23 prior warnings plus one Fast Refresh warning for useMarket in AccountListing. One Chrome pass with external requests intercepted and demo-only mock responses at 360 and 1440. See .openai/catalog-{360,1440}.png, listing-{360,1440}.png and filters.png. Preview stopped. Cookie banner overlaid the drawer. Raised the drawer, lightbox and select layers in catalog.css and AccountListing, adjusted mobile actions and improved photo ordering and lobby detection in AccountAdmin. Reran typecheck, 13 targeted tests and build. NOT RUN after changes: repeat browser pass, full suite. NOT RUN on hosted Supabase: upload, role enforcement and live end-to-end.
Check filters with cookie prompt, touch swipe and keyboard zoom, contact subject, hide/sold access including old photo links, admin-only saving, redaction and mobile CTA. Apply changes to staging first.


## 1. Audit
Clean start from codex/refund-safety-net. Admin lives in src/pages/Admin.tsx behind the App route guard. SQL has_role is authoritative. CoachingStudio uses a UUID object path and storage.upload. No existing account inventory. Keep orders and order_private_credentials separate and untouched. App.tsx lazy routes, Header/ProductNavigation/Footer and authored dist/index.html need links. public/sitemap.xml substitutes __PUBLIC_ORIGIN__. src/test/i18n-parity.test.ts compares flattened keys across en/fr/de/es. No Lithuanian locale is registered.

## 2. Database
20261219000100_account_catalog.sql and supabase/tests/catalog.sql. PGlite passed. Verify sold images disappear with anonymous access.

## 3. Admin and shared previews
AccountAdmin, AccountListing, catalog.ts/css, Admin, database types, market translations and registration. Check ordering, cover selection and keyboard preview. Typecheck and 8 parity tests passed. Review every photo before upload. The standard lobby band safeguard is not general ID detection. Removed photos remain private until storage cleanup.

## 4. Browse
Accounts, catalogFilters, catalog.test, Contact, App, Header, ProductNavigation, Footer, landing, sitemap and catalog.css. Typecheck and 4 tests passed. Check filter history, mobile sheet, currency, one-off availability and inquiry subject. Count uses a local integer tween because SummaryPrice formats currency.

## 5. Detail
Accounts, AccountListing, Seo, catalog.css, accountGallery.test. Typecheck and keyboard test passed. Check zoom, touch swipes, email and optional warranty, similar inventory, mobile contact and sold states. Reserved is unavailable for new purchases. Draft/unknown pages stay noindex.

## Account polish • fields
AccountAdmin, accountFacts, catalog types, market dictionaries and accountFacts tests. Typecheck and 11 tests passed. Check auto titles, manual photo selection and per-photo approval. Explicit links use skin names appended to the photo caption so editing the caption can change auto matching. No private fields or database changes.

## Account polish • browsing and detail
AccountListing, market dictionaries, Accounts, catalog.css. Typecheck and 16 related tests passed. Check sticky price, bottom action, gallery swipe, keyboard zoom and pan, sold links, grouped skins, FAQ and the final contact band. TODO confirm payment protections, delivery method and timing, full access, refund eligibility and warranty. No claims are shown without facts. Public view does not yet expose sold dates, agent roster or delivery/access flags. Skin fallback counts listed entries only. Discord notification link opens Discord without creating a subscription.

## Account polish • timeline
StepTimeline and step-timeline.css use the number of badges. Four steps wrap 2 by 2 on tablet. Three-step layout unchanged. ListingPolish and gallery tests passed (5). Check the last badge on every row and the footer disclaimer on Accounts.

## Account polish • final QA
One offline browser check at 360 and 1440, with simulated availability, EU, rank and tiers. Screenshots .openai/polish-{listing,catalog}-{360,1440}.png. No horizontal overflow. Tested opening quick view and gallery with arrow and Escape. Closed preview. Adjusted right inset for the mobile support bubble, badge spacing, grouped weapon cards and the collection checklist after screenshots. Typecheck, final build and 16 related tests passed. Before visual corrections 545 full suite passed, lint 0 errors and 24 existing warnings. No repeat browser run. Manually check the final 360px bar, photo approvals, long translated buttons, keyboard zoom, sold states and the 768px timeline before deployment. No push or deploy.

## Account polish 2 — admin and catalog
AccountAdmin, market dictionaries, accountFacts, catalog and Accounts. Test draft reload, click/arrow cropping, privacy confirmation and blocked demo publication. Optional crop metadata uses a versioned collection field, thumbs use existing photo rows. Guard is in the editor and public UI, not a database constraint. Static sitemap has no listing entries.

## Account polish 2 — listing UI
AccountListing, AccountAdmin, Accounts, catalog.css and market dictionaries. Test grouping and search over 12 skins, keyboard lightbox, sticky box and offer handoff. Mobile retains fixed action. TODO confirm buyer-only delivery and what is verified before listing. Copy asks buyers to confirm instead of making unverified guarantees. Previous stray DEMO came from the local screenshot overlay, omitted this run.

## Account polish 2 — checks
src/test/accountPolish2.test.tsx. Typecheck, 25 related tests, 550 total tests, lint (24 existing warnings) and build passed. Offline mocked catalog and listing in Chrome at 360 and 1440, no horizontal overflow. Screenshots .openai/polish2-*.png. Server stopped. Manually check live admin thumbnail save/reload and publication controls on a draft. No backend changes or deploy.

## Accounts effects — atmosphere and controls
Extracted RankGlow and CSS from Bundles. Reused the Accounts counter in MarketCount. AccountListing, Accounts, catalog.css, market-effects.css and marketMotion handle scoped effects. Check rank tint, sticky actions, tile and chip reveals, reduced motion. Typecheck and 10 focused tests passed.

## Accounts effects — gallery and navigation
AccountListing, MarketCount, marketMotion, catalog.css and market-effects.css. Check desktop magnifier, keyboard zoom, exit focus, grouping, thumbnail indicator, phone swipe and footer. Uses a blurred rank-color placeholder while images load. Reduced motion skips spatial effects.

## Accounts effects — validation
marketMotion.test.tsx. Typecheck, 31 focused tests, 564 total tests, lint and build passed. Full lint 26 warnings including two subsequently fixed and rechecked with focused lint. Offline Chrome, 360 and 1440, catalog and listing in .openai/effects-*.png. No overflow. Filter, lightbox, Escape and reduced-motion lens checked. Preview stopped. At 4x CPU, 1/85 phone and 5/85 desktop frames exceeded 50ms. Desktop long tasks 56 and 59ms. Reduced scroll reads and corrected offscreen price after this check. No second browser run or Lighthouse measurement.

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
