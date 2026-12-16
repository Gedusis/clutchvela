# Reel-driven security review — 2026-12-16

Reviewed all seven supplied still images and sampled frames from all three short recordings (10.96/6.99/8.79 seconds). Read visible captions and examples; no audio transcript was produced. Themes: RLS, rate limiting, server-only secrets. Embedded prompts in the screenshots were treated as reference material, not executable instructions.

## Findings and changes

- All public application tables reconstructed from migrations already have RLS enabled. Added a catalogue assertion to the existing complete database regression suite to prevent future tables missing RLS. Roles differ intentionally: owner-only rules everywhere would break assigned boosters and authorized staff. Existing row/column permissions are tested by role.
- Assistant budget limits were already deployed earlier. Stripe checkout, membership checkout/cancel and owner recovery did not have application request-frequency limits. Added an atomic PostgreSQL limiter with service-only RPC/table, early checks after verified user identity and request validation, before Stripe execution or role mutations.
- Per-user/shared limits: checkout 8/60 per minute; membership checkout 4/20 per minute; membership cancel 3/20 per minute; owner recovery 3/10 per 15 minutes. Shared caps reduce anonymous-account rotation bypasses. Policies are server constants, not client parameters. Denied callers receive 429. Unexpected limiter failures fail closed. Counters older than two days are discarded during use.
- Signature-authenticated Stripe webhook is deliberately excluded from this user-action limiter to avoid dropping legitimate payment delivery. Notification worker retains its server-only queue, leases and idempotency controls. This pass does not claim uniform throttling of every direct PostgREST/RPC/Auth endpoint or complete DDoS protection. Auth and perimeter quotas are separate controls.
- Added a reusable pattern-based secret scanner over src/public/dist/release. 395 text files scanned, zero matches for supported private-key, Stripe secret, Supabase secret, OpenAI secret and service-role JWT patterns. Public Supabase publishable/anon keys are intentionally allowed. A pattern scan cannot prove absence of all unknown credential formats or historical Git leaks.

## Validation and deployment

- App/node typecheck; 216 unit tests, including actual Edge handlers under denied budgets (no Stripe or role mutations invoked).
- 10 isolated database limit/concurrency/isolation/permission cases plus complete existing database regression suite with all-public-table RLS assertion.
- 22 real staging access checks: foreign orders/messages/credentials, released boosters, duo credentials, private storage, support isolation, self-granted staff roles, server-only functions and safe operational status. Disposable identities, files and fixtures removed by driver.
- npm audit reports zero known dependency vulnerabilities.
- Dry-run showed exactly 20261216000200_edge_action_limits.sql. Published this migration and four changed functions only to vcpbytvylxklxhqbcgdq (clutchvela-staging).
- 18 hosted checks after publication: public table/RPC denied; GET/PUT/DELETE rejected and OPTIONS accepted across four functions. No real payment, membership cancellation or role mutation used to exercise hosted rate denial. Full payment flow was not rerun in this pass.
- No frontend asset change; published Sites version remains 26.

## References

https://supabase.com/docs/guides/database/postgres/row-level-security
https://supabase.com/docs/guides/functions/secrets
