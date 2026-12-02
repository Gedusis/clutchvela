# ClutchVela

ClutchVela is a full-stack marketplace for Valorant and Counter-Strike 2 ranked services. Players configure a boost, see how each choice affects the price, and follow their order from checkout to completion.

![ClutchVela storefront artwork](public/clutchvela-share.jpg)

## Product walkthrough

- **Storefront** — Switching games changes the hero clip, colour palette and available services. The interactive Discord preview lets visitors explore channels and browse player feedback.
- **Calculator and checkout** — The browser and server share pricing rules for rank ranges, Premier ratings, bundles and game-specific add-ons. Checkout supports accounts and guests.
- **Order fulfilment** — Verified boosters can claim an order, post progress and complete it. Customers can follow the timeline and chat with their booster. Completion records the payout once.
- **Membership and support** — Subscription tiers, referral credits and a token shop sit alongside customer support threads and a staff inbox.

## Architecture

| Location | Responsibility |
| --- | --- |
| `dist/` | Authored HTML, CSS, JavaScript and media for the landing page |
| `src/` | React 18 and TypeScript marketplace, Tailwind CSS, shadcn/ui and translations |
| `supabase/functions/` | Deno functions for Stripe Checkout, signed webhooks, memberships, account recovery and the service assistant |
| `supabase/functions/_shared/` | Pricing and selection rules shared with the frontend |
| `supabase/migrations/` | PostgreSQL schema, row-level security and transactional order operations |
| `src/test/` and `supabase/tests/` | Vitest frontend checks and isolated database integration tests |

**Project status.** The app builds and runs locally. The automated suite covers pricing, translations, payment retries and order fulfilment. Hosted email confirmation and a complete Stripe test-mode purchase still need acceptance testing before launch.

## Local development

Use Node.js 22+ and npm. Copy .env.example to .env.local and set the public Supabase URL and publishable key for the intended environment. Set VITE_SITE_URL to the public frontend origin for a release build.

    npm ci
    npm run dev

The development server uses port 8175. The landing page is authored in dist, the account and marketplace pages are in src, and the production build output is release. Configure static hosting to serve index.html for application routes.

    npm test
    npm run test:db
    npm run build

The database suite runs the migration chain against an isolated in-memory PostgreSQL engine with local Auth and Storage schema fixtures. It covers payment reservations, credits, webhook replays, membership cancellation, booster assignment and payouts.

## Test environment and release

1. Use a separate Supabase project for acceptance testing. Configure email auth, confirmation, anonymous sign-ins and manual identity linking. Allow the frontend origin and its auth callback paths in Auth settings. Configure SMTP for confirmation and password recovery.
2. Apply the migration chain to the test project. For an existing project, compare its actual migration history and take a backup before applying pending migrations. Keep the existing backend project reference separate from the test project.
3. Deploy the functions under supabase/functions. Provide SITE_URL, STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET as server secrets. Use Stripe test mode during acceptance. OWNER_RECOVERY_EMAILS controls staff recovery. LOVABLE_API_KEY and ASSISTANT_MODEL enable AI replies. The homepage guide supplies FAQ answers when the AI service is unavailable.
4. Register the stripe-webhook function as a Stripe destination. Subscribe to checkout.session.completed, checkout.session.expired, checkout.session.async_payment_succeeded, invoice.paid, invoice.payment_failed, customer.subscription.updated and customer.subscription.deleted. Expired sessions release reserved benefits.
5. Exercise email confirmation and password recovery, a guest purchase and email link, a signed-in purchase with discounts, order chat, staff assignment, subscription renewal and cancellation. Check both the Stripe event and the resulting database records.
6. Coordinate the production frontend, migrations and function deployment. The new checkout accepts service selections and creates the order server-side. The legacy frontend inserts orders directly. Finish or expire any old open Stripe sessions and reconcile historical payments before switching versions. Publish release with the final domain and matching Auth redirects.

The configured support mailbox is still ekbservicehelp@gmail.com. Replace it with a confirmed ClutchVela address when available. The homepage Discord invite also has an expiry date.

