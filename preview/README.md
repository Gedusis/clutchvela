# ClutchVela homepage comparison

The original is the full application at `fc9a435` on `main`. The improved version is on `codex/homepage-v2` in the same repository. The older standalone demo belongs to a different repository.

Run `node preview/start.cjs` from the worktree root to restart all three local previews. The server reads two existing build folders and binds only to the loopback address.

- [Original main](http://127.0.0.1:4277/) uses the saved build in `.openai/original/`.
- [Improved homepage](http://127.0.0.1:8175/) uses `release/` on the local origin allowed by the Discord preview. Stop the Vite dev server first if it occupies this port. Older links on port 4278 redirect here. The original on port 4277 shows the example Discord view.
- [Side by side](http://127.0.0.1:4279/) shows both builds with 1440 × 900 and 390 × 844 viewport options.

On a fresh checkout, place a copy of the original main build in `.openai/original/`. Run `npm run build` on the feature branch with the normal public frontend settings. Both build folders are ignored by Git. The app uses its configured services, so submitting forms or payments may create real requests.

## What to compare

| Findings | Changes and checks |
| --- | --- |
| F1, F13, F27 | Choose CS2 in the hero. The CTA, poster, clip, colors and catalog follow that choice. On wide screens the guide sits beside the selected game. Go back from a calculator, then reset with All games. |
| F3, F4, F6, F14 | Each row shows the existing calculated starting price and the next step. The quote picker opens the coaching planner or leveling calculator with the game and service selected. The guide and FAQ cover account access, pricing, timing and custom requests. |
| F5 | The current app already documents card payments through Stripe. Keep its Visa and Mastercard marks and total confirmation. |
| F7, F15 | Actual Discord data remains interactive. The example preview is labeled, simulated reactions and typing are gone, and failed count requests leave the invite available with one retry message. |
| F8, F11, F20, F22 | The catalog, grouped menu and footer share one list, including CS2 leveling. Premier uses CS Rating and Competitive uses map rank. All six footer icons stay visible. YouTube, TikTok, Instagram and X are disabled until their links are supplied. |
| F2, F10, F18, F19, F23, F28, F29 | The 100-second loop shows all 23 reviews with no playback buttons. Touch and keyboard focus pause movement, while reduced motion keeps the row still. Show all reviews opens all 23 in one click. The source line and heading match the original. Check the screenshot type, result when documented, zoom and full-size link. The existing verified order page stays separate. |
| F9, F21, F24, F25 | At narrow widths the chat launcher moves into the header. Check two successive Escape presses in the nested menu. Review the game controls and payment text at 320 px. |
| F12, F26 | The original italic hierarchy and entrance effects remain. Check heading spacing and pause a clip before switching games. |
| F16, F17 | The current app redirects the old aim trainer route to paid coaching. The homepage avoids advertising a standalone free tool. The example now sits in the coaching guide, outside customer reviews. |

With the previews running and Playwright and Chrome available, `node preview/check.cjs` checks the eight service routes, five instant quote links, keyboard and layout behavior, clip playback and comparison frames. The browser test blocks off-machine requests and never submits a form.
