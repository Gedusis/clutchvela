// Fixed storefront prices per €1, in minor units. Never accept a rate from the client.
export const centsPerEuro = { EUR: 100, USD: 108, CAD: 148 } as const;
export type BillingCurrency = keyof typeof centsPerEuro;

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
