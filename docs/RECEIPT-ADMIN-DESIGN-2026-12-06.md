# Receipt and admin presentation — 2026-12-06

- Payment confirmation: restrained game-accent receipt surface, one-shot check/ring entrance, reduced-motion alternative, full-width readable summary. Actual paid amount remains EUR regardless of display currency.
- Confirmation still requires paid/in_progress/completed database status. Pending, lookup errors, cancellations and refunds retain recovery views; no client-side payment assumptions.
- Admin: command header and manual refresh, compact responsive metrics before the order workflow, diagnostics below actionable content, hover border feedback. No zero-value metrics during loading or a failed lookup.
- Awaiting-booster metric now counts only paid unassigned orders. Snapshot scope is explicit; paid total excludes pending/cancelled/refunded rows. Not a global revenue analytics claim.
- New admin copy translated in English/French/German/Spanish. Existing management actions, access control and payment backend unchanged.

Validation: app/node TypeScript checks; 199 unit tests; production build; Chrome browser receipt recovery and admin/booster workflows at 390 and 1440 px, including axe accessibility and horizontal-overflow checks. API fixtures only: no live payment or staff mutation. Screenshots inspected. Physical iPhone and a new end-to-end Stripe payment were not tested in this design pass.
