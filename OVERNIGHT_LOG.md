# Discord live sync — in progress

Branch: codex/discord-live. Starting tree was clean; no WIP commit needed. No network, deploy or push authorized in this run.

Safest choices: the referenced schema/getPreviewData did not exist, so added an explicit strict shared contract. Discover only hoisted staff-like roles, never every arbitrary hoisted role. A staff/customer overlap is anonymous. Include overrides cannot bypass exclusions. Category denies remain a conservative veto even on unsynced channels; this may omit some truly public channels. No presence is fabricated. Existing static preview remains the fallback until the client step is complete.

## 1. Server and public schema
Added the new discord-preview function only, with pure shared schema/model/handler and config, and registered its public GET endpoint. No other function/schema/auth changes. Typecheck and nine mocked-fetch/model tests pass. Manual: after setup, inspect the JSON for excluded channels and anonymous customer counts. Role discovery deliberately requires staff-like role names as well as hoisting; REST status is omitted. Bounded to 40 publishable channels and 20 member pages, fail closed beyond that.

## 2. Landing client
Added the missing getPreviewData and bundled dist/data/discord-preview.json fallback, shared validation, a four-second timeout, 60-second polling only while onscreen/visible, Live expiry after two minutes, safe text-only DOM rendering and keyboard-accessible channel buttons. Kept the existing public-invite counters outside the window. Real reactions replace simulated activity; samples are explicitly labeled. Existing tilt/enlarge and responsive breakpoints are reused. Typecheck and all 25 related tests pass. No CSP found in public/index/landing HTML, so no CSP change. No browser checks, as requested. Manual: channel changes, mobile clipping and enlarged view after deploying.
