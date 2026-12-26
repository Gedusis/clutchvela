# ClutchVela payments

## What customers see

Orders and new memberships use EUR, USD or CAD. The currency selector starts with the storefront currency where supported. GBP, CHF and AUD are estimates and default to EUR at payment. Customers choose the final method on [Stripe Checkout](https://docs.stripe.com/payments/payment-methods/dynamic-payment-methods).

The fixed prices in `supabase/functions/_shared/payments.ts` use USD 1.08 and CAD 1.48 per EUR. Review these rates before launch. The server applies discounts and credits in EUR before converting once to whole cents. The order stores its exact charge separately from EUR accounting. Existing subscriptions retain their Stripe price. Changing a rate requires releasing the checkout functions and frontend together.

## Order tips

The customer can leave one paid tip per completed order, from 1 to 500 in the original order currency. Stripe charges the ClutchVela account. The selected recipient is a preference. Tips stay separate from the order price, credits and regular booster earnings.

In **Admin → Tips**, verify the order, amount, Stripe payment ID and assigned booster. Choose **Keep for ClutchVela** or **Approve booster payout**. Both decisions are final. Approval does not send money. For an approved tip, check for holds and previous payouts, pay the booster separately and use **Record payout** with the transfer reference. The database records the reviewer and payout recorder with timestamps.

## Activation

1. Confirm the merchant country, business eligibility and ownership with each provider. Verify the target Stripe account and mode. Use separate sandbox and live keys, endpoints and signing secrets. Keep all secret keys in Supabase secrets.
2. In [Stripe payment methods](https://dashboard.stripe.com/settings/payment_methods), review the default configuration for both orders and subscriptions. Enable eligible cards and wallets. Disable any other methods the business does not intend to accept. Apple Pay and Google Pay depend on the buyer's device and wallet setup.
3. Use [PayPal activation](https://docs.stripe.com/payments/paypal/activate) to connect the verified business account. The owner chooses where funds settle and approves access. Confirm PayPal has finished review and separately check recurring payment approval before offering PayPal memberships.
4. [Stablecoin payments](https://docs.stripe.com/payments/stablecoin-payments) require Stripe preview approval in Lithuania. After approval, enable Crypto in Stripe and test USDC on a USD order. Check recurring eligibility separately. Never accept screenshots or a browser redirect as payment confirmation.

## Release and verification

Live order and membership checkout stay closed until the server has a live
Stripe key, a signing secret for the production webhook, `SITE_URL` set to
`https://clutchvela.com` and `STRIPE_LIVE_PROJECT_REF` set to the current
production Supabase project reference. Leave the reference unset during setup
and in staging. Set it last, after testing the integration. Remove it to pause
new live sessions. Existing sessions, refunds, webhook deliveries and membership
cancellation continue independently. Admin diagnostics report “Live checkout paused” whenever the live key is installed but the checkout configuration is incomplete. A configured key alone does not verify delivery.

1. Apply the migrations including `20261224000200_checkout_currencies.sql` and `20261227000000_order_tips.sql` before deploying the functions. Older orders and clients remain compatible with EUR.
2. Deploy `stripe-webhook` with Stripe signature verification. Subscribe to `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `invoice.paid`, `invoice.payment_failed`, `customer.subscription.updated`, `customer.subscription.deleted`, `charge.refunded` and `charge.dispute.created`, `charge.dispute.updated`, `charge.dispute.closed`. Use the endpoint's matching signing secret and check deliveries.
3. Deploy `stripe-checkout`, `stripe-tip-checkout` and `stripe-membership-checkout` with their shared modules, then the frontend. Check the return origin, authenticated and guest sessions, supported currency selection, and cancellation. A different tier or currency cannot resume an open subscription session. Use the original choice or wait for expiry.
4. In sandbox, compare a €15 single coaching session with USD 16.20 and CAD 22.20, including the hosted total, paid receipt and order history. Check a discounted order and each enabled method. Confirm an unpaid completion stays pending, an asynchronous success settles once, and failure or expiry restores credits once. Verify partial and full refunds and dispute holds in the original currency. Check a Premium membership at €6.70, USD 7.24 or CAD 9.92 every 30 days, including retry and cancellation.
5. In sandbox, complete an order, start a tip and return without paying. Resume or cancel the open session. Pay once and verify the preference in Admin → Tips. Repeat with the other recipient on another order. Check that a refund or open dispute blocks the tip decision and that approval creates no transfer.
6. Before any rollback, keep settlement and refund handling for outstanding foreign-currency sessions and historical payments. Closing new checkout alone does not close existing Stripe sessions.
