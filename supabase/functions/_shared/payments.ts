// Fixed storefront prices per €1, in minor units. Never accept a rate from the client.
export const centsPerEuro = { EUR: 100, USD: 108, CAD: 148 } as const;
export type BillingCurrency = keyof typeof centsPerEuro;

// Custom tips are entered in the original order currency, with no conversion.
export const tipLimits = { min: 100, max: 50000 } as const;

export function isBillingCurrency(code: unknown): code is BillingCurrency {
  return typeof code === "string" && Object.prototype.hasOwnProperty.call(centsPerEuro, code);
}

export function paymentQuote(euros: number, currency: BillingCurrency) {
  const baseCents = Math.round(euros * 100);
  const cents = Math.round(baseCents * centsPerEuro[currency] / 100);
  return { currency: currency.toLowerCase(), cents, baseCents };
}

// Leave payment method selection to Stripe's eligibility checks and Dashboard.
// The customer has already picked the currency and approved the exact total.
export const checkoutSettings = { adaptive_pricing: { enabled: false } };

// Installing the Stripe key alone must not open either checkout. Scope live
// activation to this project so a copied environment cannot charge in staging.
// Webhook processing and subscription cancellation stay available during a pause.
export function checkoutKey(get: (name: string) => string | undefined) {
  const key = get("STRIPE_SECRET_KEY") ?? "";
  if (/^(?:sk|rk|rkcs)_test_.+/.test(key)) return key;
  const ref = get("STRIPE_LIVE_PROJECT_REF");
  if (!/^(?:sk|rk|rkcs)_live_.+/.test(key) ||
      !/^whsec_.+/.test(get("STRIPE_WEBHOOK_SECRET") ?? "") ||
      !ref || !/^[a-z0-9]{20}$/.test(ref) ||
      get("SUPABASE_URL") !== `https://${ref}.supabase.co` ||
      get("SITE_URL") !== "https://clutchvela.com") return undefined;
  return key;
}
