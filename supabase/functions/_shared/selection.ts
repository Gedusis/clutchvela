import {COACHING_FOCUS,COACHING_PLANS,coachingQuote} from "./coaching.ts";
import {levelLimit} from "./levelGoal.ts";
import {
  getAddOns,
  BUNDLES,
  CS2_MAPS,
  WINS_OPTIONS,
  calcBoostPrice,
  getRanks,
  valorantRRRange,
  winsWithBonus,
  type CalcInput,
  type GameId,
  type ServiceType,
} from "./pricing.ts";

export function readSelection(query: string) {
  const params = new URLSearchParams(query);
  function integer(key: string, min: number, max: number) {
    const raw = params.get(key);
    const value = Number(raw);
    if (
      !raw ||
      !/^\d+$/.test(raw) ||
      !Number.isSafeInteger(value) ||
      value < min ||
      value > max
    )
      throw Error("Invalid " + key);
    return value;
  }
  const game = params.get("game") as GameId;
  const service = (params.get("service") || "rank") as ServiceType;
  const region = params.get("region") || "EU";
  const mode = params.get("mode") || "solo";
  const addOns = (params.get("addons") || "").split(",").filter(Boolean);
  if(service==="coaching"||service==="faceit"){
    const allowed=["game","service","region","focus","plan","addons"];
    params.forEach((_,key)=>{
      if(!allowed.includes(key)||params.getAll(key).length!==1)throw Error("Invalid coaching selection");
    });
    const plan=COACHING_PLANS.find(key=>key===params.get("plan"));
    const focus=COACHING_FOCUS.find(key=>key===params.get("focus"));
    if(!plan||!focus||(game!=="cs2"&&game!=="valorant")||(game!=="cs2"&&service==="faceit")||
       (region!=="EU"&&region!=="NA")||addOns.join(",")!==(params.get("addons")??""))throw Error("Invalid coaching plan");
    const {sessions,minutes}=coachingQuote(plan,addOns);
    // Existing order schema uses duo for sessions where the player keeps account control.
    const input:CalcInput={game,service,region,mode:"duo",priority:false,addOns,coaching:{plan,focus}};
    const from=(service==="faceit"?"FACEIT coaching":"Online coaching")+" · "+
      ({aim:"Aim",sense:"Game sense",analysis:"Game analysis",live:"Live 1-on-1"})[focus];
    return {input,from,to:plan+" · "+sessions+" × "+minutes+" min",bundle:undefined};
  }
  if (
    !["cs2", "valorant"].includes(game) ||
    !["EU", "NA"].includes(region) ||
    !["solo", "duo"].includes(mode) ||
    !["rank", "map", "wingman", "placement", "wins", "leveling"].includes(service) ||
    (game !== "cs2" && ["wingman", "map"].includes(service)) ||
    addOns.some((key) => !getAddOns(game).some((item) => item.id === key)) ||
    new Set(addOns).size !== addOns.length
  )
    throw Error("Invalid service selection");
  const input: CalcInput = {
    game,
    service,
    region: region as CalcInput["region"],
    mode: mode as CalcInput["mode"],
    priority: params.get("priority") === "1",
    addOns,
  };
  const ranks = getRanks(game, service);
  let from = "Pre-placement",
    to = "Placement set";
  if (service === "leveling") {
    const allowed=["game","service","region","mode","from","to","addons","priority"];
    params.forEach((_,key)=>{
      if(!allowed.includes(key)||params.getAll(key).length!==1)throw Error("Invalid leveling selection");
    });
    if(addOns.some(id=>id!=="stream"&&id!=="specific-agent")||
      (params.has("priority")&&!["0","1"].includes(params.get("priority")!)))throw Error("Invalid leveling options");
    input.fromIndex=integer("from",1,levelLimit(game)-1);
    input.toIndex=integer("to",input.fromIndex+1,levelLimit(game));
    from="Level "+input.fromIndex;
    to="Level "+input.toIndex;
  } else if (service === "wins") {
    input.wins = integer("wins", 1, 20);
    if (!WINS_OPTIONS.includes(input.wins)) throw Error("Invalid wins");
    if (game === "valorant") {
      input.winFromRankIndex = integer("winRank", 0, ranks.length - 1);
      const range = valorantRRRange(input.winFromRankIndex);
      input.winFromRR = integer("winRR", range.min, range.max);
    } else input.winFromRating = integer("winRating", 0, 40000);
    from = "Win boost";
    to = winsWithBonus(input.wins) + " wins";
  } else if (game === "cs2" && service === "rank") {
    input.fromRating = integer("fromRating", 100, 39999);
    input.toRating = integer("toRating", input.fromRating + 1, 40000);
    from = "Premier " + input.fromRating;
    to = "Premier " + input.toRating;
  } else if (service !== "placement") {
    input.fromIndex = integer("from", 0, ranks.length - 2);
    input.toIndex = integer("to", input.fromIndex + 1, ranks.length - 1);
    const label = (index: number) =>
      [ranks[index].name, ranks[index].tier].filter(Boolean).join(" ");
    from = label(input.fromIndex);
    to = label(input.toIndex);
    if (service === "map") {
      const map = CS2_MAPS.find((m) => m.id === params.get("map"));
      if (!map) throw Error("Invalid map");
      from = map.name + " · " + from;
    }
    if (service === "wingman") from = "Wingman · " + from;
  }
  const bundle = BUNDLES.find((b) => b.id === params.get("bundle"));
  if (
    params.has("bundle") &&
    (!bundle ||
      bundle.game !== game ||
      service !== (bundle.service||'rank') ||
      (game==='cs2'&&service==='rank'?(input.fromRating!==bundle.fromRating||input.toRating!==bundle.toRating):(bundle.fromRankId !== ranks[input.fromIndex ?? -1]?.id || bundle.toRankId !== ranks[input.toIndex ?? -1]?.id)) ||
      region !== "EU" ||
      mode !== "solo" ||
      addOns.length ||
      input.priority)
  )
    throw Error("Invalid bundle");
  return { input, from, to, bundle };
}

export function selectionPrice(
  selection: ReturnType<typeof readSelection>,
  priority: boolean,
) {
  const price = calcBoostPrice({ ...selection.input, priority });
  return selection.bundle
    ? {
        ...price,
        base: selection.bundle.bundlePrice,
        total: selection.bundle.bundlePrice,
        breakdown:[{label:'Bundle price',amount:selection.bundle.bundlePrice}],
      }
    : price;
}
