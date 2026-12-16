# Homepage scroll reveal — 2026-12-16

The opening viewport frames the hero and Choose your game heading, keeping product cards below the fold. Responsive CSS handles 390x844, 1440x900, 1920x1080 and 1280x720; the short desktop rule reduces hero spacing so the heading still fits.

Progressive IntersectionObserver enhancement reveals game cards, supporting service links, Why heading/cards, Discord intro/preview, review heading/rail, FAQ heading/items, closing CTA and footer groups. The same 900ms fade/upward slide is staggered up to 300ms per observer batch. Each group reveals once, avoiding continual replay while scrolling.

All content is visible without observer/motion support. Reduced-motion mode skips hiding and animation; switching it on finishes active effects. Keyboard focus immediately reveals its containing group. Direct hash links reveal their target section so navigation never lands on invisible content. Layout space is retained during reveal. Fixed navigation/chat and the review track's own animation are not reveal targets.

Checks: production build; Chrome four viewport sizes; completed scroll reveals and filter switches, reduced motion, #why direct navigation, keyboard focus on an offscreen FAQ, no page errors or horizontal overflow. Initial screenshots inspected. At 1280x720 the heading ends at 698px and cards start at 751px; at 1440x900 the heading ends at 880px and cards start at 933px. No backend changes.
