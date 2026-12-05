# ClutchVela

ClutchVela is a full-stack marketplace for Valorant and Counter-Strike 2 ranked services. Players configure a boost, see how each choice affects the price, and follow their order from checkout to completion.

![ClutchVela storefront artwork](public/clutchvela-share.jpg)

## Product walkthrough

- **Storefront** — Switching games changes the hero clip, colour palette and available services. The interactive Discord preview lets visitors explore channels and browse player feedback.
- **Calculator and checkout** — The browser and server share pricing rules for rank ranges, Premier ratings, bundles and game-specific add-ons. Checkout supports accounts and guests.
- **Order fulfilment** — Verified boosters can claim an order, post progress and complete it. Customers can follow the timeline and chat with their booster. Completion records the payout once.
- **Membership and support** — Subscription tiers, referral credits and a token shop sit alongside customer support threads and a staff inbox.
- **Aim practice** — A 30-second interactive flicking or tracking drill, personal routine builder, a scheduled seven-day plan with completion controls and accuracy history. Plans and results are browser-local and separated by signed-in account; pointer and touch results have separate filters.
- **Coaching studio** — Private video uploads with timestamp notes, optional publication consent and clip comparison. Staff publish available times; customers reserve, reschedule or cancel in their timezone. Booking is transactional and rejects overlapping coach/customer sessions. A time reservation is separate from agreeing the coaching scope and price.
- **Returning customers** — Saved calculator quotes, order-again links, private order attachments, dashboard status notifications and a support ticket inbox.
- **Team profiles** — Coaches maintain specialties, bios and achievement evidence. Admin approval is removed whenever the claim or evidence changes. Public statistics use a limited aggregate endpoint instead of exposing private orders.

## Current improvement branch

The dedicated `clutchvela-staging` project has the complete migration chain and seven Edge Functions deployed. Hosted checks verified account/profile creation, role and financial guards, private video storage, timestamp notes and booking Realtime events, order attachments, support isolation and fulfilment. New public tables have RLS enabled. Local tests also check private notification access, email job leases and achievement approval rules.

An actual guest purchase through Stripe Sandbox (€21.18) returned to the confirmed order page. The signed webhook was replayed without duplicating token rewards, and the paid order was claimed and completed with exactly one payout ledger entry. A separate expiration test rejected a manipulated price, preserved the original local browser in the return URL and cancelled the pending order through Stripe’s expiration webhook. Temporary Supabase QA accounts, files and orders were removed; Stripe Sandbox retains its test payment.

Public routes include `/aim-training`, `/team` and `/results`. `/coaching-studio` requires a signed-in account to upload or request a session; `/dashboard` contains customer tickets and orders. Public review filters use feedback from completed orders. Customer case studies and matched before/after recordings still require authentic, consented footage.

The 35-second coaching animations are available in landscape and portrait formats under `public/media/`. They include synthetic English male narration and captions. Generate the narration with `scripts/generate-coaching-voice.ps1`, then render with `node scripts/render-coaching.cjs <path-to-playwright-package>` or add `--portrait`. Chrome and Playwright must be available locally. The current files are about 28–29% smaller than the previous silent versions.

A mobile Stripe Sandbox subscription purchase, retry reuse and signed-event replay passed. A signed-in CS2 order exercised membership pricing, cashback credits and free priority. A real Sandbox renewal invoice was created by resetting the test billing cycle; the deployed webhook updated the renewal date. Immediate cancellation and replay of the original payment event did not restore membership. Test clocks are unavailable with the restricted claimable Sandbox key, so an elapsed-time clock simulation remains untested.

Persistent account notifications cover order changes, coaching bookings and support replies. Optional browser alerts work while the app is open. Transactional email is implemented as a server-only queue and worker, but delivery and its schedule are intentionally unconfigured until a verified sender is available. See [the launch handoff](docs/LAUNCH.md).

## Architecture

The frontend uses React 18, React Router 7, Vite 8, Zod 4 and Vitest 5. The dependency audit for this update reports zero known vulnerabilities. Scoped overrides patch the legacy Tailwind selector parser and older glob/minimatch dependencies; reassess them when updating Tailwind. Unused Lovable development plugins were removed; the existing Supabase integration remains in place.

| Location | Responsibility |
| --- | --- |
| `dist/` | Authored HTML, CSS, JavaScript and media for the landing page |
| `src/` | React 18 and TypeScript marketplace, Tailwind CSS, shadcn/ui and translations |
| `supabase/functions/` | Deno functions for Stripe Checkout, signed webhooks, memberships, account recovery and the service assistant |
| `supabase/functions/_shared/` | Pricing and selection rules shared with the frontend |
| `supabase/migrations/` | PostgreSQL schema, row-level security and transactional order operations |
| `src/test/` and `supabase/tests/` | Vitest frontend checks and isolated database integration tests |

**Project status.** The app builds and runs locally. The automated suite covers pricing, translations, payment retries and order fulfilment. Public-route browser checks covered ten routes at four viewport widths; signed-in checks covered booking, rescheduling, cancellation, notifications, training plans and mobile keyboard navigation. Guest and membership Sandbox payments have passed. Custom SMTP/recovery delivery, permanent hosting, authentic customer stories and production payment acceptance still need completion before public launch. Automated accessibility checks do not replace testing with assistive technology or real devices.

## Local development

Use Node.js 22.12+ (or a current Node 24 release) and npm. Copy .env.example to .env.local and set the public Supabase URL and publishable key for the intended environment. Set VITE_SITE_URL to the public frontend origin for a release build.

    npm ci
    npm run dev

The development server uses port 8175. The landing page is authored in dist, the account and marketplace pages are in src, and the production build output is release. Configure static hosting to serve index.html for application routes.

    npm test
    npm run test:db
    npm run build

Set `VITE_APP_ENV=staging` when using the test backend to label the account and checkout screens. Only the public publishable key belongs in frontend environment variables.

The hosted check `node scripts/check-staging.mjs` requires `CLUTCHVELA_QA_PUBLISHABLE_KEY` and `CLUTCHVELA_QA_SERVICE_KEY` in its process environment. It targets only the dedicated staging project, creates temporary QA identities and removes its records and files afterward. Never use a service-role key in `VITE_` variables or commit it to Git.

The database suite runs the migration chain against an isolated in-memory PostgreSQL engine with local Auth and Storage schema fixtures. It covers payment reservations, credits, webhook replays, membership cancellation, booster assignment and payouts.

## Test environment and release

1. Use a separate Supabase project for acceptance testing. This repository is tested with Supabase CLI 3.5.0; use explicit `--remote=<project-ref>` targets for hosted commands. Configure email auth, confirmation, anonymous sign-ins and manual identity linking. Allow the frontend origin and its auth callback paths in Auth settings. Configure SMTP for confirmation and password recovery.
2. Apply the migration chain to the test project. For an existing project, compare its actual migration history and take a backup before applying pending migrations. Keep the existing backend project reference separate from the test project.
3. Deploy the functions under supabase/functions. Provide SITE_URL, STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET as server secrets. CHECKOUT_ALLOWED_ORIGINS can contain a comma-separated list of exact additional trusted origins for local previews; absent or untrusted Origin headers return to SITE_URL. Use Stripe test mode during acceptance. OWNER_RECOVERY_EMAILS controls staff recovery. LOVABLE_API_KEY and ASSISTANT_MODEL enable AI replies. The homepage guide supplies FAQ answers when the AI service is unavailable.
4. Register the stripe-webhook function as a Stripe destination. Subscribe to checkout.session.completed, checkout.session.expired, checkout.session.async_payment_succeeded, invoice.paid, invoice.payment_failed, customer.subscription.updated and customer.subscription.deleted. Expired sessions release reserved benefits.
5. Exercise email confirmation and password recovery, a guest purchase and email link, a signed-in purchase with discounts, order chat, staff assignment, subscription renewal and cancellation. Check both the Stripe event and the resulting database records.
6. Coordinate the production frontend, migrations and function deployment. The new checkout accepts service selections and creates the order server-side. The legacy frontend inserts orders directly. Finish or expire any old open Stripe sessions and reconcile historical payments before switching versions. Publish release with the final domain and matching Auth redirects.

Support links use the website ticket form and Discord. A confirmed ClutchVela sender address and custom SMTP are still required for email delivery. The Discord invite also has an expiry date.

Before public release, complete the separate staging purchase and email recovery checks above, confirm real payment methods and availability displays, provide approved public social links, and review all public service guarantees against the actual operating process.

