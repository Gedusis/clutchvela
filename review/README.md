# ClutchVela · Current site review
[Revised site](http://127.0.0.1:8175/) · [Side-by-side comparison](http://127.0.0.1:4286/?page=1&width=1440&mode=0) · [Unchanged local source](http://127.0.0.1:4284/)

Run `node review/serve.cjs` after building the revised application. To preview a prepared package, append its folder name under `.openai/hosted-preview/`. The revised site uses the Discord-approved local address. Older links on ports 4285 and 4289 redirect there. The original comparison on port 4284 uses sample Discord content.

Check the [Discord window](http://127.0.0.1:8175/#community) for **Live** and open a public channel. Run `node review/check-discord.cjs` to verify the real channel and message feed on mobile and desktop. It allows only local reads and the public preview request. The offline checks block the feed.

This pass starts from the full repository's local codex/homepage-v2 at 9d61dbb. It keeps the character artwork, game clips, Accounts catalog, coaching and leveling planners. The earlier codex/home-improvements at 1cf57a3 belongs to a separate demo. Neither that demo nor its full-app-improvements worktree was used as the new production source. No remote, merge or deployment operation was needed.

The revised branch is codex/full-app-improvements-current in the full-app-current worktree. The older local comparison on port 4283 shows the demo. Use 4286 for this review.
## Where to start
1. Compare [the service catalog](http://127.0.0.1:4286/?page=1&width=1440&mode=0). Open the revised site, filter to CS2 and select Online coaching, FACEIT coaching or Account leveling. Each has a dedicated planner. The general request form remains available for custom cases.
2. Check [the mobile calculator](http://127.0.0.1:4286/?page=2&width=390&mode=0). In the live version switch from the €13.70 custom quote to the €11 EU Solo offer. Inspect the new total before selecting an extra. Refresh with an extra selected and remove it to return to the €11 choice.
3. Review [the customer dashboard](http://127.0.0.1:4286/?page=17&width=1440&mode=2) or [the admin inbox](http://127.0.0.1:4286/?page=29&width=1440&mode=2). Restricted views use isolated role fixtures. Live mode keeps the actual access controls.
## Reports
[Page changes](pages.md) · [All 60 findings](findings.md) · [Independent critique](critique.md) · [Technical audit](audit.md) · [Test results](validation.md)

51 findings are complete. F20, F21, F55 and F56 were retired with the free trainer. F12 and F54 were retired with the token shop. Three need business or implementation decisions. No claim has been added to fill these gaps.
| Finding | Decision needed | Current treatment |
|---|---|---|
| F23 | Which purchase covers a standalone clip upload, and when should a player expect feedback? | Show existing paid analysis choices and instructions for sharing a view-only link. |
| F29 | What remedy applies after assignment but before play starts? | Identify that stage and direct the buyer to support with an order reference. |
| F31 | What secure handoff is available if Solo credentials are omitted at checkout, and what event deletes them? | Keep entry optional. Explain access, password rotation and removal requests. No deletion deadline or chat handoff is promised. |

Remaining usability observations include the space taken by the mobile summary, preconfigured links starting at step one, small preview text and loss of typed notes when a changed server quote requires a reload.
## Implementation history
| Commit | Change |
|---|---|
| 482a25b | Refresh current storefront pricing and route every quote to its game planner |
| 0626f9f | Align marketplace navigation, mobile support, consent and translated controls |
| 0a98480 | Compare matching EU Solo offers, preserve the selected quote and refine mobile rank controls |
| f30a1f1 | Keep priced coaching and leveling plans intact through checkout and recovery |
| bd9043a | Separate membership rewards and improve order support, sign-in and guest access |
| 47cfbda | Clarify trust and policy pages and preserve filters and recovery on public profiles |
| cd36cab | Show payout estimates, protect ticket replies and simplify admin order review |
| 722a2de | Refine level typography, coaching artwork fallback and catalog recovery |
| e40428d | Show the full cost of leaving a bundle and preserve the route for timing inquiries |
| 891505c | Connect the keyboard skip link to the Accounts catalog |
| 47bdb24 | Archive the corrected baseline comparison and current site review |
| fe7bc31 | Remove the token shop, reward queue and earning claims while keeping membership credit |
| 8686bf1 | Pause reward accrual and client redemption without changing past balances |

Run `git log --oneline 9d61dbb..HEAD` for the complete history or `git diff --name-only 9d61dbb..HEAD` for the changed files. The token shop was subsequently removed from this branch. A separate local migration pauses new awards and blocks redemption by older clients. Existing balances, ledger rows and prior requests are retained. The migration has only run in a disposable test database. Stripe, authentication, membership pricing and order credit remain unchanged.
## Local reproduction
The existing local server uses the sibling latest-homepage-v2/release for the original and the current worktree's release for the revision. If it has stopped, run `node review/serve.cjs` from full-app-current after both local builds exist. It binds to loopback only. The comparison can be used without live services in Captures mode.

JPEGs and per-view measurements stay local in review/evidence. This folder is ignored by Git. To regenerate with local Chrome and Playwright available on the Node module path, start the comparison server and run these commands from the worktree.

```text
node review/capture.cjs before
node review/capture.cjs after
node review/fixtures.cjs before after
node review/journeys.cjs
node review/check-links.cjs
```
