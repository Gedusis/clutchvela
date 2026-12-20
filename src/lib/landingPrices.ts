import { MIN_BOOST_PRICE, MAP_STEP_PRICES, VALORANT_STEP_PRICES, levelPrice } from "../../supabase/functions/_shared/pricing";
import { coachingQuote } from "@/data/coachingPackages";

// First purchasable single step at the standard EU solo rate, before extras.
function startingStep(steps: number[]) {
  return Math.min(...steps.filter(price => price >= MIN_BOOST_PRICE));
}
function firstLevel(game: "valorant" | "cs2") {
  return levelPrice({game,service:"leveling",region:"EU",mode:"solo",fromIndex:1,toIndex:2,priority:false,addOns:[]}).total;
}
const coaching = coachingQuote("demo").total;
const prices: Record<string,number|null> = {
  "val-0": startingStep(VALORANT_STEP_PRICES),
  "val-1": firstLevel("valorant"),
  "val-2": coaching,
  "cs-0": MIN_BOOST_PRICE,
  "cs-1": startingStep(MAP_STEP_PRICES),
  "cs-2": coaching,
  "cs-3": coaching,
  "cs-4": firstLevel("cs2"),
};

export function showLandingPrices(root: ParentNode) {
  const euro = new Intl.NumberFormat("en-IE",{style:"currency",currency:"EUR"});
  root.querySelectorAll<HTMLElement>("#catalog [data-service]").forEach(row => {
    const value = prices[row.dataset.service ?? ""];
    const label = row.querySelector(".servicePrice");
    if (label) label.textContent = value == null ? "Get a quote" : "From " + euro.format(value);
  });
}
