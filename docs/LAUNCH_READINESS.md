# ClutchVela launch review

**Hold publication.** Reviewed local main through 0fb43cb and the available staging services. No production changes, real charges or public release.

## Verified

- Typecheck and production build passed. Lint reported 24 warnings and zero errors. All 641 tests passed in isolation after one coaching timeout during concurrent checks.
- Local database and mocked webhook checks covered payment replay, mismatches, credit release, membership changes, refund and dispute holds, access boundaries, booster claims and payout deduplication. These do not prove hosted Stripe settlement.
- Staging passed 22 backend access checks. QA identities were removed. Admin support and booster interface tests used fixtures. Unauthenticated protected routes redirected to sign-in.
- Local Chrome checks at 360 and 1440 covered the homepage, calculators, leveling, coaching, checkout, membership, legal and support pages, sign-in, protected route redirects and two bundle details. No horizontal overflow detected. External data was restricted. The catalog showed its error state. No successful live listing review.
- Improved contrast, keyboard access and accessible labels. Corrected refund contact instructions, immediate membership cancellation wording and non-boost checkout labels in all four languages.
- The browser secret scan flagged no matches across 544 files. This is a limited pattern check. Local QA results are under .openai/qa/.

## Release gates

1. **Restore staging catalog access.** The public account_listings_public request returned HTTP 404 at both widths. Check the target project, remote migration history, exposed schema and API schema cache against supabase/migrations/20261219000100_account_catalog.sql. Confirm the cause before applying changes. Verify public listings, private drafts, demo exclusion and image access again.
2. **Restore the Stripe sandbox.** Stripe rejected the test key as expired before the test clock could be created. Rotate the test credential through secure settings and update the local test environment and staging secrets together. Never send keys in chat. Confirm test mode and the webhook destination. The checkout deployment stopped at the Supabase confirmation prompt. Verify the target before approving a staging update.
3. **Run real sandbox journeys.** Cover both games, all boost types, bundles, leveling, coaching including FACEIT, membership and applicable discounts. Verify totals, cancellation, failure, expiry, duplicate events, paid order history and fulfillment. Test a refund and dispute hold through the hosted webhook. Confirm manual reward and payout reconciliation. Recheck customer, booster and admin handoffs with staged orders.
4. **Review service eligibility and policies.** [Riot terms](https://www.riotgames.com/en/terms-of-service) restrict account transfers, sharing and boosting. [Steam terms](https://store.steampowered.com/subscriber_agreement/) restrict sharing accounts. Resolve affected listings and services before taking orders. Review the customer assurances in Terms and [EU withdrawal guidance](https://europa.eu/youreurope/citizens/consumers/shopping/returns/index_en.htm) with counsel. Confirm the promised 72-hour refund, suspension remedy, refund timelines, funds hold and coaching cancellation process against actual operations. No automated Stripe refund issuance was verified.
5. **Verify privacy and operations.** Review Discord profile and message publication permissions and privacy disclosures, credential access, and retention. The preview returned counts, posts and profiles. Configure missing staging mail delivery settings and test sign-up, recovery and alerts. Verify production security headers on actual application responses.
6. **Keep release separate.** The domain returned HTTP 401 on /, /checkout, /coaching and /refund-policy. Authenticated application behavior and headers remain unverified. Review the private build and deployment triggers before any push. Keep publication on hold until the gates pass and the owner approves release. Repeat smoke checks after an approved release.
