# Refunds and disputes for ClutchVela boost orders

## Decisions for the owner

These are proposed defaults. No policy is active yet. Scope covers one-time boost payments only. Membership invoices follow a separate flow.

| Decision | Recommended default and consequence | Other options and consequences |
|---|---|---|
| Full successful refund | Cancel remaining work immediately, revoke work access and preserve completed history. No further delivery. | Pause for manual closure keeps a queue of unresolved orders. Continuing delivers work without payment. |
| Partial successful refund | Pause unfinished work until support agrees the remaining scope with the buyer and records a resume or cancellation. | Keep running for agreed goodwill discounts to avoid delay, at lower margin. Cancel to stop costs, but support must resolve the retained payment. |
| Purchase tokens and member cashback | Reverse proportionally. Record spent shortfalls as separate debt in the same unit, offset from future rewards. Spendable amounts stay nonnegative. | Holding alone delays recovery. Forgiving spent rewards costs the platform. A negative wallet is simpler but changes checkout assumptions. |
| Buyer store credit used as payment | Restore proportionally to the same wallet on successful refunds, never as cash. On a lost dispute hold restoration for review to avoid double compensation. | Restore all on a partial refund and risk excess compensation, or retain until full refund and delay value to the buyer. |
| Referral credit | Reverse the original recipient's proportional reward, offset spent amounts against future referral rewards. Notify privately. | Hold until review for fewer immediate adjustments, or absorb the loss to protect the referrer. |
| Booster earnings | Hold unpaid earnings while unresolved. Reduce pending amounts proportionally on final loss. For paid amounts preserve payout history and record a recovery for finance approval before any future offset. | Absorb losses to protect staff income, or apply an automatic negative balance for faster recovery only under agreed payout terms. Never debit a bank account automatically. |
| Open dispute | Stop work and hold payout and related rewards immediately. A win releases only that dispute's hold. A loss uses the full or partial loss policy. | Continue work with a payout hold and risk unpaid effort. Continuing payouts adds recovery risk. |
| Notifications | Notify buyer of work and refund changes, assigned booster of work and payout changes, support and finance of disputes, failures and exceptions, and referrer only of their own balance change. | Staff-only reduces messages but leaves users unaware. Broadcasting case details exposes private information. |

## Current behavior in ten lines

1. The webhook verifies Stripe events and handles completed, asynchronous success and expired Checkout sessions for boosts.
2. Unpaid completions and asynchronous failures do not settle. Failure alone does not release a reservation.
3. Reservation creates a pending order, spends credits and may consume a friend code and membership priority.
4. Settlement locks the order, validates session, buyer, EUR and rounded total, and skips orders outside pending.
5. Expiry cancels, restores credits, releases the code, conditionally restores same-period priority and deletes private credentials.
6. Payment requires an intent, records paid status and history, and awards 10% of the EUR total as tokens rounded to two decimals.
7. Claim moves paid to in_progress. Release returns it to paid. Staff cancellation via record_order_status requires admin.
8. Completion records one pending earning per order at the payout override or 70% of the total and writes completion history.
9. Completion calls member cashback and referral credit, which can add credit ledger entries for the buyer and referrer respectively.
10. The order enum includes refunded, but P3 identifies no boost webhook reconciliation for refunds, disputes or their downstream balances.

Evidence in the repository at 844b5f1

- supabase/functions/stripe-webhook/index.ts (event routing), supabase/tests/payment-events.mjs (unpaid and failure expectations).
- Under supabase/migrations, prefixes 20261202000100 (reserve_checkout and settle_checkout), 20261202000500 (claim, release and complete_order_with_payout), 20261204000200 (record_order_status), 20260421105455 (order_status).
- Prefixes 20260618154915 (award_tokens), 20261202000300 (redeem_tokens), 20260618153035 (spend_credits), 20260506083858 (cashback), 20260503214647 (award_referral_credit), 20260430045031 (booster_earnings). src/components/BoosterEarnings.tsx totals pending and paid separately.

## Proposed state model

Keep orders.status as the work history. Add independent financial state and holds so a completed order can also be refunded and a partial refund can coexist with a dispute. Never rewrite a completed order as unfinished. A local cancellation is not proof of money returned.

```text
Work       pending -> paid -> in_progress -> completed
              |         ^         |
              |         +--release+
              +-> cancelled <- full reversal of active work
Gate       active -> held -> resume previous work only when all holds clear
                          -> cancel remaining work on full reversal
Cash       awaiting -> captured -> partially_refunded -> refunded
                          +----------------------------> refunded
Dispute    none -> open -> won  (remove this hold)
                       -> lost (book confirmed loss, retain loss history)
```

Derive the display state from these dimensions. Show disputed while open, then show any lost amount separately from actual cash refunds. Keep the underlying cash state on a dispute win. Never call the refund API in response to a dispute loss.

### Event handling

Verify the raw signed body as today. Match Stripe account, test/live mode, charge and PaymentIntent to one settled boost. Check currency and captured amount against the immutable payment record. Resolve missing links server-side before posting. Quarantine ambiguous, mismatched or early events for retry and exclude subscription payments. Confirm event names and payload fields against the deployed Stripe API version before enabling delivery.

| Event | Proposed effect |
|---|---|
| checkout.session.completed / checkout.session.async_payment_succeeded | Keep paid-only settlement. Persist capture references and retry unmatched adjustments. |
| checkout.session.expired / checkout.session.async_payment_failed | Keep expiry cleanup. For failure first confirm final unpaid state and no viable retry, then release the pending reservation once with a distinct failure reason. Late payment after cancellation goes to review. |
| refund.created / refund.updated | Upsert by refund ID. Pending or requires_action holds payout and pauses affected work without posting money. Succeeded contributes once to the cumulative total even if first seen at creation. Apply full or partial policy. |
| refund.failed or canceled/failed refund status | Remove that pending hold, alert support and leave confirmed refunds intact. If a previously booked success is contradicted, reconcile the authoritative balance and post a compensating delta after review. |
| charge.refunded | Refresh all refunds for the charge, including paginated results. Compare with charge totals. Never add the charge total to individual refunds. Hold discrepancies for review. |
| charge.dispute.created / charge.dispute.updated | Upsert by dispute ID, track evidence deadline and disputed principal. Open cases hold work, rewards and payout. Route terminal snapshots through the same close logic. |
| charge.dispute.closed with won | Remove this case's hold. Resume eligible work only if no other holds or cancellation exist. Never re-award rewards. |
| charge.dispute.closed with lost | Post confirmed unrecovered principal once. Cancel remaining work on full loss, pause for review on partial loss. Record fees separately. |
| Other dispute outcomes, conflicting or stale events | Refresh the canonical object. Keep unresolved cases held and alert finance. A late creation event cannot reopen a resolved case on its own. |

## Database and exactly-once adjustments

Proposed names below are new unless identified as existing. Keep financial tables private with RLS, no client writes and service-only processing. Expose sanitized user-specific summaries separately.

1. Add stripe_event_inbox with primary key (account, livemode, event_id), object ID, type, received time, processing state, attempts and next retry. Store minimal facts, no raw payload. Acknowledge only after durable receipt. Return a retryable failure on storage error. A duplicate receipt must leave unfinished work eligible for retry.
2. Add order_payments with unique scoped intent and charge IDs, unique order ID for this single-capture flow, immutable captured cents and currency, refund cents, lost cents, cash state and revision. Backfill verified references only. Flag multiple captures or missing links. Add stripe_refunds and stripe_disputes keyed by scoped object ID with principal, status and last verified snapshot. Add order_holds keyed by order, reason and source ID, with release time and actor.
3. Claim inbox rows with a recoverable lease. Fetch authoritative snapshots outside SQL locks. Serialize per payment and reject stale revisions, refetching on races. In one transaction lock the inbox row, order, payment, affected profiles in UUID order, then related earnings and ledger records. Use the same lock order for completion, redemption and payout paths. Recheck ownership, currency, amounts and state under lock. Never let a browser supply a reversal amount.
4. Compute desired cumulative adjustments from distinct confirmed objects. Compare against already posted totals. Only a changed financial target advances the payment revision. Write immutable adjustment lines unique by (order_id, revision, component, beneficiary), linked to the source objects and original entries. Distinct event IDs reporting the same outcome produce zero delta. Roll back balances, history, outbox and processed marker together on failure. Retry transient errors, quarantine inconsistencies.
5. Link signed token_ledger and credit_ledger entries to adjustment lines via unique adjustment IDs. Use separate reasons for token reversal, credit restoration, cashback reversal and referral reversal. Update profile balances and referral_credits_earned atomically. Preserve original referrals and cashback awards, expose net values through adjustment totals, and keep original award guards in place. Record spent shortfalls in a recovery ledger without charging the wallet twice.
6. Add booster_earning_adjustments and a net payable view showing original, held, reversed, paid and recoverable amounts. Preserve paid_at and original net_amount. Serialize payout approval against holds. If a transfer is already in flight, reconcile its outcome before classifying a recovery. Keep an explicit finance decision for offsets or write-offs.
7. Enforce holds in available_boosts, claim, release, progress writes, status changes, credential access, completion and payout. Protect direct table writes too. If partial reversal precedes completion, compute completion awards and earnings net of the confirmed reduction in the same transaction. Do not reverse awards that never existed. On full cancellation remove credentials. Keep redeemed discounts consumed by default and restore unused membership priority only after approved full cancellation in the same eligible period.
8. Append order_status_events only on real work changes and separate financial history for adjustments. Queue notifications with a unique key per transition, recipient and channel in the same transaction. Deliver after commit with retry and provider deduplication where available. Never expose dispute evidence or other users' balances.

### Amount rules and example

Use integer EUR cents and hundredths of a token. Let C be original captured cents after discounts and applied credits. Let R be successful cash refunds and L confirmed lost principal excluding any overlap with R. Verify overlap from provider balance records, never assume two reports represent separate losses. Freeze uncertain overlap, zero capture, mixed currency or totals above C for finance review. Never prorate dispute fees.

For each original award A, target reversal = round(A * (R + L) / C) using exact numeric arithmetic. Post target minus prior cumulative reversal. For applied store credit use R alone until any loss restoration is approved. A full reversal exhausts the original award exactly. Use original recipients and recorded amounts, including custom payouts. Never recompute historical awards using today's membership tier.

Example for a EUR 20 capture plus EUR 5 wallet spend and 2 tokens earned. A EUR 5 refund restores EUR 1.25 in credit and reverses 0.50 tokens. A second EUR 15 refund restores only EUR 3.75 more and reverses the remaining 1.50 tokens. A duplicate charge notification changes nothing.

## Reconciliation report

Create a restricted finance view from the query below. The proposed stripe_payment_snapshot is an independent scheduled Stripe import, one row per scoped successful boost intent, including order reference, captured cents, currency, successful refund cents, confirmed non-overlapping lost cents and open dispute flag. Paginate, reconcile late changes, and require a complete fresh import covering the same account, mode and period as the internal data. Never infer provider totals solely from the webhook tables. Run separately per environment.

```sql
WITH internal AS (
  SELECT o.id AS order_id, o.status AS work, o.stripe_payment_intent_id AS intent,
         round(o.total_price * 100)::bigint AS expected,
         p.captured_cents, p.currency, p.refund_cents, p.lost_cents, p.cash_state,
         EXISTS (SELECT 1 FROM order_holds h WHERE h.order_id = o.id
                 AND h.reason = 'dispute' AND h.released_at IS NULL) AS held
  FROM public.orders o
  LEFT JOIN order_payments p ON p.order_id = o.id
  WHERE o.stripe_payment_intent_id IS NOT NULL
     OR (o.checkout_selection IS NOT NULL AND o.paid_at IS NOT NULL)
)
SELECT s.intent AS stripe_intent, i.intent AS internal_intent,
       s.order_id AS stripe_order, i.order_id, i.work, i.cash_state,
       s.captured_cents AS stripe_paid, i.expected, i.captured_cents,
       s.refund_cents AS stripe_refunds, i.refund_cents,
       s.lost_cents AS stripe_losses, i.lost_cents, s.open_dispute, i.held
FROM stripe_payment_snapshot s
FULL OUTER JOIN internal i ON i.intent = s.intent
WHERE s.intent IS NULL OR i.order_id IS NULL
   OR s.order_id IS DISTINCT FROM i.order_id
   OR s.currency IS DISTINCT FROM 'eur' OR s.currency IS DISTINCT FROM i.currency
   OR s.captured_cents IS DISTINCT FROM i.expected
   OR s.captured_cents IS DISTINCT FROM i.captured_cents
   OR s.refund_cents IS DISTINCT FROM i.refund_cents
   OR s.lost_cents IS DISTINCT FROM i.lost_cents
   OR s.open_dispute IS DISTINCT FROM i.held
   OR i.cash_state IS DISTINCT FROM CASE
        WHEN s.refund_cents = s.captured_cents THEN 'refunded'
        WHEN s.refund_cents > 0 THEN 'partially_refunded' ELSE 'captured' END
   OR i.work = 'pending'
   OR (i.work IN ('paid','in_progress')
       AND s.refund_cents + s.lost_cents >= s.captured_cents)
   OR (i.work IN ('cancelled','refunded')
       AND s.refund_cents + s.lost_cents < s.captured_cents);
```

Treat rows as exceptions for review, never automatic refund instructions. Also report unmatched inbox items, stale imports, overdue holds and differences between target and posted adjustments by beneficiary. Finance should resolve each with a reason and a fresh comparison.

## Test plan

- Mock signed events offline. Cover invalid signatures, wrong environment, subscription exclusion, unmatched intents, early refund before settlement, unpaid failure then expiry, and delayed paid confirmation. Assert no unauthorized balance changes.
- Run database fixtures for pending, paid, assigned, completed and cancelled orders. Cover partial then full, two partial refunds in reverse order, failed pending refund, duplicate event IDs, distinct events for one refund, and charge summaries before individual events. Assert exact ledger totals, work state and notification counts.
- Exercise won and lost disputes, multiple simultaneous holds, conflicting snapshots and refund overlap. Verify a win cannot undo a refund. Check unpaid, in-flight and already paid booster earnings, payout override, spent tokens, spent referral credit, missing rewards and changed membership periods.
- Race completion, payout, redemption and two workers in separate transactions. Inject failure between ledger and completion marker, then replay. Assert no duplicate money, history or outbox rows. Verify held orders cannot be claimed or progressed through direct writes.
- Check one-cent rounding, the EUR 20 example and zero-capture quarantine. Seed missing payments on both sides, stale snapshots and each state mismatch. Expect only intended report exceptions and deny ordinary users access.

## Implementation prompts in order

1. Record approved policy choices and turn the example and event table into offline acceptance fixtures. Leave production behavior unchanged.
2. Add private inbox, payment, refund, dispute, hold and adjustment tables with uniqueness, RLS and rollback tests. Produce a dry-run backfill exception report.
3. Extend verified webhook intake and add a retryable worker with mocked provider snapshots. Keep financial writes disabled and isolate memberships.
4. Implement the locked cumulative adjustment procedure for tokens, credits, cashback and referrals. Test retries, rounding and shortfalls.
5. Enforce work holds and adjust completion and booster payout calculations. Add concurrent claim, completion and payout tests.
6. Add deduplicated notifications and role-specific financial summaries. Test privacy and retry behavior.
7. Build the independent import and reconciliation view. Compare historical transactions in read-only mode and resolve unexplained differences.
8. Validate event subscriptions and payloads in Stripe test mode, then enable processing gradually after finance approval. If discrepancies appear, pause the worker, retain intake and holds, reconcile and replay before resuming.
