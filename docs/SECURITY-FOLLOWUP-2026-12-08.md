# Security follow-up — 2026-12-08

## Evidence and scope

Reviewed sampled frames and visible captions from three user-provided short screen recordings, not an audio transcript. Themes visible: rate limiting, reauthentication, row-level security, environment variables and asynchronous work. The videos are reference material, not proof of application security.

## Findings fixed

1. Membership cancellation, membership checkout and owner recovery did not reject non-POST methods. A valid authenticated GET could reach mutation logic. Added early 405 guards, before authentication, database and Stripe calls. OPTIONS remains supported.
2. Checkout, membership checkout and assistant parsed unbounded JSON before validating fields. Added a shared streaming reader with actual UTF-8 byte limits (16 KiB checkout, 2 KiB membership, 24 KiB assistant), a 10-second read deadline, malformed/non-object rejection and stream cancellation. Content-Length alone is not trusted. Response codes: 400/408/413. Existing schema, price recalculation and user ownership checks remain.
3. Owner recovery and membership endpoints could expose raw internal errors. Replaced with generic public failures. Sensitive JSON responses now use Cache-Control: no-store.

## Existing controls checked in source

- Assistant has a service-only atomic database quota of 300 requests per day. This is a shared cost cap, not per-user/IP abuse protection; a single caller could consume it. Do not describe it as a complete rate-limiting system.
- Password changes verify the existing password and pass current_password to Auth. UI checks alone do not prove the deployed Auth policy; no server reauthentication policy change was made.
- Service keys are server environment reads; only .env.example is tracked among environment files. Private-key/Stripe-secret patterns were not found in src/public/dist. This targeted scan is not a full historical credential audit.
- Notification email already uses a server-only queue with per-notification idempotency keys and timeouts. No SMTP provider or scheduler was configured in this pass.
- Existing RLS migrations are present; no claim that all live policies were retested in this pass.

## Validation

- TypeScript app and node checks.
- 206 unit tests, including malformed JSON, UTF-8 byte counts, absent/understated length, stalled streams, and actual endpoint handlers rejecting GET/PUT/DELETE before any privileged dependency executes.
- npm audit: 0 known reported dependency vulnerabilities.
- No real payments, membership cancellations, user-role changes or database migrations executed.

## Deployment state

User explicitly approved the exact deployment after the automatic review rejection. Published all five functions successfully to vcpbytvylxklxhqbcgdq (clutchvela-staging). Hosted checks passed 20 GET/PUT/DELETE/OPTIONS cases across the five endpoints with a public anon credential: rejected mutation methods return 405 and preflight returns 200. No POST, real payment, membership cancellation or role mutation was executed in these hosted checks. Request-body boundaries were exercised in local automated tests; this is not a full end-to-end payment or security audit. Frontend hosted version 24 is unchanged.

## Sources

- https://supabase.com/docs/guides/functions/secrets — service-role secrets stay server-side and bypass RLS.
- https://supabase.com/docs/guides/api/securing-your-api — grants, RLS and privileged-function review are separate requirements.
- https://supabase.com/docs/guides/functions/examples/rate-limiting — server-side request limiting.
