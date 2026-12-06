# Game-specific bundles

The Configure page follows the calculator's game selection. Valorant retains its three existing offers. CS2 has three Premier offers (5,000–10,000, 10,000–15,000, 15,000–20,000) and three Competitive offers (Silver I–Gold Nova I, Gold Nova I–Master Guardian I, Master Guardian I–Legendary Eagle).

New CS2 offers apply a 15% discount to the shared pricing table. Competitive bundles cover one selected map. All bundles require EU, Solo, and no add-ons or priority. The detail page preserves game, service and map through checkout and the return link. Server validation requires the exact published endpoints and recalculates the total.

Validation: 166 unit/component tests passed; TypeScript and production build passed. Chromium at 390/768/1440 and mobile WebKit at 390 passed 36 interface/accessibility checks across cards, detail and checkout. Actual physical iPhone was not tested.

Staging stripe-checkout was deployed to project vcpbytvylxklxhqbcgdq. All nine bundle price guards and six altered CS2 endpoint guards passed. Premier and Competitive each created a correctly priced Stripe Sandbox session and pending order; both sessions were expired and the disposable account/orders removed. No payment was made. Production Stripe was not changed.

Reproduce browser checks with scripts/check-bundles-interface.mjs against the built local preview. The server check scripts/check-bundle-sandbox.mjs requires explicit staging credentials and a Stripe test key supplied through environment variables; never commit them.
