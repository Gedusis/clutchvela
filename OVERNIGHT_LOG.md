# Coaching polish

In progress. Clean start on codex/coaching-polish. No network/dependency/backend changes permitted.

## Icon audit
public\clutch-icons.css
src\lib\aimScene.ts
src\components\AimTrainer.tsx
src\test\aim-scene.test.ts
src\components\icons\ClutchIcon.tsx
src\components\calculator\PriceCalculator.tsx
src\i18n\dicts\training.ts
src\components\StudioOverview.tsx
src\components\sections\Games.tsx
src\pages\Coaching.tsx
src\components\TrainingHistory.tsx
src\i18n\dicts\coachingPreview.ts
src\pages\aim-training.css
src\pages\AimTraining.tsx

Canvas aimScene targets are gameplay graphics, not UI icons; archived trainer/routine modules remain inactive. No crosshair raster files found or deleted.

Task 1: shared CrosshairIcon and matching target sprite; lucide consumers replaced, no raster deletions. Typecheck and related tests passed. Check 16–56px rendering and reduced motion.

Task 2: one game state, session preference, shared data-boost-game tokens and scoped 300ms theme transitions. Typecheck and page tests passed. Check all accents with CS2 and Valorant.

Task 3: config-driven gauges, one rAF progress clock, synchronized numbers/fills, once-only observer, reduced-motion final state and selected-plan highlight. Typecheck/tests/build passed; lint passed after documenting optional-storage catch. Existing warnings unchanged.

Task 4: compact icon/service and plan pills, horizontal mobile snap, two-column package/chart layout and one localized pending-price line. Existing quote math unchanged. Typecheck and 13 related tests passed.

Task 5: richer selected service cards/watermarks, hero depth and focus chips, Example mock deliverables, wider two-column references and once-only section reveals. Typecheck, 11 related tests, lint and build passed. No real client examples or game artwork used.

Task 6: single clip-area heading, subordinate booking labels, consistent date/time inputs. Existing publishing form and staff-only actions are guarded by isAdmin || isSupport. No separate coach helper exists; verify coach account role membership with owner. No auth/backend changes. Typecheck and 6 related tests passed.
