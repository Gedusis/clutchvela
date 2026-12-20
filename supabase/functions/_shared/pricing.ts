import {coachingQuote,type CoachingPlan,type CoachingFocus} from "./coaching.ts";
import {levelGoal,levelLimit} from "./levelGoal.ts";
// ClutchVela pricing data — edit values here to update site-wide

// Rank emblem images — per-tier where available, falls back to tier-family image.
// To add/replace a rank image: drop it into src/assets/ranks/valorant/<rank>-<tier>.png
// and import it below.
const vIron1 = "/ranks/valorant/iron-1.png";
const vIron2 = "/ranks/valorant/iron-2.png";
const vIron3 = "/ranks/valorant/iron-3.png";
const vBronze1 = "/ranks/valorant/bronze-1.png";
const vBronze2 = "/ranks/valorant/bronze-2.png";
const vBronze3 = "/ranks/valorant/bronze-3.png";
const vSilver1 = "/ranks/valorant/silver-1.png";
const vSilver2 = "/ranks/valorant/silver-2.png";
const vSilver3 = "/ranks/valorant/silver-3.png";
const vGold1 = "/ranks/valorant/gold-1.png";
const vGold2 = "/ranks/valorant/gold-2.png";
const vGold3 = "/ranks/valorant/gold-3.png";
const vPlatinum1 = "/ranks/valorant/platinum-1.png";
const vPlatinum2 = "/ranks/valorant/platinum-2.png";
const vPlatinum3 = "/ranks/valorant/platinum-3.png";
const vDiamond1 = "/ranks/valorant/diamond-1.png";
const vDiamond2 = "/ranks/valorant/diamond-2.png";
const vDiamond3 = "/ranks/valorant/diamond-3.png";
const vAscendant1 = "/ranks/valorant/ascendant-1.png";
const vAscendant2 = "/ranks/valorant/ascendant-2.png";
const vAscendant3 = "/ranks/valorant/ascendant-3.png";
const vImmortal1 = "/ranks/valorant/immortal-1.png";
const vImmortal2 = "/ranks/valorant/immortal-2.png";
const vImmortal3 = "/ranks/valorant/immortal-3.png";
const vRadiant = "/ranks/valorant/radiant.png";
// Real CS2 matchmaking rank icons (Silver I → Global Elite)
const cs1 = "/ranks/cs2-real/1.svg";
const cs2 = "/ranks/cs2-real/2.svg";
const cs3 = "/ranks/cs2-real/3.svg";
const cs4 = "/ranks/cs2-real/4.svg";
const cs5 = "/ranks/cs2-real/5.svg";
const cs6 = "/ranks/cs2-real/6.svg";
const cs7 = "/ranks/cs2-real/7.svg";
const cs8 = "/ranks/cs2-real/8.svg";
const cs9 = "/ranks/cs2-real/9.svg";
const cs10 = "/ranks/cs2-real/10.svg";
const cs11 = "/ranks/cs2-real/11.svg";
const cs12 = "/ranks/cs2-real/12.svg";
const cs13 = "/ranks/cs2-real/13.svg";
const cs14 = "/ranks/cs2-real/14.svg";
const cs15 = "/ranks/cs2-real/15.svg";
const cs16 = "/ranks/cs2-real/16.svg";
const cs17 = "/ranks/cs2-real/17.svg";
const cs18 = "/ranks/cs2-real/18.svg";

export type Region = "EU" | "NA";
export type BoostMode = "solo" | "duo";
export type GameId = "valorant" | "cs2";
export type ServiceType = "leveling" | "rank" | "wingman" | "map" | "wins" | "placement" | "coaching" | "faceit";

/** Placement games — a single one-time flat payment (no bundle pricing). */
export const PLACEMENT_FLAT_PRICE = 30;

export interface Rank {
  id: string;
  name: string;
  tier: string; // e.g. "I", "II", "III"
  color: string; // hex/hsl for UI accent
  image?: string; // rank emblem (Valorant + CS2 wingman/map). CS2 Premier uses color only.
}

/* ------------------------------- VALORANT ------------------------------- */
// Ranks ordered low → high. Index used to compute price between any two.
export const VALORANT_RANKS: Rank[] = [
  { id: "iron-1",        name: "Iron",        tier: "I",   color: "#6b6b6b", image: vIron1 },
  { id: "iron-2",        name: "Iron",        tier: "II",  color: "#6b6b6b", image: vIron2 },
  { id: "iron-3",        name: "Iron",        tier: "III", color: "#6b6b6b", image: vIron3 },
  { id: "bronze-1",      name: "Bronze",      tier: "I",   color: "#a86b3a", image: vBronze1 },
  { id: "bronze-2",      name: "Bronze",      tier: "II",  color: "#a86b3a", image: vBronze2 },
  { id: "bronze-3",      name: "Bronze",      tier: "III", color: "#a86b3a", image: vBronze3 },
  { id: "silver-1",      name: "Silver",      tier: "I",   color: "#c5cdd6", image: vSilver1 },
  { id: "silver-2",      name: "Silver",      tier: "II",  color: "#c5cdd6", image: vSilver2 },
  { id: "silver-3",      name: "Silver",      tier: "III", color: "#c5cdd6", image: vSilver3 },
  { id: "gold-1",        name: "Gold",        tier: "I",   color: "#e8b94a", image: vGold1 },
  { id: "gold-2",        name: "Gold",        tier: "II",  color: "#e8b94a", image: vGold2 },
  { id: "gold-3",        name: "Gold",        tier: "III", color: "#e8b94a", image: vGold3 },
  { id: "platinum-1",    name: "Platinum",    tier: "I",   color: "#3fbac2", image: vPlatinum1 },
  { id: "platinum-2",    name: "Platinum",    tier: "II",  color: "#3fbac2", image: vPlatinum2 },
  { id: "platinum-3",    name: "Platinum",    tier: "III", color: "#3fbac2", image: vPlatinum3 },
  { id: "diamond-1",     name: "Diamond",     tier: "I",   color: "#a36cf2", image: vDiamond1 },
  { id: "diamond-2",     name: "Diamond",     tier: "II",  color: "#a36cf2", image: vDiamond2 },
  { id: "diamond-3",     name: "Diamond",     tier: "III", color: "#a36cf2", image: vDiamond3 },
  { id: "ascendant-1",   name: "Ascendant",   tier: "I",   color: "#3fc285", image: vAscendant1 },
  { id: "ascendant-2",   name: "Ascendant",   tier: "II",  color: "#3fc285", image: vAscendant2 },
  { id: "ascendant-3",   name: "Ascendant",   tier: "III", color: "#3fc285", image: vAscendant3 },
  { id: "immortal-1",    name: "Immortal",    tier: "I",   color: "#d24b6f", image: vImmortal1 },
  { id: "immortal-2",    name: "Immortal",    tier: "II",  color: "#d24b6f", image: vImmortal2 },
  { id: "immortal-3",    name: "Immortal",    tier: "III", color: "#d24b6f", image: vImmortal3 },
  { id: "radiant",       name: "Radiant",     tier: "",    color: "#fff5b8", image: vRadiant },
];

// Cost (€) to advance ONE division — index N = cost from rank[N] to rank[N+1].
// Discord price list: EUR per division through Immortal 3.
// Radiant is not listed in that chart, so its existing rate is retained.
export const VALORANT_STEP_PRICES: number[] = [
  1.30, 1.30, 2.40,           // iron 1→2, 2→3, 3→bronze 1
  2.70, 2.70, 3.30,           // bronze 1→2, 2→3, 3→silver 1
  3.30, 3.30, 3.30,           // silver 1→2, 2→3, 3→gold 1
  3.70, 3.70, 4.60,           // gold 1→2, 2→3, 3→platinum 1
  5.50, 5.70, 8.60,           // platinum 1→2, 2→3, 3→diamond 1
  10.20, 12.00, 18.00,        // diamond 1→2, 2→3, 3→ascendant 1 (= €40.20)
  23.00, 27.00,              // ascendant 1→2, 2→3
  30.00, 39.00, 49.00,        // ascendant 3→immortal 1, immortal 1→2, 2→3
  106.91,                    // immortal 3 → radiant (existing rate)
];

/** Per-RR price (EUR) for grinding RR while at Immortal 3 / Radiant. */
export const VALORANT_RADIANT_RR_PRICE = 1.07;

/* ---------------------------------- CS2 --------------------------------- */
// Premier rating tiers (placeholder pricing — easy to edit)
export const CS2_RANKS: Rank[] = [
  { id: "cs-1000",  name: "Premier", tier: "1,000",  color: "#9bb5cc" },
  { id: "cs-5000",  name: "Premier", tier: "5,000",  color: "#9bb5cc" },
  { id: "cs-10000", name: "Premier", tier: "10,000", color: "#79c4f2" },
  { id: "cs-15000", name: "Premier", tier: "15,000", color: "#79c4f2" },
  { id: "cs-20000", name: "Premier", tier: "20,000", color: "#b574f0" },
  { id: "cs-25000", name: "Premier", tier: "25,000", color: "#b574f0" },
  { id: "cs-30000", name: "Premier", tier: "30,000", color: "#f0a04b" },
  { id: "cs-35000", name: "Premier", tier: "35,000", color: "#f0a04b" },
  { id: "cs-40000", name: "Premier", tier: "40,000+", color: "#ff5e5e" },
];

export const CS2_STEP_PRICES: number[] = [
  // ×1.5 markup applied site-wide (CS2 Premier rank boost).
  18.00, 27.00, 40.50, 56.25, 78.75, 108.00, 146.25, 202.50,
];

/**
 * Eldorado-style: price ANY Premier rating range (e.g. 8,200 → 18,500).
 * We integrate the per-1k-rating cost curve, which rises smoothly across the
 * existing CS2_STEP_PRICES tiers so the math stays consistent with the
 * dropdown-based pricing for the same endpoints.
 *
 * Curve: each "tier" (1k, 5k, 10k, 15k, 20k, 25k, 30k, 35k, 40k+) has a per-1k
 * cost derived from CS2_STEP_PRICES. We linearly interpolate between tier
 * anchors so a 1-rating change always has a price.
 */
export const CS2_PREMIER_TIERS = [1000, 5000, 10000, 15000, 20000, 25000, 30000, 35000, 40000];

/** Per-1,000-rating prices anchored on each tier endpoint. */
const CS2_PREMIER_PER_1K: number[] = (() => {
  // step[i] is the cost to go from CS2_PREMIER_TIERS[i] -> [i+1].
  // Per-1k = step / (delta in thousands).
  const arr: number[] = [];
  for (let i = 0; i < CS2_STEP_PRICES.length; i++) {
    const delta = (CS2_PREMIER_TIERS[i + 1] - CS2_PREMIER_TIERS[i]) / 1000;
    arr.push(CS2_STEP_PRICES[i] / delta);
  }
  return arr;
})();

/** Cumulative cost to reach a given rating from rating 0 (extrapolated below 1k). */
function csPremierCumulative(rating: number): number {
  if (rating <= CS2_PREMIER_TIERS[0]) {
    // Below 1k: charge at the first-tier per-1k rate.
    return Math.max(0, rating) / 1000 * CS2_PREMIER_PER_1K[0];
  }
  let total = (CS2_PREMIER_TIERS[0] / 1000) * CS2_PREMIER_PER_1K[0];
  for (let i = 0; i < CS2_PREMIER_TIERS.length - 1; i++) {
    const lo = CS2_PREMIER_TIERS[i];
    const hi = CS2_PREMIER_TIERS[i + 1];
    const rate = CS2_PREMIER_PER_1K[i];
    if (rating >= hi) {
      total += ((hi - lo) / 1000) * rate;
    } else {
      total += ((rating - lo) / 1000) * rate;
      return total;
    }
  }
  // Above last anchor: keep the top per-1k rate.
  const top = CS2_PREMIER_TIERS[CS2_PREMIER_TIERS.length - 1];
  if (rating > top) total += ((rating - top) / 1000) * CS2_PREMIER_PER_1K[CS2_PREMIER_PER_1K.length - 1];
  return total;
}

/** Base price (EUR) to boost between two arbitrary CS2 Premier ratings. */
export function calcCs2PremierBase(fromRating: number, toRating: number): number {
  const a = Math.max(0, Math.min(fromRating, toRating));
  const b = Math.max(fromRating, toRating);
  return Math.max(0, csPremierCumulative(b) - csPremierCumulative(a));
}

/* --------------------------- FULL CS2 RANK LIST --------------------------- */
// Official 18-tier CS:GO/CS2 matchmaking ranks. Used for Wingman + per-map ranking.
const CS2_FULL_RANKS_DEF: { name: string; image: string; color: string }[] = [
  { name: "Silver I",                       image: cs1,  color: "#c5cdd6" },
  { name: "Silver II",                      image: cs2,  color: "#c5cdd6" },
  { name: "Silver III",                     image: cs3,  color: "#c5cdd6" },
  { name: "Silver IV",                      image: cs4,  color: "#c5cdd6" },
  { name: "Silver Elite",                   image: cs5,  color: "#a8b3bd" },
  { name: "Silver Elite Master",            image: cs6,  color: "#a8b3bd" },
  { name: "Gold Nova I",                    image: cs7,  color: "#e8b94a" },
  { name: "Gold Nova II",                   image: cs8,  color: "#e8b94a" },
  { name: "Gold Nova III",                  image: cs9,  color: "#e8b94a" },
  { name: "Gold Nova Master",               image: cs10, color: "#e8a134" },
  { name: "Master Guardian I",              image: cs11, color: "#79c4f2" },
  { name: "Master Guardian II",             image: cs12, color: "#5a9bdc" },
  { name: "Master Guardian Elite",          image: cs13, color: "#3a7fc4" },
  { name: "Distinguished Master Guardian",  image: cs14, color: "#a36cf2" },
  { name: "Legendary Eagle",                image: cs15, color: "#b574f0" },
  { name: "Legendary Eagle Master",         image: cs16, color: "#c989f7" },
  { name: "Supreme Master First Class",     image: cs17, color: "#d24b6f" },
  { name: "Global Elite",                   image: cs18, color: "#fff5b8" },
];

const buildCsRanks = (prefix: string): Rank[] =>
  CS2_FULL_RANKS_DEF.map((r, i) => ({
    id: `${prefix}-${i + 1}`,
    name: r.name,
    tier: "",
    color: r.color,
    image: r.image,
  }));

/* ----------------------------- CS2 WINGMAN ----------------------------- */
export const WINGMAN_RANKS: Rank[] = buildCsRanks("wm");
// 17 step prices: cost to climb from rank N → N+1 across the 18 ranks. Smooth exponential curve.
export const WINGMAN_STEP_PRICES: number[] = [
  4.5, 5.0, 6.0, 7.5, 9.0, 11.0, 13.5, 16.5, 20.0, 24.0, 29.0, 35.0, 42.0, 51.0, 61.0, 73.0, 87.0,
];

/* ----------------------------- MAP RANKS (CS2) ----------------------------- */
// Per-map ranking — full 18-tier ladder.
export const CS2_MAPS: { id: string; name: string }[] = [
  { id: "mirage",   name: "Mirage" },
  { id: "inferno",  name: "Inferno" },
  { id: "dust2",    name: "Dust II" },
  { id: "nuke",     name: "Nuke" },
  { id: "ancient",  name: "Ancient" },
  { id: "anubis",   name: "Anubis" },
  { id: "vertigo",  name: "Vertigo" },
  { id: "overpass", name: "Overpass" },
  { id: "train", name: "Train" },
  { id: "cache", name: "Cache" },
  { id: "cobblestone", name: "Cobblestone" },
  { id: "office", name: "Office" },
  { id: "italy", name: "Italy" },
];
export const MAP_RANKS: Rank[] = buildCsRanks("mr");
// Map ranking is faster to climb than Wingman → ~80% of Wingman pricing per step.
export const MAP_STEP_PRICES: number[] = WINGMAN_STEP_PRICES.map((p) => +(p * 0.8).toFixed(2));

/* ----------------------------- BOOST BY WINS ----------------------------- */
// Win Boost pricing: (rank-boost step price × 1.5) ÷ 5 = price per win,
// then reduced slightly by how much RR the player already has in the tier.
export const WIN_PRICE_MIN = 3.5;
export const WIN_PRICE_MAX = 17.0;

/** Win Boost formula constants. */
export const WIN_STEP_MULTIPLIER = 1.5;
export const WINS_PER_STEP = 5;
/** Max share of the per-win price that current RR can shave off (at full RR). */
export const WIN_RR_MAX_DISCOUNT = 0.2;
/** Flat per-win price for Immortal 3 → Radiant grinding. */
export const RADIANT_WIN_PRICE = 24.95;

/** Buy 10 wins → get 1 free (applies per full block of 10). */
export function winsWithBonus(wins: number): number {
  const w = Math.max(0, Math.floor(wins));
  return w + Math.floor(w / 10);
}
export function freeWins(wins: number): number {
  return winsWithBonus(wins) - Math.max(0, Math.floor(wins));
}

const IMMORTAL_1_INDEX = 21;
const IMMORTAL_2_INDEX = 22;
const IMMORTAL_3_INDEX = 23;

/**
 * Allowed RR range for a Valorant rank.
 * Below Immortal, 100 RR is impossible (you'd already be promoted).
 * Immortal 2 starts at 100 RR, Immortal 3 at 200 RR.
 */
export function valorantRRRange(rankIndex: number): { min: number; max: number } {
  if (rankIndex >= IMMORTAL_3_INDEX) return { min: 200, max: 449 };
  if (rankIndex === IMMORTAL_2_INDEX) return { min: 100, max: 199 };
  if (rankIndex === IMMORTAL_1_INDEX) return { min: 0, max: 99 };
  return { min: 0, max: 95 };
}

/** Clamp an RR value into the valid range for the given rank. */
export function clampRR(rankIndex: number, rr: number): number {
  const { min, max } = valorantRRRange(rankIndex);
  return Math.max(min, Math.min(max, Math.round(rr)));
}

/** Per-win € price as a function of "how high" the player currently is (0..1). */
function priceFromProgress(p: number): number {
  const c = Math.max(0, Math.min(1, p));
  // Slight ease so mid-elo isn't priced too aggressively.
  const eased = Math.pow(c, 1.25);
  return +(WIN_PRICE_MIN + (WIN_PRICE_MAX - WIN_PRICE_MIN) * eased).toFixed(2);
}

/**
 * Valorant per-win price:
 *   (rank-boost step price for the current rank × 1.5) ÷ 5,
 * discounted by up to 20% based on how much RR is already banked.
 * Immortal 3 → Radiant is a flat €35 per win.
 */
export function valorantWinPrice(rankIndex: number, rr: number): number {
  const idx = Math.max(0, Math.min(VALORANT_RANKS.length - 1, rankIndex));
  if (idx >= IMMORTAL_3_INDEX) return RADIANT_WIN_PRICE;
  const step = VALORANT_STEP_PRICES[idx] ?? VALORANT_STEP_PRICES[VALORANT_STEP_PRICES.length - 1];
  const base = (step * WIN_STEP_MULTIPLIER) / WINS_PER_STEP;
  const { min, max } = valorantRRRange(idx);
  const span = Math.max(1, max - min + 1);
  const progress = Math.max(0, Math.min(1, (clampRR(idx, rr) - min) / span));
  return +(base * (1 - WIN_RR_MAX_DISCOUNT * progress)).toFixed(2);
}

/** CS2: numeric Premier rating ~ 0..30000+ used as elo proxy. */
export function cs2WinPrice(currentRating: number): number {
  const ceil = 30000;
  return priceFromProgress(Math.max(0, currentRating) / ceil);
}

// Legacy fallback (kept for any callsite that hasn't been migrated yet).
export const WIN_PRICES: Record<GameId, number> = { valorant: 7.20, cs2: 7.50 };
export const WINS_OPTIONS = [1, 3, 5, 10, 15, 20];

/* ----------------------------- MULTIPLIERS ----------------------------- */
export const REGION_MULTIPLIER: Record<Region, number> = { EU: 1, NA: 1.5 };
export const MODE_MULTIPLIER: Record<BoostMode, number> = { solo: 1, duo: 2 };
export const ADDON_MULTIPLIER = 0.2; // each add-on = +20%
export const PRIORITY_FEE = 5; // flat €

/** Minimum total price for any boost purchase. */
export const MIN_BOOST_PRICE = 3;

/** Minimum current Premier rating required to purchase a CS2 Premier Boost. */
export const PREMIER_MIN_RATING = 100;

export interface AddOn {
  id: string;
  label: string;
  description: string;
  labelKey: string;
  descriptionKey: string;
}
export const ADDONS: AddOn[] = [
  { id: "specific-agent",  label: "Specific Agent",  description: "Booster plays only your chosen agent.", labelKey: "services.addons.specificAgent.label", descriptionKey: "services.addons.specificAgent.description" },
  { id: "stream",          label: "Stream Games",    description: "Watch every game live on a private stream.", labelKey: "services.addons.streamGames.label", descriptionKey: "services.addons.streamGames.description" },
  { id: "appear-offline",  label: "Appear Offline",  description: "Booster stays invisible to your friends.", labelKey: "services.addons.appearOffline.label", descriptionKey: "services.addons.appearOffline.description" },
  { id: "extra-win",       label: "+1 Win After Boost", description: "Booster plays one extra win after reaching your goal.", labelKey: "services.addons.extraWin.label", descriptionKey: "services.addons.extraWin.description" },
];

/* ------------------------------- BUNDLES ------------------------------- */
export function getAddOns(game: GameId): AddOn[] {
  return ADDONS.filter(addOn => addOn.id !== "specific-agent" || game === "valorant");
}

export interface Bundle {
  id: string;
  game: GameId;
  title: string;
  fromRankId: string;
  toRankId: string;
  originalPrice: number;
  bundlePrice: number;
  badge?: string;
  service?: 'rank'|'map';
  fromRating?: number;
  toRating?: number;
}
// Original totals derive from the step prices; Valorant bundle offers match Discord.
const sumSteps = (fromIdx: number, toIdx: number) =>
  VALORANT_STEP_PRICES.slice(fromIdx, toIdx).reduce((a, b) => a + b, 0);
const round2 = (n: number) => Math.round(n * 100) / 100;

const ironSilverOrig   = round2(sumSteps(0, 6));   // iron-1 → silver-1
const silverPlatOrig   = round2(sumSteps(6, 12));  // silver-1 → platinum-1
const goldDiamondOrig  = round2(sumSteps(9, 15));  // gold-1 → diamond-1

export const BUNDLES: Bundle[] = [
  { id: "iron-silver",   game: "valorant", title: "Iron 1 → Silver 1",     fromRankId: "iron-1",   toRankId: "silver-1",   originalPrice: ironSilverOrig,  bundlePrice: 11, badge: "Starter" },
  { id: "silver-plat",   game: "valorant", title: "Silver 1 → Platinum 1", fromRankId: "silver-1", toRankId: "platinum-1", originalPrice: silverPlatOrig,  bundlePrice: 19, badge: "Most popular" },
  { id: "gold-diamond",  game: "valorant", title: "Gold 1 → Diamond 1",    fromRankId: "gold-1",   toRankId: "diamond-1",  originalPrice: goldDiamondOrig, bundlePrice: 28, badge: "Best value" },
  ...([[5000,10000],[10000,15000],[15000,20000]] as const).map(([from,to],index):Bundle=>{const originalPrice=round2(calcCs2PremierBase(from,to));return {id:`cs2-premier-${from}-${to}`,game:'cs2',service:'rank',title:`${from.toLocaleString('en-US')} → ${to.toLocaleString('en-US')} Premier`,fromRankId:`cs-${from}`,toRankId:`cs-${to}`,fromRating:from,toRating:to,originalPrice,bundlePrice:round2(originalPrice*.85),badge:['Starter','Balanced','Advanced'][index]};}),
  ...([[0,6],[6,10],[10,14]] as const).map(([from,to],index):Bundle=>{const originalPrice=round2(getStepPrices('cs2','map').slice(from,to).reduce((sum,price)=>sum+price,0));const ranks=getRanks('cs2','map');return {id:`cs2-competitive-${from+1}-${to+1}`,game:'cs2',service:'map',title:`${ranks[from].name} → ${ranks[to].name}`,fromRankId:ranks[from].id,toRankId:ranks[to].id,originalPrice,bundlePrice:round2(originalPrice*.85),badge:['Starter','Balanced','Advanced'][index]};}),
];

/* ----------------------------- CALCULATION ----------------------------- */
export interface CalcInput {
  coaching?: {plan:CoachingPlan;focus:CoachingFocus};
  game: GameId;
  service?: ServiceType;        // defaults to "rank"
  fromIndex?: number;
  toIndex?: number;
  wins?: number;                // for service === "wins"
  /** Current rank index (Valorant) for dynamic win-boost pricing. */
  winFromRankIndex?: number;
  /** Current RR within tier 0..100 (Valorant) for dynamic win-boost pricing. */
  winFromRR?: number;
  /** Current Premier rating (CS2) for dynamic win-boost pricing. */
  winFromRating?: number;
  mapId?: string;               // for service === "map" (UI only — affects label)
  /** Placement package id (service === "placement"). */
  placementId?: string;
  /** CS2 Premier numeric rating override — when set, ignores fromIndex/toIndex. */
  fromRating?: number;
  toRating?: number;
  region: Region;
  mode: BoostMode;
  addOns: string[];
  priority: boolean;
}

export function getRanks(game: GameId, service: ServiceType = "rank"): Rank[] {
  if (service === "wingman") return WINGMAN_RANKS;
  if (service === "map") return MAP_RANKS;
  return game === "valorant" ? VALORANT_RANKS : CS2_RANKS;
}

export function getStepPrices(game: GameId, service: ServiceType = "rank"): number[] {
  if (service === "wingman") return WINGMAN_STEP_PRICES;
  if (service === "map") return MAP_STEP_PRICES;
  return game === "valorant" ? VALORANT_STEP_PRICES : CS2_STEP_PRICES;
}


// Prices are in euro cents. Interpolate the package totals so buying one
// more level never makes the order cheaper. Keep the final volume rate.
export const LEVEL_EXTRAS = {self:60,agents:15,priority:25,streamCents:699} as const;
const levelPackages = [[1,349],[5,1599],[10,2999],[19,4999]] as const;
export function levelBaseCents(game: GameId, count:number){
 if(!Number.isSafeInteger(count)||count<1||count>=levelLimit(game))throw Error("Invalid level count");
 if(game==="cs2")return count*299;
 for(let i=1;i<levelPackages.length;i++){
  const [end,price]=levelPackages[i], [start,previous]=levelPackages[i-1];
  if(count<=end)return previous+Math.round((count-start)*(price-previous)/(end-start));
 }
 const [levels,cents]=levelPackages[levelPackages.length-1];
 return Math.round(count*cents/levels);
}

export function levelPrice(input:CalcInput){
 const goal=levelGoal(input.game,String(input.fromIndex),String(input.toIndex));
 if(!goal||input.addOns.some(id=>id!=="stream"&&!(id==="specific-agent"&&input.game==="valorant")))
  throw Error("Invalid leveling options");
 const base=levelBaseCents(input.game,goal.gain);
 const regular=levelBaseCents(input.game,1)*goal.gain;
 const breakdown:{label:string;amount:number}[]=[];
 let total=0;
 function add(label:string,cents:number){
  if(!cents)return;
  total+=cents;
  breakdown.push({label,amount:cents/100});
 }
 add("base",regular);
 add("volume",base-regular);
 if(input.mode==="duo")add("self",Math.round(base*LEVEL_EXTRAS.self/100));
 if(input.addOns.includes("specific-agent"))add("agents",Math.round(base*LEVEL_EXTRAS.agents/100));
 if(input.addOns.includes("stream"))add("stream",LEVEL_EXTRAS.streamCents);
 if(input.priority)add("priority",Math.round(base*LEVEL_EXTRAS.priority/100));
 add("minimum",Math.max(0,MIN_BOOST_PRICE*100-total));
 return {base:base/100,total:total/100,breakdown};
}

export function priorityAmount(input:CalcInput){
 if(!input.priority)return 0;
 return input.service==="leveling"
  ?Math.round(levelBaseCents(input.game,Number(input.toIndex)-Number(input.fromIndex))*LEVEL_EXTRAS.priority/100)/100
  :PRIORITY_FEE;
}

export function calcBoostPrice(input: CalcInput): {
  base: number;
  total: number;
  breakdown: { label: string; amount: number }[];
} {
  const service: ServiceType = input.service ?? "rank";
  if(service==="coaching"||service==="faceit"){
    if(!input.coaching||input.priority||(service==="faceit"&&input.game!=="cs2"))throw Error("Invalid coaching order");
    const {total}=coachingQuote(input.coaching.plan,input.addOns);
    return {base:total,total,breakdown:[{label:input.coaching.plan,amount:total}]};
  }
  if(service==="leveling")return levelPrice(input);
  let base = 0;

  if (service === "wins") {
    const w = Math.max(0, input.wins ?? 0);
    const perWin =
      input.game === "valorant"
        ? valorantWinPrice(input.winFromRankIndex ?? 0, input.winFromRR ?? 0)
        : cs2WinPrice(input.winFromRating ?? 0);
    base = w * perWin;
  } else if (service === "placement") {
    base = PLACEMENT_FLAT_PRICE;
  } else if (input.game === "cs2" && service === "rank"
             && typeof input.fromRating === "number" && typeof input.toRating === "number") {
    base = calcCs2PremierBase(input.fromRating, input.toRating);
  } else {
    const steps = getStepPrices(input.game, service);
    const from = input.fromIndex ?? 0;
    const to = input.toIndex ?? from + 1;
    for (let i = from; i < to && i < steps.length; i++) {
      base += steps[i];
    }
  }

  const regionMult = REGION_MULTIPLIER[input.region];
  const modeMult = MODE_MULTIPLIER[input.mode];
  const addonMult = 1 + input.addOns.length * ADDON_MULTIPLIER;

  let total = base * regionMult * modeMult * addonMult;
  if (input.priority) total += PRIORITY_FEE;

  const breakdown = [
    { label: "Base price", amount: base },
  ];
  if (regionMult !== 1) breakdown.push({ label: `Region ${input.region} (×${regionMult})`, amount: base * (regionMult - 1) });
  if (modeMult !== 1) breakdown.push({ label: `Duo boost (×${modeMult})`, amount: base * regionMult * (modeMult - 1) });
  if (input.addOns.length) breakdown.push({ label: `Add-ons ×${input.addOns.length} (+${input.addOns.length * 20}%)`, amount: base * regionMult * modeMult * (addonMult - 1) });
  if (input.priority) breakdown.push({ label: "Priority order", amount: PRIORITY_FEE });

  return { base, total, breakdown };
}



