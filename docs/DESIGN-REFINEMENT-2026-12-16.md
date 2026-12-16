# Design refinement — 16 December 2026

See [the initial inventory](DESIGN-INVENTORY-2026-12-16.md) for existing components, styles and tokens.

## Logical changes

1. Shared foundations: public/design-tokens.css, public/fonts/, src/index.css and tailwind.config.ts. Centralized colors, spacing, radii, shadows, type and motion; locally hosted licensed Inter. Heavy italic display styling remains in the hero.
2. Hero and services: dist/index.html, dist/app.js and public/product-design.css. Stronger video overlay, CTA hierarchy, interactive game tabs, equal-height game cards, short service descriptions and animated exclusive service accordions. Existing service routes and request handlers retained.
3. Trust and navigation: same landing files. Screenshot-backed review result tags; native draggable review rail with page dots, arrows and pause/hover/focus behavior. Honest availability and payment copy, four trust links and four existing-feature highlights. Glass navigation, active section indicator, grouped game mega-menu and accessible mobile drawer.
4. FAQ and footer: same landing files. Exclusive animated native details, open styling, ticket CTA; Company/Support/Legal groups and aligned payment icons. Unsupported ratings, completed-order totals, VPN and around-the-clock availability claims were not added.
5. Loading and media: index.html, src/entry.ts, vite.config.ts, dist/style.css and dist/assets/. Early landing styles/font/poster loading prevents visible layout shifts. Added WebP artwork and compressed gameplay videos without changing their durations. Existing React routes and backend rules remain intact. No application dependencies added.

## Validation

- Production build and app/Node TypeScript checks passed.
- 216 tests across 41 test files passed.
- New scripts/check-storefront-design.mjs checked widths 360, 768, 1024, 1440 and 1920: no horizontal overflow, browser errors or automated WCAG A/AA violations. Verified menus, accordion exclusivity, review controls and library expansion.
- Existing public-route audit checked 52 route/viewport combinations: no overflow, browser errors or automated accessibility violations.
- Browser bundle secret scan: 403 files scanned, no findings.
- Final local simulated-mobile Lighthouse: Performance 89, Accessibility 100, Best Practices 96, SEO 100. CLS 0; LCP 3.6 seconds. The requested 90+ performance target has not yet been reached; these are local lab results, not production field measurements.
- Valorant video: 7,881,251 to 4,792,507 bytes; CS2 video: 6,220,920 to 4,189,903 bytes.
- Valorant artwork: 562,403-byte JPEG to 127,494-byte WebP; CS2: 247,991 to 59,776 bytes.

## Recommended, not implemented

- Further improve mobile LCP with a server-rendered first screen or a carefully measured critical-CSS/bootstrap refactor. Consolidate legacy landing CSS after broader visual snapshots are established.
- Add authoritative aggregate ratings and completed-order counts only when supported by real backend records. Confirm every advertised payment method against the active Stripe account.
- Test on a physical iPhone/Safari and with a screen reader. Automated AA checks do not replace manual accessibility testing.
- Run a complete Stripe test-mode order lifecycle separately; this front-end pass did not charge cards or retest live payments.
- Connect social links when actual destinations are supplied. Keep existing disabled placeholders until then.

## Follow-up: restored motion and navigation

At the owner's request, restored the pre-refinement floating navigation and original Services dropdown, 1100ms directional product/section reveals with 220ms stagger, and continuous 100-second seamless review marquee. Removed the added four-card value grid, trust strip and paginated review controls. Kept media optimization, local fonts, corrected payment copy and existing service routes. Reduced-motion behavior remains supported.

Updated scripts/check-storefront-design.mjs to verify real moving marquee transforms, original reveal duration, compact transparent navigation, menus and review library. All five widths (360/768/1024/1440/1920) passed with no horizontal overflow, browser errors or automated WCAG A/AA violations. Production build and browser-secret scan passed.

## Follow-up: complete interaction baseline restoration

Restored dist/app.js and dist/style.css from commit 5d0eac3 rather than selectively approximating old effects. A source comparison confirmed exact interaction-JS and CSS parity, excluding corrected FAQ copy and compressed artwork URLs. Removed all redesign component overrides except static grouped-footer styling. Restored original service buttons, review card markup, FAQ behavior, hover states, reveal geometry and timings. Kept optimized media and loading improvements. Five browser widths passed real-motion, navigation, review-library, overflow and automated accessibility checks; production build and secret scan passed.
