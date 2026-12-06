# Bundle presentation refinement

Premier ratings now use a shared CSS badge with a slanted silhouette, tier-colored stripes and tabular white numerals. The card and bundle detail page render the same component. Presentation follows the familiar Premier color progression (5k light blue, 10k blue, 15k purple, 20k pink); price calculations and server rules are unchanged.

Cards have layered lighting, a quiet grid and circular background detail. Hover and keyboard focus emphasize the border, title, target badge and CTA. A single light sweep runs on interaction; reduced-motion disables the animation and transforms. No continuous decorative animation or additional image downloads were added.

Validation: TypeScript and production build passed. Existing bundle browser checks passed 36 states in Chromium (390/768/1440) and WebKit (390), including accessibility, overflow and navigation through checkout. Desktop hover and mobile WebKit screenshots were visually inspected. Physical iPhone was not tested.
