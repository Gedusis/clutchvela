# Production preview browser review — 17 December 2026

Tested the locally built production app using the in-app browser, at 360, 768, 1024 and 1440 × 900. Preview started with `npm run preview -- --port 8184 --strictPort`; no deployment or push. No payment, membership purchase, order creation or terms acceptance performed.

## Findings and fixes

1. **Fixed, c9d0df1:** language changes remounted the entire route tree, clearing checkout notes (and other non-persisted fields). `src/App.tsx` now keeps the checkout boundary stable while retaining the existing remount behavior elsewhere. Checkout already subscribes to locale. Verified notes survive fr → de → es → en; no password/notes storage was added. Existing email/Discord/country draft behavior remains.
2. **Fixed, separate commit:** checkout fields, title, payment labels and legal link captions were still hardcoded English despite existing translations. `src/pages/Checkout.tsx` now uses those keys. Verified French/German/Spanish field headings and country labels; all four CS2 summaries include Premier. No pricing, payment payload or design changes.

## Requested checks

| Area | Result |
| --- | --- |
| Configure Valorant and CS2 at all four widths | No horizontal document overflow. No persistent clipped step cards after entrance effects. Mobile details open/close correctly. |
| Three bundle cards | Equal layout heights; 577px in observed normal layouts, 592.5px at 768px. Desktop/tablet button baselines align. Mobile is a vertical stack. Tab focus is visible; the intentional focus/hover lift moves the selected card up 5px. |
| CS2 placement checkout | Summary says CS2 Premier placements / Premier Placements, with corresponding fr/de/es labels. |
| Valorant placement checkout | Summary says Valorant placement games / Placement Games. |
| Locale changes | New field labels and summary translate; notes survive after the boundary fix. Country remained selected. No payment submitted. |
| Country select | ArrowDown opens, ArrowDown moves Lithuania → Latvia, Enter selects; reopening shows selected Latvia; Escape closes and restores focus to `country`. |
| Bundle map select | ArrowDown opens; Mirage → Inferno via arrow + Enter; Escape restores focus to `bundle-detail-map`; selected Inferno remains. |
| Validation focus | Escape focus restoration verified for both selects. Full checkout submit validation NOT exercised: payment is disabled until terms acceptance. Invalid-email Enter left focus on email with payment still disabled and no submit errors. No claim that full submit/error focus passed. |
| Landing/product/default navbars | Top and scrolled states reviewed across four widths; no horizontal overflow or offscreen visible navbar controls. Default Header intentionally wider; no redesign. Mobile drawers inspected; landing/product Escape close verified. Language menu tested extensively; account link inspected without signing in. |

## Remaining observations (not redesigned)
- Legacy guest-access explanatory paragraph and the existing “100% safe & private” footer text still contain English on translated checkout. They are outside the field/payment label replacement; informational copy/claims should receive a separate scoped review.
- This is desktop browser viewport testing, not physical iOS/Android testing. No signed-in account menu or backend/payment success flow was tested.
- Initial measurements during the preserved 1100ms entrance animations show transient transforms; these were not treated as clipping bugs.

## Evidence and validation
- Screenshots saved locally under `.openai/qa/morning/`: configure, bundles, landing and membership at all four widths, mobile drawers, bundle map and checkout summaries.
- Representative images: `bundles-aligned-1440.jpg`, `mobile-summary.jpg`, `product-drawer-360.jpg`, `landing-drawer-360.jpg`, `bundle-map-keyboard-360.jpg`.
- Final typecheck, lint, test and build passed; 265 tests / 45 files; lint 23 pre-existing warnings, zero errors. Logs: `.openai/morning-final-*`.
- Preview must be stopped at the end of the task; local preview tab closed and viewport override reset.
