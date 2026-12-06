# Mobile payment artwork and order workflow

## Payment artwork

Payment logos in the homepage and its footer now use HTML images with native lazy loading. The previous SVG image IntersectionObserver dependency has been removed. CSS crops preserve the supplied artwork. A failed asset leaves its method name visible, including when WebKit reports failure before the page script attaches its error listener.

`scripts/check-payment-artwork.mjs` verifies ten raster logos across the two payment groups, successful decoding, overflow and runtime errors in Chromium and WebKit at 390 and 1440 pixels. It also blocks the PayPal asset and verifies the readable fallback. All four engine/viewport combinations passed. WebKit screenshots were inspected; this is not a physical iPhone test or a claim that every reported phone issue is resolved. No new load-time or transfer-saving percentage is claimed; the older SVG deferral benchmark describes an earlier implementation.

## Staff workflow

- The administrator queue separates paid/unassigned orders, assigned active work, and assigned work past its recorded estimate. Pending/unpaid and completed orders do not count as active work. Priority orders sort first, then oldest orders; overdue orders sort by ETA.
- The booster portal prioritizes available priority orders and separates active, overdue and completed assigned orders. Failed reads offer retry. Failed claims release their controls and display a persistent inline error; no claim or payment is automatically repeated.
- Support has three localized reply templates for payments, coaching and progress. Insertion appends to the editable per-ticket draft, preserves line breaks and never sends automatically. The 2,000-character limit still applies.

## Customer workflow

An owned order displays its next step from the authorized database state: payment confirmation check, waiting for assignment, active work, an elapsed estimate, completion/review, or closure. Pending payment links only to the existing read-only confirmation page, not another payment. Estimate status refreshes once per minute. Staff viewing someone else's order do not receive customer-specific instructions.

## Verification

145 unit/component tests across 29 files passed; TypeScript/build passed. Populated administrator and booster queues passed at 390/1440 pixels, including a failed claim and released controls. Support insertion/inbox checks passed at both widths. Existing checkout/order recovery checks passed 16 states, targeted checkout/admin checks passed ten states, and 52 public route/viewport checks passed without runtime, automated accessibility or horizontal overflow findings. Fixtures made no real claims, payments or outgoing messages. Changed-file lint has no errors and retains the existing booster load-effect dependency warning.

This batch changes frontend behavior and artwork only; database permissions and production payment/email configuration remain unchanged.
