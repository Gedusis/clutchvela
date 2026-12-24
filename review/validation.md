# Verification · Current site
The local release build, app and Node type checks passed. Vitest passed 666 tests across 72 files with two workers. The three retired shop tests were replaced by a membership regression test. ESLint reported 0 errors and 23 existing warnings. The native cache required running the local build and test commands with normal Windows process access. No packages were upgraded.
## Screenshot coverage
| Viewport | Original | Revised | Coverage per build |
|---|---|---|---|
| 390 × 844 | 41 | 41 | 34 routes and 7 role fixtures |
| 768 × 1024 | 41 | 41 | 34 routes and 7 role fixtures |
| 1440 × 900 | 41 | 41 | 34 routes and 7 role fixtures |
| 1920 × 1080 | 41 | 41 | 34 routes and 7 role fixtures |

There are 328 local JPEGs with matching JSON measurements. Each build has 108 public views, 28 signed-out access checks and 28 separate role simulations. The [page list](/pages.md) opens a pair for each page. The viewer can switch between stills, live builds and simulated roles.
No unhandled page error, missing local asset, unexpected console error or horizontal document overflow was recorded in the public and redirect captures. The homepage review carousel intentionally includes items beyond the visible frame. Intentional offline responses are excluded. The separate role captures passed their path and overflow checks.
## User journeys
Fourteen browser scenarios at each of the four widths passed. The 56 runs cover consent and mobile rank editing, Premier inputs and maps, the eight-service menu and Accounts recovery, the five coaching and leveling options through checkout, custom request retry and simulated receipt, a custom quote, the matching bundle, route-specific timing inquiries, add-on help, bundle terms, membership discounts and credit including old reward links, authentication screens, player and review failures, and order support.
The same Iron I to Silver I route reached checkout at €13.70 custom or €11 with the selected EU Solo bundle. The calculator showed €16.44 for a first add-on or €18.70 for priority before leaving the €11 bundle. Removing the extra after refreshing restored the bundle. This is a €2.70 difference on the tested route. Checkout was inspected before payment.
For restricted screens, the offline runner simulated payment status, account, customer dashboard, order detail, booster queue, administration and support inbox. It exercised removal and undo, opening an order, a prefilled support reference, the estimated payout, order filtering and switching between two ticket drafts.
## Local links and additional widths
The link pass found and fixed a missing skip target on the Accounts page. The recheck found zero issues across 26 distinct local destination paths and 50 fragment links collected on public routes. The runner verified all five report dialogs, the 60-row checklist and its three partial matches, all 34 page links and restricted fixture switching. At 360 and 1024 pixels, all 27 public routes also passed the document width check.
## Token shop removal
The application no longer displays token balances, offers a rewards catalog or loads staff redemption requests. The checkout, payment event and payment hold tests passed against an in-memory PostgreSQL database. They verify that purchases and membership events no longer award tokens, client redemption is disabled and historical balances and ledger entries survive. The original comparison still shows the previous shop. No hosted database changes were applied.
## Boundaries
All automated Chrome sessions block remote traffic and sockets. Local responses stand in for submissions, authentication, payment status, role checks and unavailable data. The signed-out shots retain each real access gate. No production write or real transaction was performed. Live preview mode uses the site's configured services. Use captures for a fully offline comparison.
Translation rendering across every language, third-party links and deliveries, actual authentication and payment, assistive technology and every possible transition remain outside these checks.
