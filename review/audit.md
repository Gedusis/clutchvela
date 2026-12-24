# Interface audit · Current site
An independent reviewer used Impeccable audit and detect on the storefront and calculator, with source checks on the page components, navigation, bundle, footer and landing files. The browser checks used local Chrome with essential consent and reduced motion. Remote resources were blocked. These counts describe the review before the final fixes.
## Signals
| Sample | Warnings | Advisories |
|---|---|---|
| Source files | 16 | 2 |
| Home at 390 × 844 | 9 | 2 |
| Home at 1440 × 900 | 15 | 3 |
| Calculator at 390 × 844 | 13 | 1 |
| Calculator at 1440 × 900 | 16 | 1 |

Several signals repeat across breakpoints. The static scan could not resolve some linked tokens in the landing files. Nested surfaces and gradients were inspected in context. No mechanical blocker or major defect was confirmed in that sample. The separate usability review identified three major issues.
## What the reviewer checked
The first 14 controls on each sampled page were checked for hover and focus. No page-level horizontal overflow, local console error or script failure was observed in the sample.
Sampled action contrast was approximately 5.6 and 5.9 to one. Labels measured about 5.7 to 8.9 to one. The Discord join actions measured about 5.1 and 4.9 to one. Pixel samples did not confirm the detector's suspected low contrast on gradients. These spot checks do not certify every frame or state.
The locale control measured 36 × 32, the protection link 87 × 19, the Discord link 137 × 21 and the results action 230 × 37. The second review measured the revised controls at widths of 360, 390, 768, 1024 and 1440 pixels. Locale was 44 × 44 on the two phones and 66 × 44 elsewhere. The protection, Discord and results controls measured approximately 87 × 44, 137 × 44 and 230 × 44 throughout. No overlap or horizontal overflow was observed. The 9–10px text inside the illustrated Discord preview is still small. The separate action remains readable.
## Work applied
Adapt and layout addressed the mobile calculator, checkout and navigation. Clarify and distill addressed price differences, account access, membership and service selection. Harden covered invalid inputs, route recovery, failure states and unsent drafts. Typeset and polish addressed the leveling title, rank notation, touch areas and local imagery.
## Limits
No real account, payment, live inventory, external video playback, screen reader or real-user traffic was used in this audit. For the larger route and interaction pass, see [test results](/validation.md).
