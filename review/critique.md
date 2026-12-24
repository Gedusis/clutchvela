Method: dual-agent (A: /root/current_design · B: /root/current_detector)
# ClutchVela design critique · Current site
The rank calculator moved from 27/40 (Acceptable) to 31/40 (Good) across two independent review passes on the current site. The biggest moment of doubt came when the player saw two prices for the same climb. The most useful change was to put the terms and saving beside the choice, then carry that choice to checkout.

[Inspect the calculator](http://127.0.0.1:4286/?page=2&width=390&mode=0)
## Scope and comparison
The source is the current homepage-v2 site at 9d61dbb. The reviewers examined the revised homepage, calculator, checkout and service planners. One reviewer assessed the journey and scored the ten usability heuristics. The other checked the rendered controls and styling independently. Both scores cover the calculator journey. The second review examined commit 722a2de. The last fixes to add-on pricing, preference recovery and timing help came after the 31/40 assessment. No points have been added for those fixes.
The four-point gain measures work between reviews of this branch. The older demo had a different baseline and its free trainer is retired.
## What works
The character illustration and condensed headline set the tone immediately. Red Valorant and orange CS2 accents carry into real game choices, rank badges and maps. Choosing a goal and seeing the exact cost is the strongest moment. The price recap gives a player a way to double-check the selection without hunting through the page.
## Priority issues
1. Price and eligibility. Iron I to Silver I showed €13.70 custom alongside an €11 EU Solo bundle. Players needed the reason for the difference and a way to recover the cheaper choice after trying an extra. The second review found a further issue. An extra labeled +€2.74 raised a selected €11 bundle to €16.44. The final control shows €16.44 before selection and explains the lost €2.70 saving. Priority similarly previews €18.70. A custom order remains a valid choice. The application never silently changes an order to a different product.
2. Service continuity. Eight storefront choices led into a picker that offered five. The revised picker has all eight. The paid planners retain their own selection and price at checkout. Coaching has its own instructions. Solo access guidance appears when choosing how to play.
## Player perspectives
Jordan wants a rank quote and expects to see the same menu twice. Casey needs to check both ranks and the region with one hand. Riley tries an extra and expects the previous bundle choice to survive when the extra is removed. These are fictional review scenarios.
The reviewer marked four of eight cognitive load indicators. Two nine-tier grids, three presets and the multiple CS2 service controls ask for attention at once. The mobile summaries help. Repeating the total reassures the player, although the bottom bar still leaves less room for the next row.
## Second review · What remained at 31/40
The revised contact form, game picker and Solo access guidance helped. The remaining major concern was the difference between an extra’s fee and its impact on a bundle. This is now covered by explicit price assertions. A smaller issue affected the keyboard skip link on Accounts. The target is now present.
## Heuristic scores
| # | Heuristic | First | Second | Evidence at second review |
|---|---|---|---|---|
| 1 | Visibility of system status | 3/4 | 3/4 | Opening details no longer completes all steps. Region and mode buttons still missed step progress. |
| 2 | Match with the real world | 3/4 | 4/4 | Real rank names and clear ownership of play and login access. |
| 3 | Control and freedom | 3/4 | 3/4 | Valid quotes survived reload. Temporarily incompatible bundle preference could be lost on refresh. |
| 4 | Consistency | 2/4 | 3/4 | All eight destinations and rank names matched. Mobile omitted the custom price label. |
| 5 | Error prevention | 2/4 | 2/4 | Invalid goals blocked. Extra prices omitted the lost discount. |
| 6 | Recognition | 3/4 | 4/4 | Ranks, mode and region carried through mobile and checkout. |
| 7 | Efficiency | 3/4 | 3/4 | Presets and keyboard controls worked. Configured links still opened at step one. |
| 8 | Visual simplicity | 2/4 | 3/4 | Grouped billing fields. Two price actions still compete for limited mobile space. |
| 9 | Error recovery | 3/4 | 3/4 | Retry and field focus helped. Refresh after a price change could lose notes. |
| 10 | Help | 3/4 | 3/4 | Early access guidance helped. Custom timing still required a separate support search. |

Checkout moved from 2/4 to 3/4. The homepage, coaching and leveling each held at 3/4. The Accounts recovery state was visible, but live catalog contents were unscored. These impressions are separate from the calculator score.
## All findings
The first review logged 0 blocking, 3 major, 10 minor and 3 polish findings. At the second assessment, R1 remained major, R4–R7, R9 and R10 were minor and R16 was polish. The responses include work after scoring. These R numbers belong to this fresh review. The [original F1–F60 checklist](/findings.md) tracks the project separately.
| ID | Priority | H | Where | Observation | Response |
|---|---|---|---|---|---|
| R1 | P1 | 4,5,8 | Calculator | Two prices, bundle lost on removing an extra | Show terms and savings and keep the explicit choice. After the second review, show full payable totals before adding extras or priority to a bundle. |
| R2 | P1 | 4,7 | Quote picker | Three missing rank services | All eight destinations now match the catalog. |
| R3 | P1 | 2,5 | Mode | Solo account access risk came late | Added guidance near the mode and before credential entry. |
| R4 | P2 | 6,8 | Mobile | The roughly 136px price bar covers part of the next scrollable row | Added mode and region to the summary, then the custom price label. Space remains tight on short screens. |
| R5 | P2 | 1 | Mobile | Opening an editor implied a reviewed step | Opening details no longer marks choices complete. Region and mode now count as explicit choices. |
| R6 | P2 | 3 | Configuration | Refresh lost changes | Reload retains product choices and a temporarily ineligible bundle preference. Checkout receives only the payable selection. |
| R7 | P2 | 7 | Deep links | A configured route opens at step one | Kept the configuration visible for review. A direct jump could help repeat buyers. |
| R8 | P2 | 8 | Checkout | Optional fields separated contact from country | Grouped billing country with contact. |
| R9 | P2 | 9 | Checkout | Reload after a changed server price can lose notes | Product choices recover. Notes still need re-entry. No additional storage of private fields. |
| R10 | P2 | 10 | Custom price | Timing help is distant | Ask about timing opens support with the route, mode and region already supplied. No invented ETA. |
| R11 | P2 | 4 | Coaching | Boosting warning on coaching | Removed the unrelated warning and credential fields. |
| R12 | P2 | 2 | CS2 leveling | Unclear discount and extras | Clarified the game-specific guidance and optional choices. |
| R13 | P3 | 4 | Valorant | Iron 1 versus Iron I | Aligned the route notation. |
| R14 | P3 | 8 | Coaching | Missing remote poster | Added game artwork as a local fallback. |
| R15 | P2 | 7 | Shared controls | Small language, protection, Discord and results links | Increased primary hit areas to 44px. Measured again at five widths. |
| R16 | P3 | 8 | Discord preview | Small simulated interface text | Kept the preview as supporting artwork. The real action is separate. |

## Next review
Measure whether players understand why two products can have different prices. Check a short mobile screen and a changed quote with notes. Check whether repeat buyers want a direct jump to ranks and whether the timing inquiry meets their needs.

## Run notes
The Impeccable target is src-components-calculator-pricecalculator-tsx. The current site has its own file history. The first run had no prior score. The recorded trend is 27 → 31 out of 40. Reviews were archived locally after their respective observations. The file fingerprint reflects the code at archival time. The score reflects the version identified in the review above.
The independent design and technical reviewers used local screenshots and source, with CLI detection and headless Chrome for the technical pass. No additional ignore list or overlay was used for this report. Pixel checks qualified automated contrast warnings. The local comparison servers remain running by request. The temporary report files were removed.
Questions skipped: two priority issues in this critique.
