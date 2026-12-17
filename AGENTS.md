# ClutchVela – instructions for Codex

Valorant and Counter-Strike 2 boosting and coaching marketplace.
Stack: Vite, React 18, TypeScript, Tailwind + shadcn/ui, React Router, Supabase, Stripe.

## Project map (read before editing)
- `dist/` – hand-authored landing page (`index.html`, `style.css`, `app.js`). Route `/`. It is NOT React.
  `src/entry.ts` loads this HTML/CSS/JS at `/`; other paths load `src/main.tsx` and `src/App.tsx`. Root `index.html` is the Vite shell. Preserve existing legacy game/hash and auth-callback redirects in the entry module.
- `src/` – React app: every other route. Product page = `/configure`:
  `src/pages/Index.tsx` -> `src/components/sections/Header.tsx` with `variant="product"` (delegates to `src/components/sections/ProductNavigation.tsx`) + `src/components/calculator/PriceCalculator.tsx` + `src/components/sections/Bundles.tsx` + `src/components/sections/Footer.tsx`.
- Design tokens: `public/design-tokens.css` (imported by `src/index.css` and linked by the landing shell). `public/product-design.css` contains landing refinements, not a second token source.
  Calculator CSS: `src/components/calculator/*.css`. Navigation CSS: `src/components/sections/product-navigation.css`; default Header rules are in `src/index.css`, landing navbar rules in `dist/style.css`. Bundle CSS: `src/components/sections/bundles.css`.
- Prices and rules: `supabase/functions/_shared/pricing.ts` is the single source of truth. `src/data/pricing.ts` re-exports it and adds locale-aware `formatEUR`; there are NOT two price tables to synchronize. Selection validation is in `supabase/functions/_shared/selection.ts`. Do not duplicate or change these rules without an explicit request.
- Text: `src/i18n/dicts/*.ts`, registered in `src/i18n/translations.ts`, via `useLocale().t("key")`. Existing `translate()` callers in React must subscribe to `useLocale()` so language/currency switches rerender. All four locales are en/fr/de/es; `src/test/i18n-parity.test.ts` enforces identical key sets. The authored landing has separate existing text handling in `dist/app.js` / `dist/index.html`; it does not use React hooks. Do not mount React just to translate it.
- Build configuration: root `tailwind.config.ts` with `postcss.config.js`; production output is `release/` (see `vite.config.ts`). NEVER delete or overwrite authored `dist/` as generated output. `release/` and local QA logs under `.openai/` are ignored.
- Game theme: `data-boost-game="valorant"` is red/coral, `data-boost-game="cs2"` is orange. Use CSS variables, never hardcode the accent.

## Design rules
- The landing page (`dist/`) is the visual reference. Keep the same brand, logo, theme-aware monospace eyebrows, card borders and typography hierarchy across React pages. Keep the heavy italic display treatment for hero headings; section headings use the existing cleaner style. Preserve route-specific navigation/account links. Landing/product scrolled navbars currently cap at 900px; the default Header keeps 1140px for its longer navigation.
- Use existing tokens (`--cv-space-*`, `hsl(var(--accent))`, `--radius`, etc.). React theme colors use HSL channels; the authored landing also has existing CSS color tokens with different representations. Reuse the token format in that surface; do not blindly wrap landing variables in `hsl()`. No new hex colors except rank/rating colors.
- Reuse existing components (`ui/button`, `ui/select`, `ui/popover`, `ui/tabs`, `BoostStepHeading`). Do not create parallel styles.
- Do not append more override rules to fix a style. Find the original rule and change it. Remove dead or duplicate CSS you replace.
- Interactive controls need hover and `:focus-visible`, plus disabled/selected states where applicable; target at least 44px touch areas on mobile. This is a requirement for new/changed controls, not a claim that every legacy control already meets it.
- Respect `prefers-reduced-motion`. Use 150-250 ms for new micro-interactions. Preserve the existing landing/page entrance animations (shared `src/components/PageReveals.tsx`: 1100ms, 220ms stagger) unless explicitly asked to change them; do not globally shorten them.
- Test layouts at 360, 768, 1024, 1440 px. No horizontal page scroll.

## Do not touch without being asked
- Pricing logic, Stripe/checkout flow, Supabase migrations and functions, auth, RLS.
- Never put real keys in the repo. Never edit `.env.local`.
- Do not add new dependencies without a clear reason.
- Do not push, deploy or merge without user authorization. Follow any tighter session limits, including offline-only work.

## Always
- No new hardcoded user-facing English in React components. Add keys to all four language dictionaries and register new slices. Existing hardcoded/landing copy is not evidence that all text has already been migrated; avoid unrelated rewrites.
- Keep the existing a11y patterns (roles, aria labels, keyboard navigation in `RankTierPicker`).
- Make small, focused changes. After each change, list the files touched and what to test manually.

## Commands (run before finishing)
- `npm run typecheck`
- `npm run lint`
- `npm test`
- `npm run build`

Run the scripts defined in `package.json`; do not suppress failures or change lint rules merely to pass. Record pre-existing warnings separately (23 at this verification; this number can change). If browser checks cannot run under the session constraints, report that limitation instead of claiming visual verification. Use installed dependencies; do not install or upgrade packages just to clear a local SWC native-cache process-access error.

## Efficiency (usage limits are tight)
- Read only the files needed for the task. Search with grep or ripgrep first, then open the specific files. Do not scan the whole repo or re-read files you have already seen in this session.
- Make the change directly. No long explanations, no restating the plan. Plan only when the task touches more than 3 files.
- Batch related edits to the same file into one edit.
- Do not run browser checks, screenshots or the preview server unless I ask. I test visually myself.
- Run typecheck and the tests related to the change after each task. Run the full lint, test and build only once at the end of the whole task, not after every small edit.
- Do not retry the same failing command more than twice. If something fails twice, stop, report the error in 3 lines, and wait.
- No unrequested refactors, renames, redesigns or extra features. If you notice something else worth fixing, add one line to a "Noticed" list at the end and do not fix it.
- Keep the final report under 10 lines: what changed, files touched, what I should check by eye, and anything you skipped.
- Commit after each completed task, never push.
