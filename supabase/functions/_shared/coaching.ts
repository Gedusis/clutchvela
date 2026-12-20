export const COACHING_PLANS = ["demo","single","weekly","monthly"] as const;
export const COACHING_FOCUS = ["aim","sense","analysis","live"] as const;
export const COACHING_ADDONS = ["voice","written"] as const;
export type CoachingPlan = typeof COACHING_PLANS[number];
export type CoachingFocus = typeof COACHING_FOCUS[number];
export type CoachingAddon = typeof COACHING_ADDONS[number];

export const COACHING_PACKAGES = {
  singleSessionCents: 1500,
  demoMultiplier: 0.5,
  plans: {
    demo: {sessions:1, discount:0, minutes:30},
    single: {sessions:1, discount:0, minutes:60},
    weekly: {sessions:3, discount:0.08, minutes:60},
    monthly: {sessions:12, discount:0.20, minutes:60},
  },
} as const;

// Both feedback preferences are included. Packages are one-time purchases.
export function coachingQuote(plan:CoachingPlan, addons:readonly string[] = []) {
  if (!COACHING_PLANS.includes(plan) || new Set(addons).size!==addons.length ||
      addons.some(key=>!COACHING_ADDONS.some(option=>option===key))) throw Error("Invalid coaching options");
  const {sessions,discount,minutes}=COACHING_PACKAGES.plans[plan];
  const ratio=plan==="demo"?COACHING_PACKAGES.demoMultiplier:1-discount;
  const cents=Math.round(COACHING_PACKAGES.singleSessionCents*ratio);
  return {sessions,minutes,ratio,perSession:cents/100,total:cents*sessions/100,saving:plan==="demo"?0.5:discount};
}
