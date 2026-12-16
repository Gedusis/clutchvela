# Product page — staged refinement

## Inventory and boundaries

Relevant components: src/pages/Index.tsx (configure composition), components/calculator/PriceCalculator.tsx, sections/Bundles.tsx and bundles.css, sections/Header.tsx, ui/Button/Popover/Switch, sections/PageShell.tsx, Auth.tsx and ResetPassword.tsx. Locale copy lives in i18n/dicts/checkout.ts and marketing.ts. Pricing is re-exported from supabase/functions/_shared/pricing.ts and is unchanged.

Shared React tokens: HSL background/foreground/card/popover/border/input/ring; game-aware primary/accent; muted/success; --radius, --shadow-card, --glow-primary and --transition-smooth. Inter body and existing bold display fonts remain. Landing motion reference is commit 5d0eac3: 1100ms, cubic-bezier(.2,.6,.2,1), 220ms stagger; ordinary blocks rise 68px and cards enter from alternating sides (88px desktop, 38px mobile). Landing files are unchanged in this step.

## Step 1 completed: labels, wording, unavailable ranks and shared page reveals

- PriceCalculator.tsx: selected game/service identification in all eight purchasable combinations; CS2 Premier placements no longer says Valorant. Desired-rank buttons remain disabled, with localized title/description and a visible explanatory hint; disabled Valorant buttons use a dashed, desaturated state.
- i18n/dicts/checkout.ts: CS2 placement text and rank hint in all four languages.
- i18n/dicts/marketing.ts: "Rank bundles for less"; neutral bundle badge in all languages instead of an unsupported limited-availability claim. Existing singular bundle CTA was already correct.
- New components/PageReveals.tsx and page-reveals.css, registered in App.tsx: shared progressive block/card reveals on React routes. IntersectionObserver + native Web Animations, no new dependencies. Handles lazy route content and SPA navigation, stops moving a focused form, respects reduced motion and hash targets, cancels/disconnects on navigation. Content remains visible if animation APIs are unavailable. Clips horizontal reveal travel without a scrolling wrapper.
- Auth.tsx and ResetPassword.tsx: semantic main landmarks allow these forms to share the same reveal behavior.
- Tests: calculator-labels.test.tsx covers all eight purchasable game/service combinations and the unavailable-rank explanation. scripts/check-page-reveals.mjs verifies real browser motion and reduced motion.

Validation: app and Node typecheck; production build; all 225 tests across 42 files passed. Real-motion checks: 24 public route/viewport combinations at 360/768/1024/1440, with no browser errors or horizontal overflow. Separate check confirmed focusing stops reveal, typed values remain, reset-password participates and SPA navigation reattaches reveals. Existing 52-case public-route audit had no automated accessibility violations, browser errors or overflow. Browser-secret scan: 406 files, zero findings. No checkout/payment was submitted.

What to review: CS2 Premier placements summary; switching Valorant/CS2 services; disabled Desired Iron I hint; bundle title; scroll down configure, membership, contact, aim-training and account forms to see the landing-style entrance. Reduced-motion mode must show content without these effects.

## Next stages (not implemented in this step)

2. Layout, navbar and mobile sticky order summary.
3. Grouped rank selectors and popular routes.
4. Accessible map dropdowns, segmented controls, add-on cards.
5. Itemized summary, honest availability, help/trust strip.
6. Bundle styling, customize links and a fresh calculator/bundle price comparison.

No pricing, backend APIs, checkout flow or routes changed. No live availability/start-time claims added. Protected dashboard/admin content uses the shared behavior, but this pass did not sign into real accounts or exercise staff actions.
