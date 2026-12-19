# ClutchVela security and payments review

Offline source baseline `6b43275`. This is a defensive control inventory and verification plan. It does not certify production security or include targeted vulnerability discovery, abuse instructions, or a full secrets scan. Severity indicates the potential impact of a control failing, not a confirmed incident. No runtime tests, external services, secrets, or deployed settings were accessed.

## Payment flow

```text
Checkout.tsx → selection + expected cents + request ID + authorization
  → stripe-checkout → authenticate → validate selection → read profile and benefits
  → compute EUR cents → compare expected cents → Stripe Checkout session
  → reserve_checkout → pending order → browser visits Stripe
Stripe → stripe-webhook → verify signature against original body
  → paid Checkout session → settle_checkout → lock and match pending order
  → paid + payment reference + status history + token award
  → expired Checkout session → cancel pending order and release reservations
```

The browser return URL is outside the settlement decision. The reviewed boost checkout calculates the charge server-side. This conclusion covers that route only. It does not establish that every privileged database write uses it.

## Findings and verification priorities

F denotes `supabase/functions/` and M denotes `supabase/migrations/`. Migration timestamps identify unique SQL files. The impact column describes business consequences if a control fails.

| ID | Severity | Area | File and line | Observed control or unresolved question | Potential impact | Recommended action |
|---|---|---|---|---|---|---|
| P1 | High | Quotes | src/pages/Checkout.tsx:67,99,178–190 · src/data/pricing.ts:1 · F/_shared/selection.ts:15–113 · F/stripe-checkout/index.ts:50–59,82–145 | The client re-exports shared pricing. No separate boost tariff mismatch found. Server parses game, service, ranks, quantities and bundle selection, checks profile benefits and code data, calculates priority and discounts, rounds to cents and compares the quote. Stripe gets one EUR line at the computed amount. | Different deployed versions could produce rejected quotes or billing discrepancies. | Keep one shared price source. Compare browser quotes, reserved totals and Stripe amounts for every service, add-on, rank boundary and benefit combination in isolated fixtures. |
| P2 | High | Payment confirmation | F/stripe-webhook/index.ts:19–32,44–82 · M/20261202000100:53–84 | Raw request text and Stripe signature go to constructEventAsync. Paid status is required for completed and asynchronous success events. Settlement compares session, buyer, currency and cents under a row lock, requires a payment reference and processes pending rows only. Execution is granted to service_role. | A settlement regression could duplicate rewards or recognize revenue incorrectly. | Preserve server-only settlement. Assert exactly one payment transition, history entry and award across duplicate deliveries. Verify signature timestamp tolerance against the installed SDK configuration. |
| P3 | High | Payment lifecycle | F/stripe-webhook/index.ts:44–109 · M/20261202000100:64–80 | Expiry cancels pending orders, restores credits, releases friend codes, conditionally restores priority and deletes private credentials. The event list reviewed covers subscription invoice failure separately. It does not show boost asynchronous failure, refund or dispute reconciliation. | Stripe and internal balances or fulfilment records could disagree. | Define ownership of failed orders, partial and full refunds, disputes and reversals. Reconcile status, rewards and staff earnings exactly once per adjustment. |
| P4 | High | Order authority | F/stripe-checkout/index.ts:63–81,156–159 · M/20261202000500:29–38,52–61,89–119 | Request reuse checks customer and pending state. Creation uses a user/request idempotency key. SQL governs claim, release, completion and progress. Release can restore paid status on an already active assignment. That is distinct from initial payment. | Incorrect role decisions could affect order confidentiality or fulfilment. | Document every transition and its authorized actors. Include direct database operations, cancellation and refunds in a two-customer access matrix. |
| P5 | High | Environment separation | F/stripe-checkout/index.ts:60 · F/stripe-webhook/index.ts:12–13 · F/stripe-membership-checkout/index.ts:27 · F/stripe-membership-cancel/index.ts:17 | Stripe credentials come from server environment variables. Variable names alone cannot attest to account or mode separation. | Staging and production transactions could be reconciled in the wrong environment. | Use separate environment bindings and endpoint signing secrets. Check expected account and event mode as deployment criteria. |
| A1 | High | Database access | M/20261204000100:11–27 · M/20261204000700:2–9 · M/20261202000100:83–84 | All 35 detected application tables have RLS enablement statements. Effective grants, combined policies, views and privileged procedures require a separate access matrix. | Unintended disclosure or changes to account data. | Record final grants and policy scope for each actor and operation using a disposable database. |
| A2 | High | Privileged actions | F/owner-recover/index.ts:37–58 · F/operational-status/index.ts:11–12 · F/notification-email/index.ts:7–25 · supabase/config.toml:12–13 | Identity, role and gateway checks differ by endpoint. Email delivery depends on gateway signature validation before its service-role check. | Incorrect deployment settings could affect privileged workflows. | Verify gateway settings and approved recovery identities. Record only pass/fail evidence. |
| S1 | Medium | Clip storage | src/pages/CoachingStudio.tsx:86,160,175–202 · M/20261204000100:30–40 · M/20261204000700:8–9 | Private 50 MiB bucket permits MP4, WebM and QuickTime MIME types. Owner folder prefix governs upload. Owner, admin and support can read. Signed URLs last 3,600 seconds. Bucket settings alone do not prove file contents, extension checks or canonical path validation. | Shared links can outlive a viewing session. Invalid media can consume resources. | Use short renewable viewing URLs, server-generated canonical paths and server-side media checks. Define per-account quotas. |
| D1 | Medium | Data handling | F/stripe-webhook/index.ts:32 · F/discord-preview/model.ts:30–60 · src/lib/discordPreview.ts:22–67 | Signature failure responses include diagnostic error text. Discord renders bounded text and CDN images. Public staff posts and images still need editorial review. | Diagnostic or personal information may reach unintended readers. | Return stable generic errors and log redacted correlation IDs. Review public content, avatar URLs and retention. |
| W1 | Medium | Browser controls | dist/app.js:51–70,118,170 · src/lib/discordPreview.ts:22–40 · src/pages/Auth.tsx:85,109 | Landing templates use HTML insertion. Discord text uses DOM textContent. No effective hosting header set established offline. Sign-in and recovery delegate to Supabase. | Unsafe future template inputs or inconsistent browser controls can affect visitors. | Keep external content in text nodes. Verify CSP, frame restrictions, HSTS, nosniff, referrer policy and permissions policy on deployed routes. Confirm login throttles and form bot controls. |
| B1 | Low | Dependencies | package.json:47,62,68,88–90 | Manifest ranges identify components but do not establish installed advisory status. | Maintenance decisions based only on ranges may miss fixes. | Review resolved lockfile versions against a dated advisory dataset in approved CI. |

## Edge function inventory

Paths below are relative to F. Line references refer to index.ts unless specified.

| Function | Caller, input and authority |
|---|---|
| stripe-checkout:38–60,95–159 | POST, verified user, bounded JSON and selection parser, action quota, profile/code reads and privileged reservation. |
| stripe-webhook:9–32,72–82,112–127 | POST, Stripe authentication in place of a customer session, validated event branch and privileged settlement or membership synchronization. |
| stripe-membership-checkout:23–52,80–109 | POST, authenticated customer, server tier lookup, quota, existing subscription/session checks and checkout key. |
| stripe-membership-cancel:13–33,51–53 | POST, authenticated customer, action limit and subscription synchronization. This concerns subscriptions, not order refunds. |
| operational-status:5–14 | POST, registered user plus server-side admin/owner role lookup, privileged operational checks. |
| owner-recover:14–58 | POST, authenticated identity, email comparison and action limit before privileged role update. |
| notification-email:4–26,67 | POST, gateway-verified service caller, bounded queue claim and completion. |
| service-assistant:12–44 | POST, public service with optional verified identity. Server budget procedure handles usage, including guest traffic. Check provider and global budget settings separately. |
| discord-preview:1–5, handler.ts:14–66 | Public GET, fixed upstream requests, origin checks and cached filtered response. Bot credential stays on server. CORS is not caller authentication. |

Checkout uses bearer identity and configured return origins (stripe-checkout:43,128 and stripe-membership-checkout:30,52). No cookie-based authorization was established for these paths. Verify any hosting proxy that adds cookies, CSRF defenses, final redirect allowlists and actual CORS response headers separately. The checkout action slot at line 59 does not establish rate controls on Auth, Storage or public contact forms.

Membership delivery deduplication uses an event-ID primary key and conflict handling (M/20261202000200:19,26–33,62). Boost settlement instead uses order state and locking. Neither observation establishes how Stripe retries are configured in production.

## RLS and public surfaces

The migration inventory matched CREATE TABLE names with ENABLE ROW LEVEL SECURITY statements. No unmatched declaration appeared. This is a textual inventory, not a replay of migrations or proof that policies are restrictive. It excludes platform-managed schemas.

- Orders and money — orders, order_attachments, order_messages, order_private_credentials, order_status_events, credit_ledger, token_ledger, token_redemptions, friend_codes, referrals, booster_earnings, membership_checkout_slots, membership_deliveries, membership_subscriptions, subscription_events.
- Accounts and service — profiles, user_roles, admin_invite_codes, owner_monthly_codes, booster_applications, booster_presence, booster_profiles, reviews, coaching_clips, coaching_notes, coaching_sessions, coaching_slots, support_threads, support_messages, user_notifications.
- Operational — assistant_actor_usage, assistant_burst_usage, assistant_usage, edge_action_usage, notification_email_queue.

Explicit anonymous RPC grants include submit_contact (M/20261202000600:14), online_booster_count (M/20261203000100:21), published_order_reviews (M/20261204000400:12) and booster_public_summary (M/20261204001100:81). RPC access does not establish direct base-table access. Distinguish the anon role from anonymous Auth sessions. Registered coaching restrictions appear in M/20261204000700:2–9. CoachingStudio.tsx:34,66 filters the UI. Database clip and note policies independently check participants (M/20261204000100:11–27). No universal coach or administrator permission is inferred from page visibility.

## Things I could not verify

- Effective anonymous table reads, broad policy combinations, all administrative and staff actions, and every possible route to paid, cancelled or refunded status. No live or disposable database was queried.
- Deployed Stripe keys, mode, webhook subscriptions, timestamps, retry history, actual charges, reconciliation jobs and manual refund procedures.
- Production gateway, CSP and other headers, CORS, cookies, redirect settings, login throttling, CAPTCHA, storage metadata enforcement, upload quotas, log contents and retention.
- Tracked environment filenames showed only .env.example as an environment file. No secret values were accessed or printed. This does not certify source, dist, history or release artifacts as secret-free.
- No network or dependency installation. npm audit requires advisory data and was skipped. Review Supabase JS ^2.104.0, React Router DOM ^7.18.7, Zod ^4.6.7, TypeScript ^5.8.3 and Vite ^8.4.1 as authentication, routing, validation and build dependencies. No outdated or vulnerable version is asserted.
- No browser, test, lint or build commands ran under the documentation-only constraint.

## Prioritized fix plan

1. Add isolated quote parity fixtures for every rank service, bundle, add-on, benefit and currency boundary.
2. Add settlement lifecycle tests for duplicate, delayed, unpaid and expired sessions, including credit and priority restoration.
3. Define and implement idempotent refund and dispute accounting with a reconciliation report.
4. Add deployment checks for expected Stripe mode, account and webhook configuration without printing credentials.
5. Generate a role-by-operation permissions report from an isolated migration replay, including anonymous sessions and staff procedures.
6. Verify recovery, notification and coaching authorization against the approved role matrix.
7. Add clip content checks, canonical object names, renewable short-lived links and upload quotas.
8. Standardize public errors and redacted logging. Review Discord publication rules and public form budgets.
9. Validate browser headers, redirect rules, Auth rate limits and bot protection in staging.
10. Add secret scanning with location-only reports and a lockfile advisory check to CI.
