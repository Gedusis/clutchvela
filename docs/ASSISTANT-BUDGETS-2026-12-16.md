# Assistant budgets — 2026-12-16

The AI fallback previously had only a shared 300-request daily quota. A caller could consume it in a burst. The new server-controlled database budget adds:

- 6 accepted AI requests per minute across the application.
- 60 accepted AI requests per day shared by guests, anonymous identities and unconfirmed accounts.
- 20 accepted AI requests per day per server-verified, email-confirmed registered account.
- The existing overall 300/day cap remains.

Budget decisions are serialized with a PostgreSQL advisory transaction lock. Denied requests do not consume other counters. New tables have RLS enabled, no client grants/policies, and the budget function is executable only by service_role. Caller-supplied actor IDs are ignored. The Edge function verifies a session with Auth before assigning a registered user's budget. No IP addresses are stored. No anonymous Auth identity is created just to chat.

The local service guide is unchanged and remains the primary answer path. AI failures, unavailable configuration and budget denial continue to use existing guide/support fallback. A 429 does not call the paid provider. Anonymous identities cannot gain separate buckets by rotating IDs. This is cost/burst protection, not a complete DDoS or account-farm defense; the shared guest pool can still be exhausted deliberately. Per-minute protection also does not prevent Edge invocation charges.

Validation: app/node typecheck; 211 unit tests; 9 isolated PGlite budget/concurrency/permission cases; complete database migration regression suite. Function tests cover forged actor IDs, invalid sessions, anonymous/unconfirmed identities, registered accounts and rejected-budget provider bypass.

Published migration 20261216000100_assistant_budget.sql and service-assistant to vcpbytvylxklxhqbcgdq (clutchvela-staging). Dry-run confirmed exactly one new migration. Five hosted checks confirmed public table/RPC denial plus GET/OPTIONS handling. No paid AI request, Stripe payment, membership cancellation or customer data mutation was performed in hosted verification. No frontend assets changed; Sites version 24 remains current.
