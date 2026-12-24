import { BUNDLES, VALORANT_RANKS, MIN_BOOST_PRICE, MAP_STEP_PRICES, VALORANT_STEP_PRICES, levelPrice } from "../../supabase/functions/_shared/pricing";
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

  const link = root.querySelector<HTMLAnchorElement>(".gameCardHighlight");
  const route = link?.querySelector(".climbRoute");
  const rate = link?.querySelector(".climbRate");
  const offer = BUNDLES.find(b => b.id === "iron-silver" && b.game === "valorant");
  if (!link || !route || !rate || !offer) return;
  const from = VALORANT_RANKS.find(r => r.id === offer.fromRankId);
  const to = VALORANT_RANKS.find(r => r.id === offer.toRankId);
  if (!from || !to) return;
  const medal = document.createElement("img");
  medal.src = to.image;
  medal.alt = "";
  medal.width = medal.height = 52;
  const title = document.createElement("strong");
  title.textContent = from.name+" "+from.tier+" → "+to.name+" "+to.tier;
  const terms = document.createElement("small");
  terms.textContent = "EU Solo bundle";
  const price = document.createElement("strong");
  price.textContent = euro.format(offer.bundlePrice);
  const savings = document.createElement("small");
  savings.textContent = "Save " + euro.format(offer.originalPrice - offer.bundlePrice);
  route.replaceChildren(medal, title, terms);
  rate.replaceChildren(price, savings);
  link.href = "/bundles/" + offer.id;
  link.hidden = false;
}
