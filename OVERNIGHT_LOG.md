# Aim coaching overnight log

In progress on `codex/aim-coaching-overnight`. Started from clean `main` at `5759b9d`; no WIP commit was needed. No network, dependency changes, backend changes, push or deployment permitted.

## Task 1 — shared numbered timeline
- Replaced coaching, sample-session and studio numbered lists with StepTimeline. Badges stay inside padding; connectors occupy only the badge row/column. Removed the old sample/coaching connector CSS.
- Files: StepTimeline.tsx, step-timeline.css, CoachingPreview.tsx, AimTraining.tsx, StudioOverview.tsx, aim-training.css.
- Checks and local browser observations pending. Visual review: badge size, connector ends, equal desktop heights and vertical mobile spacing.
- Task 1 verification: typecheck and 9 related tests passed. Local Chromium at 360/1440: no overflow on either page; all badges 36x36 and inside card bounds. External requests blocked. Screenshots: .openai/night-task1-360.png and .openai/night-task1-1440.png. No network used.
## Task 2 — aim hero
- Stretched the existing optional hero columns to a shared height and vertically centered their contents. Added a gentle target graphic and explicit reduced-motion-aware smooth scroll. The existing saved-best chip was already implemented and retained.
- Files: PageShell.tsx (optional hero layout only), AimTraining.tsx, aim-training.css.
- Typecheck and 9 related tests passed. No browser check in task 2. Check top/bottom alignment and CTA scroll by eye.
## Task 3 — brighter trainer and readable controls
- Brightened only the interactive room rendering, strengthened floor grid/cyan target glow, reduced the ready/countdown scrim to .28 alpha, and enlarged stats with time/hit/streak/accuracy, sound and restart icons.
- Existing countdown, hit/miss feedback, streaks, results, scoring, storage, touch handling and offscreen/hidden-tab pausing were present and retained, not rebuilt.
- Files: AimTrainer.tsx, aimScene.ts, aim-training.css.
- Typecheck, 12 trainer/scene/storage tests, lint (23 pre-existing warnings) and build passed. Local browser at 360/1440: no overflow, vivid target sample RGB 62/224/234, countdown reaches running, full offscreen scroll pauses. Initial scroll-to-top did not fully hide the room; corrected the test, not the trainer.
- Screenshots: .openai/night-task3-360.png and .openai/night-task3-1440.png. Browser closed and task-local server stopped. All external requests were blocked; no further browser work permitted.
## Task 4 — page flow and session time bar
- Finalized hero → trainer → coaching steps → example session → technique videos → My routine → studio CTA → resources order. Replaced only the example session's repeated numbered list with a proportional 5/10/5 or 5/5/10 time bar and three text labels. Kept all environment copy, tabs and sample-plan download; environment changes fade.
- Files: AimTraining.tsx, aim-training.css. Typecheck and 9 related tests passed. No browser check in task 4. Check segment proportions and narrow label wrapping by eye.
## Task 5 — compact technique videos
- Capped the centered 16:9 player at 746x420, added three small lazy-loaded thumbnail cards and retained video credit, watch link, independent-reference disclaimer and click-to-load iframe behavior.
- Files: CoachingPreview.tsx, aim-training.css, coaching-video.test.tsx. Typecheck, 11 existing related tests and the new click-to-load test passed. No browser check in task 5 and no external media fetched.
- The task-local Vite process has now been confirmed exited. No remaining browser/server sessions.
## Task 6 — My routine polish and end-of-page CTA
- Added a transform-only sliding tab indicator using the existing product motion helpers, panel fades and an explicit tips chevron. Replaced the orphaned studio link with a CTA band and made resources a compact icon row.
- Existing 60ms plan-card stagger, shared seven-day strip, localized dates, streak/progress, friendly empty state and saved-data handling already met the request and were retained without reimplementation.
- Files: MyRoutine.tsx, AimTraining.tsx, aim-training.css. Typecheck, 11 related tests, lint (23 pre-existing warnings) and build passed. No browser check in task 6. Check tab motion, mobile horizontal scrolling and CTA wrapping by eye.
## Task 7 — studio layout
- Balanced the benefits columns with a short existing explanatory sentence, widened the FAQ, and wrapped the signed-out state in a lock card. The existing sign-in Link/Button and all signed-in workspace/auth/upload code remain untouched. The hero's scroll CTA is secondary so it does not compete with the workspace primary action.
- Files: StudioOverview.tsx, CoachingStudio.tsx, coaching-studio.css. Typecheck and 11 related tests passed. No browser check in task 7. Check signed-out lock card and FAQ spacing by eye.
## Task 8 — scoped consistency pass
- Added one shared coaching-page stylesheet for the two content containers, pill eyebrows, primary/secondary buttons, spacing, focus outlines and 44px controls. PageShell's optional class is used only by these pages. Removed obsolete numbered-list rules. FAQ transitions now use opacity, not height animation.
- Files: PageShell.tsx, AimTraining.tsx, CoachingStudio.tsx, aim-training.css, coaching-studio.css, coaching-page.css.
- Typecheck, 15 related tests, lint (23 pre-existing warnings) and build passed; all scoped CSS parses. No browser check in task 8.
- Announcement text was NOT changed. Claims requiring owner verification: “100% satisfaction guarantee”, “<30 min starting time”, “Live 24/7 support”, “Orders open 24/7”.
- Check the shared left edge, primary button consistency and studio FAQ fade by eye. Existing navbar geometry/links retained.
