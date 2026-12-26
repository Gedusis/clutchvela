// ClutchVela membership rules — central source of truth.
// Edit values here to update site-wide behavior.

export type MembershipTier = 1 | 2 | 3;

export interface MembershipTierConfig {
  tier: MembershipTier;
  name: string;
  monthlyPrice: number;
  discountPercent: number;          // discount on every order
  cashbackPercent: number;          // flat cashback %
  priorityPerMonth: number;         // free priority deliveries
  friendCodes: number;              // friend invites
  friendCodeDiscountPercent: number;
  badge?: string;
}

export const MEMBERSHIP_TIERS: MembershipTierConfig[] = [
  { tier: 1, name: "Starter",  monthlyPrice: 4.20, discountPercent: 5,  cashbackPercent: 4.20, priorityPerMonth: 1, friendCodes: 1, friendCodeDiscountPercent: 10 },
  { tier: 2, name: "Premium",  monthlyPrice: 6.70, discountPercent: 10, cashbackPercent: 6.70, priorityPerMonth: 2, friendCodes: 2, friendCodeDiscountPercent: 10, badge: "Most popular" },
  { tier: 3, name: "Elite",    monthlyPrice: 9.99, discountPercent: 10, cashbackPercent: 10,   priorityPerMonth: 3, friendCodes: 3, friendCodeDiscountPercent: 10, badge: "Best value" },
];

export function getTier(tier: number | null | undefined): MembershipTierConfig | null {
  return MEMBERSHIP_TIERS.find((t) => t.tier === tier) ?? null;
}

/** Backward-compat shim — defaults to tier 2 (Premium). */
export const MEMBERSHIP = {
  name: "Premium Membership",
  monthlyPrice: MEMBERSHIP_TIERS[1].monthlyPrice,
  discountPercent: MEMBERSHIP_TIERS[1].discountPercent,
  friendCodes: MEMBERSHIP_TIERS[1].friendCodes,
  friendCodeDiscountPercent: 10,
  priorityPerMonth: MEMBERSHIP_TIERS[1].priorityPerMonth,
  creditCapPercent: 50,
} as const;

/** Cashback % for a given tier. Replaces the old volume-based formula. */
export function cashbackPercent(_total: number, tier?: number | null): number {
  const t = getTier(tier ?? 2);
  return (t?.cashbackPercent ?? 0) / 100;
}

export interface MembershipDiscountInput {
  subtotal: number;
  isMember: boolean;
  membershipTier?: number | null;
  friendCodeDiscountPct?: number; // 0–100
  promoCodeDiscountPct?: number;  // replaces a smaller member discount
  creditsRequested?: number;       // EUR user wants to spend
  creditBalance?: number;          // EUR user actually has
  usePriorityCredit?: boolean;     // member redeems a free priority slot
  prioritySurcharge?: number;      // EUR amount that would be charged for priority
  /** Flat, non-discountable fees already included in `subtotal` (e.g. the €5 priority fee). */
  flatFee?: number;
}

export interface MembershipDiscountResult {
  memberDiscount: number;       // EUR off
  friendDiscount: number;       // EUR off
  promoDiscount: number;        // EUR off
  creditsApplied: number;       // EUR off (capped to credit cap & balance)
  priorityWaived: number;       // EUR off (priority becomes free)
  total: number;                // final total ≥ 0
  savings: number;              // discounts and waived fees, excluding credits
}

export function applyMembershipDiscounts(
  input: MembershipDiscountInput,
): MembershipDiscountResult {
  const rawSubtotal = Math.max(0, input.subtotal);
  const flatFee = Math.max(0, Math.min(rawSubtotal, round2(input.flatFee ?? 0)));
  // Flat fees (priority) are never discounted — strip them out, add back at the end.
  const subtotal = round2(rawSubtotal - flatFee);

  const tierCfg = input.isMember ? getTier(input.membershipTier ?? 2) : null;
  const discountPct = tierCfg?.discountPercent ?? 0;
  const memberSaving = round2(subtotal * (discountPct / 100));
  const promoPct = Math.max(0, Math.min(100, input.promoCodeDiscountPct ?? 0));
  const promoSaving = round2(subtotal * (promoPct / 100));
  // Keep the promotion unused when membership already gives the same price.
  const promoDiscount = promoSaving > memberSaving ? promoSaving : 0;
  const memberDiscount = promoDiscount ? 0 : memberSaving;

  const friendPct = promoPct ? 0 : Math.max(0, Math.min(100, input.friendCodeDiscountPct ?? 0));
  const friendDiscount = round2((subtotal - memberDiscount) * (friendPct / 100));

  const priorityWaived = input.isMember && input.usePriorityCredit
    ? round2(input.prioritySurcharge ?? 0)
    : 0;

  const savings = round2(memberDiscount + friendDiscount + promoDiscount + priorityWaived);
  const afterDiscounts = Math.max(0, subtotal - memberDiscount - friendDiscount - promoDiscount - priorityWaived);

  const creditCap = round2(afterDiscounts * (MEMBERSHIP.creditCapPercent / 100));
  const requested = Math.max(0, input.creditsRequested ?? 0);
  const balance = Math.max(0, input.creditBalance ?? 0);
  const creditsApplied = round2(Math.min(requested, balance, creditCap));

  const total = Math.max(0, round2(afterDiscounts - creditsApplied + flatFee));

  return { memberDiscount, friendDiscount, promoDiscount, creditsApplied, priorityWaived, total, savings };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
