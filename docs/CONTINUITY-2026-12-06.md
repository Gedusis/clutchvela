# Checkout and account continuity

## Customer-facing changes

- Checkout restores contact email, Discord and country within the current tab for up to two hours. The customer can opt out, and that preference survives reloads in the tab. Account usernames, passwords, notes, Terms acceptance and payment details are excluded from the draft. Drafts are separated by account; guest contact details transfer only after following checkout's explicit sign-in link. A confirmed payment removes its own draft without erasing a newer attempt.
- Friend-code reads have a 12-second deadline, cancellation and stale-response protection. Editing the code immediately removes its discount. Network errors are distinguished from unavailable codes, with an inline retry path. Payment is disabled during an active code check. Server pricing remains authoritative.
- Membership reads are bounded and separated by account, including when a previous account's response arrives late. Failed reads show recovery controls instead of claiming there are no benefits. Checkout waits for account benefits before enabling payment. Reconnecting retries reads only, never payments or cancellations.
- Membership actions handle rejected requests and prevent duplicate clicks. Existing members are directed to current-plan management rather than an unsupported direct tier switch. Cancellation uses a responsive confirmation dialog, retains errors for retry and restores keyboard focus. Guest buyers return to Membership after signing in.
- Rewards distinguish loading and failed balance/history reads from a real zero or empty history. History is capped at the 50 newest requests. Delivery fields have associated labels; submissions are locked while pending. Changing accounts remounts the reward session to prevent stale history display.
- The membership upsell now quotes Starter's actual price and discount together, excluding the non-discountable priority fee and suppressing savings below the purchase minimum. Checkout displays the actual EUR charge independently of the selected display currency.
- Bundle checkout return links and cancelled-payment restoration return to the exact fixed-price bundle, preserving a Competitive map. Custom calculator selections retain their previous behavior.
- Unsupported or blocked browser preferences fall back safely. Locale controls remain usable without local storage. Newly introduced copy is provided in English, French, German and Spanish.

## Verification

- 198 unit/component tests across 37 files passed; TypeScript and production build passed.
- `npm run typecheck` now explicitly checks the application and Vite TypeScript configs. A root-only `tsc --noEmit` check was ineffective because the root contains only project references. The explicit check also corrected the Supabase abort/single-row method order.
- Public routes: 52 viewport/accessibility checks passed (360, 390, 768 and 1440 widths).
- Checkout continuity: 30 states passed in Chromium and WebKit, covering restore, opt-out, explicit sign-in handoff, late code responses, failed benefits and blocked browser storage.
- Membership/rewards: 24 states passed in Chromium and WebKit, including dialog focus, failed cancellation, reward labels and history retry.
- Bundles: 48 states passed, including returning from checkout to all three game/mode groups while preserving fixed-price product selection.
- Real staging: disposable customer/admin accounts exercised booking, rescheduling, cancellation, notification read state, routine scheduling and keyboard navigation. Four audited screens passed. Test slots and accounts were removed.
- Database migration/rule regression passed, including customer isolation, private uploads, timeline procedures, booking overlaps, server-only email queue and retired staff bootstrap. Dependency audit reported zero vulnerabilities.

Browser fixtures did not create payments, subscriptions or token redemptions. No production backend or payment configuration changed. Physical iPhone and broader assistive-technology testing remain separate from browser emulation. Existing SMTP/production launch requirements still apply; see LAUNCH.md.
