# Checkout feedback and guest lifecycle

Checkout validation now uses persistent inline field errors rather than native browser bubbles or a transient generic toast. Invalid controls expose aria-invalid and an associated description; focus moves to the first invalid field after the error is rendered. Editing that field clears its stale error. The same Zod field limits remain in use and server validation is unchanged.

A failed payment-session request leaves an inline alert beside the payment button, preserves the current form state, and offers selection review, account-benefit recheck and support. Conflicting/expired quotes also offer an explicit reload. Rechecking benefits and reloading never submit payment automatically. A customer-initiated retry after an ordinary connection failure retains the existing idempotency key.

The failure fixture uncovered a separate lifecycle bug: creating a guest's anonymous identity changed the notification-provider key, remounting every routed page while checkout was still pending. The notification shell now remains stable for the signed-out-to-anonymous transition. Registered account changes still reset the subtree, and notification subscriptions/state remain account-scoped. Payment-error focus also waits for role loading to finish when necessary.

Validation: 199 unit/component tests across 38 files passed; application/Vite typecheck and production build passed. Local Chromium and WebKit fixtures cover 26 states across mobile/desktop validation, error focus, contact/notes preservation, duplicate-request protection, explicit reload, and delayed guest-role loading. Browser fixtures returned failed payment responses only; no real checkout sessions or orders were created. Physical iPhone was not tested.
