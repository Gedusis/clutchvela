# ClutchVela launch handoff

## Public preview

The public storefront uses `npm run build:public`. It builds into `.openai/public-release/` and runs `scripts/check-public-preview.mjs`. Set the canonical `VITE_SITE_URL` and supply the public catalog's `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` to the build process. Only available listings and their approved public images are copied. Rebuild to refresh or withdraw a listing.

The preview displays Discord counts, the approved member directory and an interactive channel guide. The profile planets use the same public directory as member search. It excludes messages, proof images and private profiles. The example window is used if the directory is offline. The website does not make the separate Discord Edge Function private. Review that service's permissions separately. Public visitors can calculate prices but cannot sign in, share credentials, upload files, start orders or pay. The preview requests no search indexing.

Publish only the checked preview output through an isolated Sites snapshot. Preserve the four attribution notices as plain text in that snapshot. Before granting public access, verify the hosted HTML and script against the release. Test signed-out access to the homepage, calculators, account gallery and closed checkout. Keep the full application build (`release/`) and prior test deployments restricted. If restoring a test build, restrict access **before** restoring it.

The historical staging notes below describe private testing. A separate production database now has the storefront migrations, a restricted live Stripe key and a webhook destination. The live key and the public preview do not open sales. Follow [checkout activation](CHECKOUT.md) and verify owner access, customer-facing content, order fulfillment and production delivery before opening checkout.

## Local release candidate

Run `npm run build:storefront` with `VITE_APP_ENV=production`, `VITE_SITE_URL=https://clutchvela.com` and the verified production project's public `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in the build environment. The command checks both landing variants and writes the transactional browser app to `.openai/storefront-release/`. Preview it with `npm run preview -- --mode storefront --port 8177`. This is a local frontend with production data. Production functions reject localhost origins. Do not relax origin checks or place a live order to test the preview.

The candidate retains account sign-in, the catalog, support, memberships, calculators and checkout. The interactive Discord window at `/#community` requests the configured Discord function while visible. Production relays the member directory, eight approved Discord channels and their message history. The directory-only preview still shows a channel guide. It labels cached and example data separately. Public member counts come from the invite, independently of message freshness. Verify the feed on the deployed origin before describing the messages as live. Both public builds omit the separate gallery of customer screenshots and avatars. The standard `release/` remains for restricted testing.

At the last check Stripe showed PayPal enabled for one-time and recurring payments with settlement in Stripe. The verified owner could open Admin and the support inbox link. An admin can claim paid orders in the booster portal without a public booster profile. Confirm who will monitor that queue before accepting orders.

For a future release, rerun `node .\check-version.cjs` from the workspace root. Verify the existing Sites project and current publication before using an isolated, scanned copy of the storefront output. Keep the four attribution notices as plain text. Check the deployed sign-in, order and membership return URLs, support access and Stripe delivery before completing the [checkout activation steps](CHECKOUT.md). Building or saving a snapshot does not open checkout.

## Production email delivery

On 26 December 2026 Resend verified the sending subdomain `mail.clutchvela.com` in Ireland. The domain-scoped sending key is in production Supabase Auth SMTP and Edge Function secrets. The confirmation and recovery templates match the project templates. Resend reported delivery of a test message. This check covered the sending API. Browser confirmation and recovery links require separate testing on the published app.

The production cron job `cv-transactional-mail` runs every five minutes. It calls `cv_delivery.notify_customers()` as the database scheduler and skips empty queues. The private routine reads the worker credential from Supabase Vault at execution time and uses synchronous HTTPS. This keeps the bearer token out of job text, job output and shared HTTP request queues. The initial authenticated worker check returned zero failures and the scheduled job ran successfully. No customer-facing role can execute the routine.

Check `cron.job_run_details`, `public.notification_email_queue` and the Resend delivery report separately. Pause the job before rotating credentials. If the service-role credential changes, update the Vault entry `cv_notification_worker` and check the worker before resuming the job. A Resend key rotation requires updating both SMTP and `RESEND_API_KEY`.

### Setup for a fresh environment

The `notification-email` worker delivers email and admin push independently. Email needs `RESEND_API_KEY`, `EMAIL_FROM` and an HTTPS `SITE_URL`. With neither channel configured the worker returns 503 without consuming queued work. Keep JWT verification enabled. The endpoint and queue RPCs accept server credentials only.

1. Create a sending-provider account and verify a sender domain through its DNS records. The current worker uses Resend; its API key belongs in Supabase server secrets, never a `VITE_` variable.
2. Set `RESEND_API_KEY` and `EMAIL_FROM` for the worker. Use the same verified sender's SMTP credentials in Supabase Authentication's custom SMTP settings. Authentication email and notification delivery are separate settings.
3. Paste `supabase/templates/confirmation.html` and `recovery.html` into the corresponding Supabase email templates. Their confirmation URL is generated by Supabase.
4. Configure a one-minute server-side schedule to POST to `/functions/v1/notification-email` with the server service-role bearer token. Keep the token in Supabase Vault; do not put it in a public table, browser or committed SQL. No schedule is enabled in staging yet.
5. Test signup and recovery to a non-team email address. Then send one order update and support reply. Inspect queue state and provider delivery before enabling production.

Only verified, nonanonymous accounts are queued. Email contains a general update and account link, never chat content, passwords, private clips or files. The worker leases jobs, retries at most five times, uses the notification UUID as the provider idempotency key and drops work older than 23 hours. Changing the recipient email invalidates unsent work. The queue is not a marketing newsletter.

Provider references: [Resend sending API](https://resend.com/docs/api-reference/emails/send-email), [idempotency](https://resend.com/docs/dashboard/emails/idempotency-keys), [Supabase SMTP](https://supabase.com/docs/guides/auth/auth-smtp).

### Admin reply alerts

Apply both 20261229 migrations and deploy the updated `notification-email` function before publishing the web build. Verify the schedule above. Use [web-push](https://github.com/web-push-libs/web-push) to generate one VAPID key pair in a secure environment. Put `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` (a monitored mailto URI) in Edge Function secrets. Set only the matching public key as `VITE_VAPID_PUBLIC_KEY` for the frontend build. Keep the keys stable across deployments.

Verified admins get email for customer support, contact requests, explicit **Ask admin** messages and replies to admins in order chat. Repeat requests in an unread conversation are grouped for two minutes. For background push, open **Admin → Reply alerts → Enable phone alerts** on each trusted device and allow notifications. On [iPhone and iPad](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/), first add ClutchVela to the Home Screen, launch it there and sign in. Disable phone alerts on a shared device before signing out.

Test with a staging customer and admin. With the app closed send a support question and an order request, verify both channels and check their links open the right conversations after sign-in. Ordinary buyer and booster chat should be silent. Check opt-out and ensure a revoked subscription (404 or 410) is removed. Push delivery skips read notifications, expires after one day and stops after five attempts.

## Historical private staging preview

The private staging frontend is deployed at [clutchvela.com](https://clutchvela.com), with [the platform address](https://clutchvela.gedas-vait-8373.chatgpt.site) retained. DNS and HTTPS are active for the root domain. It runs independently of the home PC. Sites access is restricted to the owner and explicitly invited viewers; the application still uses its existing Supabase account login inside that boundary. This is a private test deployment connected to `clutchvela-staging` and Stripe Sandbox, not a public customer launch.

The previous Cloudflare quick tunnel depends on the home PC and is temporary. Its Auth/checkout origin remains allowed alongside local development and the platform address. `https://clutchvela.com` is the canonical staging Auth and checkout origin. Custom SMTP is still unconfigured. `www` is not configured yet; do not assume the root-domain setup also provisions that hostname.

Hosted acceptance passed: unsigned visitors receive 401; direct SPA routes and canonical sitemap work; actual account login and page rendering work at 390px and 1440px without horizontal overflow or uncaught browser errors. A generated recovery link retains the permanent origin. Unpaid Stripe Sandbox sessions return to the hosted/local origins, while an untrusted request origin falls back to the canonical Site origin. The temporary QA identity, pending orders and open sessions were cleaned up. This check sent no email and made no payment.

Build with the intended environment and deploy `release/` to static hosting, with an SPA rewrite to `index.html`. The authored `dist/` folder must stay in Git. GitHub pushes do not automatically refresh this private deployment: rebuild, prepare an isolated snapshot and publish a new Site version when frontend changes are ready.

Set the final origin in `VITE_SITE_URL`, server `SITE_URL`, Stripe return origins and Supabase Auth Site URL / redirect allowlist. Verify signup, password recovery and return from Stripe on that exact origin. Keep the staging database and Stripe Sandbox separate from production.

### Browser-only hosting snapshot

Run `npm run build`, then `node scripts/prepare-hosted-preview.mjs <existing-sites-project-id>`. This prepares a new, ignored directory under `.openai/hosted-preview/` containing only browser assets, a hosting manifest with SPA routing, and a SHA-256 inventory. It makes no network requests and does not upload or deploy. It rejects hidden files, unexpected file types, server JWTs and common private-key formats before writing the snapshot. The browser's public Supabase URL/key are expected; server authorization remains in Supabase.

Use the isolated snapshot as the hosting checkout after transfer authorization. Do not run the Sites source synchronization helper against the full application repository: that would transfer backend source and repository history as well. Keep GitHub as the application's primary source repository. A successful snapshot scan is an additional check, not a guarantee against every possible secret format.

## Backend access acceptance

The December 5 staging access run exercised 20 checks using disposable customers, a verified booster, an unverified booster, an administrator and an unsigned client. It covered order/profile/ticket isolation, financial and role tampering, private credential RPCs, solo/duo boundaries, server-only checkout/email functions, sender-role spoofing, attachment upload/signing, and revoking a released booster's access. Database payment state was simulated for QA orders; Stripe was never called and no email was sent. Test identities, records and files were removed. Signed-file acceptance checks test permission to issue a new URL; an already issued URL remains usable until its expiry.

The run reproduced an authorization flaw: an assigned booster could directly insert a timeline row with a fabricated `completed` status and `admin` actor label. Migration `20261205000100_timeline_integrity.sql` removes client write privileges and the legacy insert policy from `order_status_events`. Clients retain RLS-filtered reads; the existing authorized order procedures remain responsible for history writes. The migration is applied to `clutchvela-staging`. All 20 checks passed after the fix, and the local migration suite verifies both read-only client privileges and legitimate booster status updates.

Run `npm run test:access` with `CLUTCHVELA_QA_PUBLISHABLE_KEY` and `CLUTCHVELA_QA_SERVICE_KEY` supplied in the process environment. The script only targets the explicit staging project, writes an ignored report to `.openai/qa/backend-access.json` and cleans its fixtures in `finally`. Never use production keys or commit the service key. Existing `npm run test:db` runs locally without hosted credentials.

## Account settings

Registered users can edit their own display name and change their password at `/account`, available from the dashboard and signed-in menus. The form verifies the current password with a separate nonpersistent Supabase Auth session, checks the returned identity, and closes that verification session before updating the signed-in user. It also forwards `current_password` to Auth. This is form-level reauthentication; it does not change the provider's global current-password policy. Passwords are never saved as browser drafts. Password recovery and email delivery retain their existing provider requirements. Guest sessions have no profile/password mutation form; a paid order links to its email-saving receipt, and guest logout requires confirmation. Logout affects this browser's session and still clears it if remote revocation is unavailable.

`scripts/check-account-settings.mjs` uses disposable staging accounts to check actual profile persistence, incorrect-password rejection, changing a password after a simulated connection failure, old/new credential sign-in, session identity and local logout. It checks layout and accessibility at 390px/1440px plus the guest confirmation dialog. It sends no email or payment, then removes the identities. Reference: [Supabase password authentication](https://supabase.com/docs/guides/auth/passwords).

## Application evidence and reliability audit

The December 5 staging audit reproduced six failing groups: guest booster applications, missing server-side proof limits, forged staff review fields, foreign/missing evidence references, proof overwrites and deletion of referenced evidence. Migration `20261205000200_application_evidence.sql` adds registered-account/pending-only insertion checks, validates owned existing evidence, limits new rank proofs to PNG/JPEG and 5 MiB, removes overwrite permission and allows only unreferenced proof cleanup. Existing files are retained. The migration is applied to `clutchvela-staging`.

Migration `20261205000300_retire_bootstrap_invite.sql` expires the historical fixed bootstrap staff invitation from the imported project. It preserves current staff roles and other invitations; it does not assert whether that invitation was used previously. Both new migrations pass the local database regression suite. `scripts/check-private-files.mjs` verifies 15 groups against disposable staging accounts, including actual Storage operations, private clip/notes/consent isolation, the retired invitation and valid cleanup. QA accounts, clips, applications and objects are removed in `finally`. Signed links already issued remain valid until their expiry; access denial tests cover fresh signing and unauthenticated direct downloads.

The application form now blocks guest identities, retries a failed application-status lookup, validates proof type/size before upload, uses random MIME-derived paths, preserves fields after submission failure and attempts orphan cleanup. RLS preserves a referenced proof if metadata committed but the HTTP response was lost. Attachment lists have an explicit retry; failed file signing closes the blank popup. Consent changes wait for a confirmed database row and release their busy state after errors.

Legacy social and support-mailbox links are removed from the current frontend. Unavailable social channels point to localized status pages with Discord and website contact links. The former notification form did not persist addresses and has been removed. Branded email delivery still requires a provider account and verified sender. `scripts/check-security-interface.mjs` checks mobile/desktop layout, accessibility, lookup/submission recovery and consent-withdrawal retry using API fixtures, with no email or payment.

`npm audit --json` reported zero known dependency vulnerabilities on December 5, 2026; this is a point-in-time registry result. A tracked-source credential pattern scan found only the intentional fake credential in the deployment-sanitizer test, and no committed `.env`, `.env.local` or `.env.production` history. The deployment sanitizer's six tests verify secret/env/backend-file rejection and acceptance of the intended public browser key. This audit is not a full penetration test.

## Mobile viewport and loading audit

Both the landing guide and signed-in support panel follow the visual viewport, keeping their composer above keyboards that leave the layout viewport unchanged. Compact screens hide the guide shortcuts and retain a scrollable message area. Pinch zoom is left to the browser. Mobile navigation is height-bounded; Escape restores its trigger focus and an outside pointer closes it. API reference: [MDN VisualViewport](https://developer.mozilla.org/en-US/docs/Web/API/VisualViewport).

The hero reserves space for the avatar stack and review count before script hydration. On screens up to 767px, video loads only after an explicit play action; desktop autoplay still respects reduced motion and data-saving preferences. Payment SVG artwork is fetched near the viewport while preserving the original crops.

`scripts/check-mobile-viewport.mjs` verifies 360px/390px menus, guide and support composers with simulated 320px/420px visual viewports (including a panned viewport), draft retention, small-height layout, accessibility, deferred logos and video loading preferences. Support API responses are fixtures; no customer records, email or payment is created. Reports and screenshots are ignored under `.openai/qa/`. This is Chrome emulation, not acceptance on a physical iPhone keyboard.

`scripts/measure-page-performance.mjs` compares a local production preview using three cold contexts per route at 390×844, CPU 4× slowdown, cache disabled, 200 KiB/s download and 150ms latency. Over the initial five-second observation, homepage CLS changed from **0.358 to 0** in all three runs. Median LCP was **916ms before / 920ms after**; CS2 configure remained CLS 0 with median LCP **2196ms / 2244ms**. Transfer totals over that fixed observation were essentially unchanged (~1.04 MB homepage); do not claim a measured speed or byte-saving percentage. Mobile automatic video requests and initial payment-logo requests were absent after the change. These local lab samples are not field Core Web Vitals or a Lighthouse score.

## Inbox priority and contextual navigation

The staff inbox sorts open unread customer updates before other open tickets, with closed tickets last. Only the latest sender/timestamp is embedded in the inbox query; message access still follows existing RLS. Read markers are account-separated, capped at 1,000 entries and browser-local, so they do not sync between devices. Hidden tabs and failed history reads do not mark a conversation read. An unread-only toggle and count are available per inbox tab.

Customer order game/status preferences are validated and saved separately per account in this browser. Explicit URL filters take precedence; unrelated query parameters survive restoration/clearing. Search text is not stored. Assistant tool links and human handoff retain the selected game/service; the handoff transcript remains a draft until the customer submits it.

Validation: 118 unit/component tests; TypeScript/build; 21 hosted staging access checks including the nested latest-message query; 390/1440px inbox and assistant handoff browser checks without accessibility or overflow findings. QA identities and database fixtures were removed. No payment or production-backend change is part of this batch.

## Public team and review recovery

Team and verified-review pages distinguish loading, failed requests and genuinely empty results. Both offer an explicit retry and retry after an online event while in the error state. Requests are aborted after twelve seconds and on unmount or filter changes; stale responses cannot replace the current result. The public review game/service selections are validated and stored in URL parameters, preserving unrelated parameters and restoring the selection after reload or returning to the route. No customer data or access policy is changed by this frontend update.

`src/test/public-page-recovery.test.tsx` covers loading/empty separation, explicit retry, rejected-request reconnect, URL filter restoration, late responses and stalled-request cancellation. `scripts/check-public-page-recovery.mjs` exercises API-failure/retry and filter restoration at mobile/desktop widths with fixture-only responses and accessibility/layout checks.

## Customer content

Support inbox reliability and the latest system regression are documented in [6 December QA](QA-2026-12-06.md). The administrator inbox now separates per-ticket drafts, ignores stale conversation responses, preserves realtime arrivals during history loading, blocks duplicate pending replies and allows failed history/inbox reads to be retried.

Authentic case studies and matched before/after clips are still content deliverables. The studio supports private uploads, comparison and optional publication consent. Do not treat a consent flag or sample animation as a finished customer story. Collect the customer's permission for each public story, compare the same task/settings and obtain approval of any quote before publishing.

Coaches can edit their own specialties, bio and achievement evidence in the booster portal. Admins review evidence in the admin panel. Changing the achievement text or evidence clears approval. Actual coach information still needs to be supplied by the team.

## Validation commands

`npm test`, `npm run test:db`, `npm run typecheck` and `npm run build` cover local logic and compilation. The typecheck script checks both application and Vite configs; the root references-only tsconfig does not check application files by itself.

`scripts/check-interface.mjs` uses Playwright and axe to check thirteen public route states at 360, 390, 768 and 1440 pixels (52 checks), including signup, email recovery and an invalid reset link. `scripts/check-customer-interface.mjs` checks booking, rescheduling, cancellation, notification read state and the practice calendar with temporary staging accounts. Browser tooling is external to the application dependencies; set `CLUTCHVELA_BROWSER_TOOLS` for the public-route audit when necessary. Reports are ignored under `.openai/qa/`.

Authentication UI tests cover expired/missing recovery sessions, guest-session rejection, verification timeout, failed network requests and persistent signup-confirmation feedback. Mocked browser interactions at 390px and 1440px also cover keyboard password visibility and recovery retry without sending email. These checks do not replace delivery acceptance once custom SMTP is configured.

`scripts/check-support-interface.mjs` uses explicit staging credentials and disposable customer/staff identities. It checks draft restoration, account isolation, durable contact receipts, keyboard chat controls, a lost HTTP response followed by a duplicate-safe message retry, realtime staff replies, and ticket close/reopen. It also checks recovery from an unavailable order API and sends a message on a temporary pending order. No Stripe charge is created or settled. QA messages, tickets, pending orders and identities are cleaned up. Opening the support widget now only reads; its first outgoing message creates the ticket. Browser-tab drafts are scoped by account, and a receipt shows the status at submission rather than claiming to be a live status.

`scripts/check-stripe-sandbox.mjs` requires staging Supabase credentials plus `CLUTCHVELA_QA_STRIPE_KEY` and `CLUTCHVELA_QA_WEBHOOK_SECRET` in process environment. It rejects live keys, creates disposable identities, pays with a Stripe test card and removes its QA records. A restricted claimable Sandbox key does not permit test clocks, so it tests a renewal using a real test billing-cycle reset instead. This does not constitute a real-time month-long renewal test or live payment acceptance.

`scripts/check-checkout-return-interface.mjs` uses mocked API responses at 390px and 1440px to check pending payment confirmation, lookup retry, confirmed receipts, retrying guest-email linking, cancellation selection restoration and dashboard recovery. It also checks layout and accessibility. It sends no payment, email or database mutation. Logic tests additionally cover bounded confirmation polling, stale responses, account changes and realtime reconnects. A payment return page only confirms database-authorized paid orders; an error or cancellation URL is not proof of settlement. Cancellation restores validated product options from the order or the tab's per-order cache, excluding contact details and credentials.

The same browser check covers combined order search/game/status filters, no-match results, URL restoration and returning from an order with the previous filters. Order-chat drafts are stored only in session storage for the current browser tab, keyed by account and order. Successful sends clear the sent draft while retaining text typed during the request; failed sends keep the draft. A saved indicator is shown only when storage succeeds, and the customer can explicitly clear the draft. These drafts are not synchronized across devices or tabs.

## Coaching video references

The aim-training page now uses a single click-to-play YouTube preview with three original videos: [Horcus — Gridshot](https://www.youtube.com/watch?v=VGTbO-A38nE), [Aimlabs — tracking](https://www.youtube.com/watch?v=oGRjAbBbuMU) and [Aimlabs — calm Valorant aim](https://www.youtube.com/watch?v=yQ7EDnqGkLg). Titles, author names and channel URLs were verified through YouTube oEmbed. These are independent technique references, not recordings of ClutchVela coaches or customer outcomes. Footage is not downloaded, edited, rebranded or offered for download.

YouTube thumbnails load from the provider. The privacy-enhanced iframe is mounted only after Play, starts muted and keeps the original player controls and a visible link to the original. Selecting another source or closing the player unmounts it and stops playback; closing restores keyboard focus. The iframe sends a strict-origin referrer, required by YouTube for embedded playback. Playback remains subject to YouTube availability, region, browser settings and the author's embedding permissions. Reference: [YouTube embedding options](https://support.google.com/youtube/answer/171780).

The synthetic narrated film, its portrait version, posters, captions and download links are removed from the current public build. The historical rendering scripts remain in the source repository and can reproduce that earlier concept, but their output is no longer deployed. The simplified browser drills remain separately labelled as animations; the main preview uses actual source videos. `scripts/check-coaching-preview.mjs` checks mobile/desktop switching, explicit playback, muted startup, source attribution, original links, focus restoration, layout/accessibility and the CS2 coaching request destination. It also records observed playback state without copying video assets.
