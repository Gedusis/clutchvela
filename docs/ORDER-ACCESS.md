# Order access review

The checks use temporary identities, synthetic orders and the local migrations in PGlite. No production data, payouts or external notifications are involved. The table describes the rules **with** the order access migration installed. Roles are additive. A booster who is also a customer retains access to their own purchases.

| Viewer | Orders, chat and shared files | Game login | Payments and other access |
| --- | --- | --- | --- |
| Signed-out visitor | Public roster and summary for active, verified boosters with a current role. No private orders. | None | No private receipts, support inbox or earnings |
| Customer, including a guest checkout session | Own orders, chat, history and uploads. No progress or status edits. | Own solo order before it ends | Own receipt, tip history and support threads. Can request a tip after completion. |
| Approved booster without this assignment | Limited paid queue for approved regions, including game, ranks, mode, price and order number. No room access. | None | Own earnings. No other customer's receipt, support thread or tip decision. |
| Active, verified assigned booster | Assigned paid and in-progress rooms, progress updates, release and completion. Completed rooms retain history, chat and attachments. | Assigned open, paid or in-progress solo order | Own earnings. Shared order totals exclude the customer's private contact fields and payment identifiers. |
| Released or replaced booster | No further room, file or progress access for the old assignment | None | Own existing earnings only |
| Inactive, unverified or role removed | No booster access to assigned rooms, public listing, claims or updates | None | Own earnings remain readable in the database. The portal itself requires a role. |
| Support role alone | Support inbox and replies. No general order access. | None | No payment controls or region approvals |
| Admin | Order oversight, moderation, assignment, cancellation and completion | Open solo orders before work ends | Receipts, earnings oversight, support, region approvals and tip decisions |

## Rules at transitions

- Assignment alone used to keep some order permissions after a role change. The database now checks current role, active status and verification for booster access. Removing a region affects new claims. Existing assignments are separate.
- A replacement can see earlier order messages and attachments. A cancelled or refunded order remains visible to the buyer and admins. Completed orders remain available to the approved assignee as well.
- Completion, cancellation, refund or closure hides the game login from everyone. The changes do not erase stored credentials. They cannot recall a credential already copied or a file already downloaded. The app requests signed file links for 60 seconds. Previously issued links may remain usable until expiry.
- The room clears displayed credentials when the page is hidden and ignores late reveal results. It checks access on focus, return to the tab and every 30 seconds for visible staff or booster rooms, 60 seconds for customers. A failed check hides the room until retry. Data already displayed may remain onscreen until the next event or check.
- The order payment, booster earnings and tips are separate. The standard 60% calculation, custom payout handling and admin tip decisions are unchanged. Recording earnings does not initiate a transfer.

## Repeat the checks

Run `npm run test:db` for the checkout and order access suites. The order tests use the same schema and row policies as the application, with simulated Auth and Storage tables. Run `npm test -- --maxWorkers=2` for the UI tests. Additional suites in `supabase/tests` cover moderation, admin completion, payment events and holds, tips, alerts and notifications.

For a visual check with test accounts, open a solo order as the assigned booster, reveal the fixture login and switch away. Return and verify that it requires a fresh reveal. Complete another fixture and verify that history is visible but the login is gone. Revoke a booster on an active fixture and confirm the open room closes on the next access check.

This is a local permissions review. It does not verify deployed Supabase grants, actual signed-link expiry, mobile browsers, or third-party services. The remote staging script is separate from the local suite.

## Files

- `supabase/migrations/20261231000155_order_access.sql` updates role policies and order procedures.
- `src/pages/OrderDetail.tsx` controls the room and login display. `src/i18n/dicts/account.ts` explains access in four languages.
- `supabase/tests/order-access.mjs`, `package.json` and `src/test/order-draft.test.tsx` cover role transitions, storage and open tabs.
- `docs/ORDER-ACCESS.md` records this review.
