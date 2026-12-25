import { BUNDLES, CS2_MAPS, VALORANT_RANKS, getRanks, getStepPrices, levelPrice } from "../../supabase/functions/_shared/pricing";
import { coachingQuote } from "@/data/coachingPackages";
import { premierExample, premierGoal, premierStart, starterRange } from "./startingGoals";

function rankOffer(game: "valorant" | "cs2", service: "rank" | "map") {
  const [from, to] = starterRange(game, service);
  const ranks = getRanks(game, service);
  const name = (index: number) => [ranks[index].name, ranks[index].tier].filter(Boolean).join(" ");
  const map = service === "map" ? CS2_MAPS[0].name + " · " : "";
  return { total: getStepPrices(game, service)[from], goal: map + name(from) + " → " + name(to) };
}

function levelOffer(game: "valorant" | "cs2") {
  const { total } = levelPrice({game,service:"leveling",region:"EU",mode:"solo",fromIndex:1,toIndex:2,priority:false,addOns:[]});
  return { total, goal: "Level 1 → 2" };
}

const demo = coachingQuote("demo");
const coaching = { total: demo.total, goal: demo.minutes + " min demo session" };
const prices: Record<string, { total: number | null; goal: string }> = {
  "val-0": rankOffer("valorant", "rank"),
  "val-1": levelOffer("valorant"),
  "val-2": coaching,
  "cs-0": { total: premierExample.total, goal: "CS Rating " + premierStart.toLocaleString("en-US") + " → " + premierGoal.toLocaleString("en-US") },
  "cs-1": rankOffer("cs2", "map"),
  "cs-2": coaching,
  "cs-3": coaching,
  "cs-4": levelOffer("cs2"),
};

export function showLandingPrices(root: ParentNode) {
  const euro = new Intl.NumberFormat("en-IE",{style:"currency",currency:"EUR"});
  root.querySelectorAll<HTMLElement>("#catalog [data-service]").forEach(row => {
    const offer = prices[row.dataset.service ?? ""];
    const label = row.querySelector(".servicePrice");
    const example = row.querySelector(".serviceExample");
    if (label) label.textContent = offer?.total == null ? "View price" : "From " + euro.format(offer.total);
    if (example && offer) example.textContent = offer.goal;
  });

  for (const key of ["val", "cs"]) {
    const example = root.querySelector<HTMLAnchorElement>("#example-" + key);
    const service = root.querySelector<HTMLAnchorElement>('a[data-service="' + key + '-0"].service');
    const offer = prices[key + "-0"];
    if (!example || !service || offer.total == null) continue;
    const goal = document.createElement("span");
    goal.textContent = (key === "val" ? "Valorant" : "CS2 Premier") + " · " + offer.goal.replace("CS Rating ", "");
    const amount = document.createElement("strong");
    amount.textContent = euro.format(offer.total) + " · EU Solo";
    example.replaceChildren(goal, amount);
    example.href = service.href;
    example.hidden = false;
  }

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
