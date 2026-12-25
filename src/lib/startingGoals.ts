import { calcBoostPrice, getStepPrices, MIN_BOOST_PRICE, type GameId, type ServiceType } from "../../supabase/functions/_shared/pricing";

// The catalog and a fresh calculator open on the same purchasable goal.
export const premierStart = 1000, premierGoal = 1667;
export const premierExample = calcBoostPrice({
  game: "cs2", service: "rank", mode: "solo", region: "EU",
  fromRating: premierStart, toRating: premierGoal, priority: false, addOns: [],
});

export function starterRange(game: GameId, service: ServiceType) {
  const steps = getStepPrices(game, service);
  const lowest = Math.min(...steps.filter(step => step >= MIN_BOOST_PRICE));
  const from = steps.indexOf(lowest);
  return from < 0 ? [0, 3] : [from, from + 1];
}
