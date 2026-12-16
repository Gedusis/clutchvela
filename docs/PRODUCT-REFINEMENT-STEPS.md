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

2. Layout, navbar and mobile sticky order summary — completed below.
3. Grouped rank selectors and quick routes — completed below.
4. Accessible map dropdowns, segmented controls, add-on cards — completed below.
5. Itemized summary, honest availability, help/trust strip.
6. Bundle styling, customize links and a fresh calculator/bundle price comparison.

No pricing, backend APIs, checkout flow or routes changed. No live availability/start-time claims added. Protected dashboard/admin content uses the shared behavior, but this pass did not sign into real accounts or exercise staff actions.

## Step 2 completed: layout, product navigation and sticky review

- ProductNavigation.tsx / product-navigation.css, Header.tsx and pages/Index.tsx: product-only navigation variant with the landing logo treatment and Services/Why/Reviews/FAQ links, compact translucent scrolled header, existing Discord invite, quieter locale/account controls and a mobile menu. Existing authenticated account, role-specific destinations and sign-out handling are reused. Other pages keep their existing Header variant. TradeShield is a quiet link beside the intro status.
- PriceCalculator.tsx, BoostStepHeading.tsx and product-layout.css: 1200px, 12-column desktop layout with separate numbered game/service/goal/options/review sections. Step links expose current interaction and a small progress line. Choosing a service focuses the goal step, with reduced-motion-aware scrolling. All sections stay available; this is not a gated wizard.
- useStickySummary.ts: desktop sidebar stays 96px from the top. Available height accounts for its initial position below the intro. Details scroll within the card while total and checkout stay visible.
- Mobile uses the same summary content, selection state and checkout action in a body portal, preventing entrance transforms from moving the fixed dock. The details region has an accessible toggle, initial focus and Escape focus return. Dock height reserves page space; safe-area padding and existing compact-keyboard viewport signals are respected.
- SupportChat.tsx: added a stable launcher class for product-only dock clearance. Chat and its launcher sit above checkout rather than covering it.
- productFlow.ts / translations.ts: navigation and step copy in all four existing languages. Colors, spacing, radii, fonts and shadows reuse existing tokens. No new dependencies.
- PageReveals.tsx: a container marker lets the four new step cards keep independent entrance animations. Original duration/easing remain. Landing source/style files are unchanged.
- calculator-labels.test.tsx now checks mobile total updates, detail dismissal/focus return and the existing Premier minimum guard. check-product-layout.mjs covers five widths; the prior reveal driver now opens the mobile detail region before inspecting it.

Validation: app/Node typechecks and production build passed; 227 tests across 42 files passed. Fifteen product/game/viewport states at 360/768/1024/1440/1920 had no browser errors, horizontal overflow, clipped step cards or automated WCAG A/AA violations. Verified desktop sticky position and initial checkout visibility, shared mobile totals, details toggle, Escape, launcher separation and Services menus. Separate browser checks confirmed real Services navigation; exact game/service/ranks/map/region/Duo/priority checkout parameters; dock cleanup after navigation; German header fit at 360/1440; state retained across responsive breakpoint changes; goal-step focus/progress; and compact-keyboard hiding. The 24-state motion regression and 52-state public-route audit passed. Browser secret scan: 413 files, no findings. No payment submitted. Pricing rules, server/API code and Checkout.tsx are unchanged.

Review: /configure for both games. Scroll desktop to inspect the sidebar; on mobile use View details, change Solo/Duo, then dismiss with Escape. Open Services via the mobile menu and check currency/account controls. Rank selector replacement, add-on controls, availability copy and further bundle polish remain for steps 3–6. Physical iPhone safe-area/keyboard behavior still needs device testing; current checks use Chromium and the existing viewport signal.

## Step 3 completed: tier/division rank selectors and quick routes

- New RankTierPicker.tsx / rank-tier-picker.css: shared, fully visible tier grid plus a separate division control, replacing the scrolling Valorant grids and CS2 rank popups. Used by Valorant rank/win boost, CS2 Competitive and Wingman. Existing images, ladder order and original pricing indices are preserved. CS2 families retain full selected rank names and official existing emblem assets. Current/desired choices have distinct neutral/accent states, a checkmark, disabled hints and keyboard arrow/Home/End navigation with roving focus. Radiant is kept as a single rank rather than inventing divisions.
- PriceCalculator.tsx: quick routes fill both current/desired ranks or Premier numeric ratings without changing region, mode, add-ons or priority. Copy explicitly says standard calculator pricing applies; these are not discounted bundle checkouts or unsupported popularity claims. The existing Premier numeric inputs remain.
- RankRangeSummary (same shared component file) displays endpoint emblems and the division count. Premier shows numeric CS Rating distance. Full rank journey is still available in an expandable, wrapping list, with no horizontal scrolling rail.
- rankPicker.ts / translations.ts: new copy in all four existing languages; Premier number formatting follows the selected app language.
- index.css: removed obsolete .rank-grid rules only. No landing animation, navigation, backend/API or shared price-function changes.
- Input validation fix: one shared desktop/mobile guard now blocks non-increasing discrete ranges and invalid Premier target ranges, even when a priority fee takes the displayed total above the minimum purchase. This aligns the calculator with existing server selection validation; it does not change price calculation or the valid checkout path.
- Tests/scripts: rank-tier-picker.test.tsx covers original ladder indices, keyboard navigation and unavailable targets; calculator-labels.test.tsx covers quick-route pricing, CS2 binding, rating fields and priority-only invalid ranges. check-rank-selectors.mjs checks real browser layouts, keyboard behavior and image loading; the prior reveal test opens the Iron tier before checking its unavailable division.

Validation: app and Node typechecks; production build; all 237 tests across 43 files passed. Twenty-five rank/game/viewport states at 360/768/1024/1440/1920 had no browser errors, clipped or internally scrolling rank selectors, missing visible rank images or automated WCAG A/AA violations. Existing 15-state product layout/sticky-summary and 24-state motion checks passed. The 52-case public-route audit passed. Browser checks at 360/1440 confirmed that chosen Valorant/Competitive/Wingman divisions, Duo and priority pass unchanged to checkout, and invalid priority-only ranges cannot proceed. Browser secret scan: 417 files, zero findings. No payment submitted.

Review: choose a tier then I/II/III (or the CS2 family division); use arrows/Home/End; try a quick route and inspect the summary/distance. Check win boost changing into Immortal still updates RR through the existing clamp. Premier quick routes fill the unchanged numeric fields. Physical-device/screen-reader testing remains recommended. Steps 4–6 (dropdowns/add-ons, detailed pricing/trust, bundle polish) remain separate.

## Step 4 completed: dropdowns, segmented controls and add-on options

- SegmentedControl.tsx / boost-controls.css: reusable 48px controls for game, service, region, Solo/Duo and bundle mode. Shared dark surfaces, radii, focus/hover states, actual model multiplier badges and aria-pressed state. Arrow/Home/End moves focus; only explicit activation commits, so focusing Coaching does not navigate away.
- MapSelect.tsx: one existing Radix/shadcn Select for calculator and bundle Competitive maps. Dark popup, selected check, typeahead/arrow navigation and accessible label. Uses the same 13 supported CS2_MAPS entries as server validation; map selection is shown only for Competitive. No new map photography was available, so it uses the existing icon library rather than unrelated thumbnails. Bundle fallback map and purchase links now agree even for an unknown map URL parameter.
- PriceCalculator.tsx: RR popup replaced with the existing Select control. Initial RR now uses the selected rank's authoritative clamp/range (including valid high Immortal/Radiant deep links). A valid non-5-step RR from a URL remains representable. Initial max is derived from existing ranges, not another hardcoded cap. All price computation functions are unchanged.
- BoostOptions.tsx: native checkbox add-on cards with visible selected state, description, exact live cost and an accessible touch/keyboard info popover. Total add-on cost is calculated from the same price function, excluding unchanged priority. Priority shows its separate shared-model fee and icon. The Solo/Duo comparison is a reusable animated Accordion with a small table using existing explanatory copy and actual mode multipliers.
- ui/popover.tsx: exports its existing Radix Close primitive; no change to default behavior.
- checkout.ts, boostControls.ts and translations.ts: translated new UI text and model-driven add-on percentages in all four existing languages.
- Tests/scripts: boost-controls.test.tsx covers price binding, CS2 agent exclusion, popover focus, segment activation and high-rank RR. Existing calculator and bundle tests now use the accessible group/select interfaces. check-boost-controls.mjs checks real dropdown, keyboard, bundle/map, checkbox and comparison behavior.

Validation: app and Node typechecks and production build passed. Full suite: 244 tests across 44 files; final targeted controls/bundle/calculator suite: 53 tests passed. Real browser checks at 360/768/1024/1440/1920 verified dark selects, supported map choices, calculator/bundle binding, exact 48px segment height, add-on totals independent of priority, info Escape/focus return, comparison table, RR 237→449 and lower-rank clamping to 95, and keyboard-only Coaching navigation. Ten game/viewport states had zero browser errors and automated WCAG A/AA violations. The prior 15-state layout, 24-state motion and 52-state public-route checks passed. Browser secret scan: 423 files, no findings. Shared pricing, server selection validation, checkout code and landing animation files are unchanged. No payment submitted.

Map availability check (16 December 2026): compared the existing API-supported Competitive list with the current Competitive list in https://cs2.mgame.gg/guides/map-pool and Valve's release feed https://steamcommunity.com/app/730/announcements/ (including the Cobblestone return announcement https://store.steampowered.com/news/app/730/view/687522235410285288). Competitive is intentionally not restricted to the seven-map Premier Active Duty set. This is a dated UI check; recheck after Valve pool updates rather than silently accepting maps the backend does not support.

Review: choose region and Duo, toggle an add-on and inspect its total; open its info icon and close with Escape; toggle Priority and confirm the add-on subtotal stays unchanged. For CS2 Competitive choose a map in calculator/bundles; for Valorant win boost inspect high Immortal RR options. Steps 5–6 (itemized summary/trust/availability and final bundle polish) remain separate. Licensed map thumbnails and physical iPhone/screen-reader testing remain unimplemented.
