import * as Dialog from "@radix-ui/react-dialog";
import {Accordion,AccordionItem,AccordionTrigger,AccordionContent} from '@/components/ui/accordion';
import {bundleSelection,compareRoute} from "@/lib/bundleSelection";
import { SaveQuote, SavedQuotes } from "@/components/SavedQuotes";
import {lastQuote} from "@/lib/checkoutReturn";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useStickySummary } from "@/hooks/useStickySummary";
import { createPortal } from "react-dom";
import { RankTierPicker, RankRangeSummary, rankName } from "./RankTierPicker";
import { QuickRoute, ServiceArt, type BoostService } from "./BoostChoices";
import { SegmentedControl } from "./SegmentedControl";
import { MapSelect } from "./MapSelect";
import { ModeArt } from "./OptionArt";
import { BoostAddOnCard, ModeComparison, PriorityOption } from "./BoostOptions";
import {BoostAvailability,BoostNextSteps,BoostPriceBreakdown,SummaryPrice,SummaryTrust} from "./BoostSummaryDetails";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {ThemeTone,ThemeSurface} from "./ThemeTone";
import {scaleProgress} from "@/lib/productMotion";
import { BoostStepHeading,StepBadge } from "./BoostStepHeading";
import "./product-layout.css";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  getAddOns,
  ADDON_MULTIPLIER,
  PRIORITY_FEE,
  REGION_MULTIPLIER,
  MODE_MULTIPLIER,
  CS2_MAPS,
  WINS_OPTIONS,
  WIN_PRICES,
  PLACEMENT_FLAT_PRICE,
  winsWithBonus,
  freeWins,
  valorantRRRange,
  clampRR,
  getRanks,
  calcBoostPrice,
  formatEUR,
  valorantWinPrice,
  cs2WinPrice,
  VALORANT_RANKS,
  getStepPrices,
  MIN_BOOST_PRICE,
  PREMIER_MIN_RATING,
  type CalcInput,
  type BoostMode,
  type GameId,
  type Region,
  type ServiceType,
} from "@/data/pricing";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ArrowRight, ShoppingCart, Trophy, Target, ChevronDown, CaretUp, ShieldCheck } from '@/components/icons/ClutchIcon';
import { cn } from "@/lib/utils";
import { useLocale } from "@/i18n/LocaleContext";
import { premierExample, premierGoal, premierStart, starterRange } from "@/lib/startingGoals";

const games: GameId[] = ['valorant','cs2'];
const MAX_VALORANT_RR=Math.max(...VALORANT_RANKS.map((_,index)=>valorantRRRange(index).max));

export const PriceCalculator = ({onSelectionChange}:{onSelectionChange?:(game:GameId,service:ServiceType,mapId:string,editor:string)=>void}) => {
  const { t, language } = useLocale();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [resume] = useState(lastQuote);
  const numberParam = (key: string, fallback: number, min: number, max: number) => {
    const raw = params.get(key);
    const value = raw === null ? NaN : Number(raw);
    return Number.isInteger(value) && value >= min && value <= max ? value : fallback;
  };
  const initialGame = (params.get("game") as GameId) === "cs2" ? "cs2" : "valorant";
  const initialServiceParam = params.get("service") as ServiceType | null;
  const [game, setGame] = useState<GameId>(initialGame);
  const [service, setService] = useState<ServiceType>(
    initialServiceParam && ["rank", "placement", "wingman", "map", "wins"].includes(initialServiceParam)
      ? (initialServiceParam as ServiceType)
      : "rank",
  );
  const ranks = getRanks(game, service);

  // Keep the previous fallback for partial orders with options. Start new quotes at a purchasable single step.
  const [firstRank,nextRank]=params.has("from")||params.has("to")||params.get("addons")||params.get("priority")==="1"
    ? [0,3] : starterRange(game,service);
  const [from, setFrom] = useState(() => numberParam("from",firstRank,0,ranks.length-1));
  const [to, setTo] = useState(() => numberParam("to",nextRank,0,ranks.length-1));
  const [region, setRegion] = useState<Region>(params.get("region") === "NA" ? "NA" : "EU");
  const [mode, setMode] = useState<BoostMode>(params.get("mode") === "duo" ? "duo" : "solo");
  const [selectedAddOns, setAddOns] = useState<string[]>(() => (params.get("addons") || "").split(",").filter(Boolean));
  const availableAddOns = getAddOns(game);
  const addOns = [...new Set(selectedAddOns.filter(id => availableAddOns.some(option => option.id === id)))];
  const [priority, setPriority] = useState(params.get("priority") === "1");
  const [wins, setWins] = useState<number>(() => numberParam("wins", 5, 1, 100));
  const [mapId, setMapId] = useState<string>(CS2_MAPS.find(map => map.id === params.get("map"))?.id ?? CS2_MAPS[0].id);


  // Win-boost inputs: current rank/RR (Valorant) or current Premier rating (CS2).
  const [winValRank, setWinValRank] = useState<number>(() => numberParam("winRank", 9, 0, 24)); // Gold I default
  const [winValRR, setWinValRR]     = useState<number>(() => clampRR(winValRank, numberParam("winRR", 50, 0, MAX_VALORANT_RR)));
  const [winCsRating, setWinCsRating] = useState<number>(() => numberParam("winRating", 8000, 0, 40000));

  // CS2 Premier rank uses numeric ratings (Eldorado-style) instead of fixed steps.
  const [csFromRating, setCsFromRating] = useState<number>(() => numberParam("fromRating", premierStart, 100, 40000));
  const [csToRating, setCsToRating] = useState<number>(() => numberParam("toRating", premierGoal, 100, 40000));
  // Raw text drafts so users can freely clear/edit the Premier inputs.
  const [csFromText, setCsFromText] = useState<string>(String(csFromRating));
  const [csToText, setCsToText] = useState<string>(String(csToRating));
  const [winCsText, setWinCsText] = useState<string>(String(winCsRating));
  const usePremierNumeric = game === "cs2" && service === "rank";

  // Honour `?game=` + `?service=` deep links from the Footer/Games section.
  useEffect(() => {
    const g = params.get("game");
    const s = params.get("service");
    if (g === "cs2" || g === "valorant") setGame(g);
    if (s && ["rank", "placement", "wingman", "map", "wins"].includes(s)) setService(s as ServiceType);
  }, [params]);

  // Reset when switching games
  const handleGameChange = (g: GameId) => {
    if(g===game){confirmStep(1);return;}
    setAdjusted(false);
    setReviewedSteps([1]);
    setGame(g);
    // Wingman, Map and Faceit are CS2-only; we keep Placement on both (CS2 = Premier placements).
    const nextService=g==="valorant"&&(service==="wingman"||service==="map")?"rank":service;
    setService(nextService);
    const [start,end]=starterRange(g,nextService);
    setFrom(start);
    setTo(end);
  };

  const handleServiceChange = (s: ServiceType) => {
    if(s===service){confirmStep(1);confirmStep(2);return;}
    if (s === "coaching" || s === "faceit") {
      navigate("/coaching?" + new URLSearchParams({game,service:s}));
      return;
    }
    setAdjusted(false);
    setReviewedSteps([1,2]);
    setService(s);
    const [start,end]=starterRange(game,s);
    setFrom(start);
    setTo(end);
    // Continue to the goal step without hiding any earlier choices.
    requestAnimationFrame(() => {
      const el = document.getElementById("boost-step-goal");
      if (el) {
        setActiveStep(3);
        el.focus({preventScroll:true});
        const y = el.getBoundingClientRect().top + window.scrollY - 108;
        window.scrollTo({ top: y, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      }
    });
  };

  const [adjusted,setAdjusted]=useState(false);
  const handleFromChange = (i: number) => {
    setFrom(i);
    setAdjusted((adjusted || to<=i) && i<ranks.length-1);
    if (to <= i) setTo(Math.min(i + 1, ranks.length - 1));
  };

  // Keep RR valid whenever the rank changes (Immortal tiers have RR floors).
  const handleWinRankChange = (i: number) => {
    setWinValRank(i);
    setWinValRR((rr) => clampRR(i, rr));
  };

  // Selectable RR values for the current rank (5 RR steps, no impossible 100 RR).
  const rrOptions = useMemo(() => {
    const { min, max } = valorantRRRange(winValRank);
    const out: number[] = [];
    for (let v = min; v <= max; v += 5) out.push(v);
    if (out[out.length - 1] !== max) out.push(max);
    return out;
  }, [winValRank]);

  const priceInput:CalcInput = {
    game, service,fromIndex:from,toIndex:to,
    fromRating:usePremierNumeric?csFromRating:undefined,toRating:usePremierNumeric?csToRating:undefined,
    wins,mapId,region,mode,addOns,priority,winFromRankIndex:winValRank,winFromRR:winValRR,winFromRating:winCsRating,
  };
  const result=calcBoostPrice(priceInput);

  const toggleAddOn = (id: string) =>
    setAddOns((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const selectionParams = () => {
    const params = new URLSearchParams({
      game, service, region, mode,
      addons: addOns.join(","), priority: priority ? "1" : "0",
    });
    if (service === "wins") {
      params.set("wins", String(wins));
      if (game === "valorant") {
        params.set("winRank", String(winValRank));
        params.set("winRR",   String(winValRR));
      } else {
        params.set("winRating", String(winCsRating));
      }
    }
    else if (usePremierNumeric) {
      params.set("fromRating", String(csFromRating));
      params.set("toRating", String(csToRating));
    }
    else { params.set("from", String(from)); params.set("to", String(to)); }
    if (service === "map") params.set("map", mapId);
    return params;
  };
  const {match:routeBundle,eligible,discounted}=compareRoute(priceInput);
  const [showCost,setShowCost]=useState(false);
  const [picked,setPicked]=useState<string|null>(()=>params.get("bundle") ?? (!eligible && routeBundle?.id===params.get("preferredBundle") ? routeBundle.id : null));
  const match=routeBundle?.id===picked ? routeBundle : discounted;
  const chosen=match&&eligible&&picked===match.id?match:null;
  const amount=chosen?.bundlePrice??result.total;
  const mobileTotal=formatEUR(amount).replace(/\u00a0/g," ");
  const quote=chosen?bundleSelection(chosen,mapId):selectionParams();
  // The chosen bundle stays opt-in. Reverting an extra restores that same eligible offer.
  // An ineligible preference belongs to the editor only, never the saved quote or checkout.
  const editorParams = new URLSearchParams(quote);
  if (!eligible && match && picked===match.id) editorParams.set("preferredBundle",match.id);
  const query = editorParams.toString();
  const previousQuery = useRef(query);
  const preview = import.meta.env.MODE === "public-preview";
  const goToCheckout = () => {
    if (checkoutBlocked) return;
    if (adjusted) {setAdjusted(false);confirmStep(3);return;}
    if (needsGoal) {focusGoal(true);return;}
    if (!preview) navigate("/checkout?" + quote);
  };

  // Service tab definitions, filtered per game below.
  const allServices: { id: BoostService; label: string }[] = [
    { id: "rank",      label: game === "cs2" ? t("calculator.service.premierBoost") : t("calculator.service.rankBoost") },
    { id: "placement", label: game === "cs2" ? t("calculator.service.premierPlacements") : t("calculator.service.placementGames") },
    { id: "wins",      label: t("calculator.service.winBoost") },
    { id: "wingman",   label: t("calculator.service.wingman") },
    { id: "map",       label: t("calculator.service.mapRank") },
    { id: "faceit",    label: t("calculator.service.faceit") },
    { id: "coaching",  label: t("calculator.service.coaching") },
  ];
  const services = allServices.filter((s) => {
    if (game === "valorant") {
      // Valorant: rank, placement, wins, coaching
      return ["rank", "placement", "wins", "coaching"].includes(s.id);
    }
    // CS2: rank (Premier), placement (Premier-only), wins, wingman, map, faceit, coaching
    return ["rank", "placement", "wins", "wingman", "map", "faceit", "coaching"].includes(s.id);
  });

  const [showChoices,setShowChoices]=useState(!initialServiceParam || !params.has("game"));
  const [activeStep,setActiveStep]=useState(showChoices?1:3);
  const jumpToStep=(step:number,opener:HTMLElement)=>{
    if(step===5&&mobileSummary){openReview(opener);return;}
    if(step<3)setShowChoices(true);
    setActiveStep(step);
    requestAnimationFrame(()=>{
      const target=document.getElementById('boost-step-'+steps[step-1]);
      target?.focus({preventScroll:true});
      target?.scrollIntoView?.({block:"start"});
    });
  };
  const [reviewedSteps,setReviewedSteps]=useState<number[]>(()=>{
    const fields=usePremierNumeric?["fromRating","toRating"]:["from","to"];
    return fields.every(field=>params.has(field)) && params.get("example")!=="1" ? [3] : [];
  });
  const confirmStep=(step:number)=>setReviewedSteps(current=>current.includes(step)?current:[...current,step]);
  const [mobileSummary,setMobileSummary]=useState(()=>matchMedia("(max-width:1023px)").matches);
  const [summaryOpen,setSummaryOpen]=useState(false);
  const [atBundles,setAtBundles]=useState(false);
  const opener=useRef<HTMLElement|null>(null);
  const openReview=(element:HTMLElement)=>{
    setActiveStep(5);
    if(mobileSummary){
      opener.current=element;
      setSummaryOpen(true);
    }else{
      document.querySelector<HTMLButtonElement>(".product-summary .summary-checkout")?.focus();
    }
  };
  const desktopSummary=useStickySummary(!mobileSummary);
  const mobileBar=useRef<HTMLDivElement>(null);
  const summaryId=useId(),rrId=useId();
  useEffect(()=>{
    const media=matchMedia("(max-width:1023px)");
    const sync=()=>{setMobileSummary(media.matches);if(!media.matches)setSummaryOpen(false)};
    sync();media.addEventListener("change",sync);return()=>media.removeEventListener("change",sync);
  },[]);
  useEffect(()=>{
    if(!mobileSummary)return;
    document.body.dataset.productDock="";
    const measure=()=>document.body.style.setProperty("--cv-product-dock",Math.ceil(mobileBar.current?.getBoundingClientRect().height||96)+"px");
    measure();const observer=typeof ResizeObserver!=="undefined"?new ResizeObserver(measure):null;
    if(mobileBar.current)observer?.observe(mobileBar.current);
    return()=>{observer?.disconnect();delete document.body.dataset.productDock;document.body.style.removeProperty("--cv-product-dock")};
  },[mobileSummary]);
  useEffect(()=>{
    if(!mobileSummary||!summaryOpen)return;
    document.body.dataset.productSummaryOpen='';
    return()=>{delete document.body.dataset.productSummaryOpen;};
  },[mobileSummary,summaryOpen]);
  useEffect(()=>{
    if(!mobileSummary)return;
    const bundles=document.getElementById("bundles");
    if(!bundles)return;
    // Keep checkout out of the way whenever fixed offers are on screen.
    const update=()=>{
      const offer=bundles.querySelector(".bundle-card");
      setAtBundles(!!offer && offer.getBoundingClientRect().top<innerHeight);
    };
    update();
    window.addEventListener("scroll",update,{passive:true});
    window.addEventListener("resize",update);
    const observer=typeof ResizeObserver==="undefined"?null:new ResizeObserver(update);
    observer?.observe(document.body);
    return ()=>{
      observer?.disconnect();
      window.removeEventListener("scroll",update);
      window.removeEventListener("resize",update);
    };
  },[mobileSummary]);
  const routePairs = game === "valorant" ? [["iron-1","silver-1"],["silver-1","platinum-1"],["gold-1","diamond-1"]] : [["Silver I","Gold Nova I"],["Gold Nova I","Master Guardian I"],["Master Guardian I","Legendary Eagle"]];
  const rankRoutes = routePairs.map(([start,end])=>({from:ranks.findIndex(rank=>(game==="valorant"?rank.id:rank.name)===start),to:ranks.findIndex(rank=>(game==="valorant"?rank.id:rank.name)===end)})).filter(route=>route.from>=0&&route.to>route.from);
  const ratingRoutes = [[5000,10000],[10000,15000],[15000,20000]];
  const steps=["game","service","goal","options","review"] as const;
  const invalidStart = usePremierNumeric && (Number(csFromText)<PREMIER_MIN_RATING || Number(csFromText)>39999);
  const invalidGoal = usePremierNumeric && (Number(csToText)<=Number(csFromText) || Number(csToText)>40000);
  const invalidWins = game==="cs2" && service==="wins" && (!winCsText || Number(winCsText)>40000);
  const belowPremierMinimum=invalidStart && Number(csFromText)<PREMIER_MIN_RATING;
  const invalidRankRange=invalidWins||invalidStart||invalidGoal||(!usePremierNumeric && ["rank","map","wingman"].includes(service)&&to<=from);
  const checkoutBlocked=belowPremierMinimum||invalidRankRange||result.total<MIN_BOOST_PRICE;
  const aboveMaximum=invalidStart && !belowPremierMinimum ? 39999
    : (usePremierNumeric && Number(csToText)>40000) || invalidWins ? 40000 : null;
  const blockedReason=belowPremierMinimum?t("calculator.premierMinRequirement").replace("{value}",String(PREMIER_MIN_RATING))
    : aboveMaximum?t("purchase.ratingLimit",{value:aboveMaximum.toLocaleString(language)})
    : invalidRankRange?t("rankPicker.validRange"):t("calculator.minimumPurchase").replace("{value}",formatEUR(MIN_BOOST_PRICE));
  const isExample = ["rank","map","wingman"].includes(service) && !reviewedSteps.includes(3) && !chosen;
  const needsGoal = isExample && !checkoutBlocked;
  const editorQuery=query+(isExample||adjusted?"&example=1":"");
  useEffect(()=>{
    onSelectionChange?.(game,service,mapId,checkoutBlocked?"":editorQuery);
  },[game,service,mapId,onSelectionChange,checkoutBlocked,editorQuery]);
  const setGoalLabel=t(usePremierNumeric?"purchase.rating":"purchase.ranks");
  const [start,end]=starterRange(game,service);
  const starterLabel=t("purchase.starter",{
    route:rankName(ranks[start])+" → "+rankName(ranks[end]),
    amount:formatEUR(getStepPrices(game,service)[start]),
  });
  const sampleCaption=usePremierNumeric?t("purchase.premier",{
    route:premierStart.toLocaleString(language)+" → "+premierGoal.toLocaleString(language),
    amount:formatEUR(premierExample.total),
  }):starterLabel;
  const focusGoal=(edit=false)=>{
    setSummaryOpen(false);
    setActiveStep(3);
    const goal=document.getElementById("boost-step-goal");
    opener.current=null;
    if(edit&&goal){
      // Wait until a mobile summary has released its focus trap.
      requestAnimationFrame(()=>{
        const panel=goal.querySelector<HTMLDetailsElement>(".rank-editor");
        if(panel)panel.open=true;
        const field=goal.querySelector<HTMLInputElement>("#premier-start");
        const control=field??goal.querySelector<HTMLButtonElement>('[data-rank-kind="current"] button[aria-checked=true]');
        control?.focus({preventScroll:true});
        field?.select();
        (panel??goal).scrollIntoView?.({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
      });
      return;
    }
    goal?.focus({preventScroll:true});
    goal?.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
  };
  const stepComplete=(step:number)=>reviewedSteps.includes(step) && (step!==3 || (!checkoutBlocked && !adjusted));
  useEffect(()=>{
    if(summaryOpen)return;
    const sections=[...document.querySelectorAll<HTMLElement>("#boost-step-game,#boost-step-service,#boost-step-goal,#boost-step-options")];
    let frame=0;
    const onScroll=()=>{
      if(frame)return;
      frame=requestAnimationFrame(()=>{
        frame=0;
        const line=Math.min(innerHeight*.35,260);
        if(!sections.length||sections[sections.length-1].getBoundingClientRect().bottom<line)return;
        const visible=sections.filter(section=>!section.hidden&&section.getBoundingClientRect().top<=line);
        const current=visible.at(-1)??sections.find(section=>!section.hidden);
        if(current)setActiveStep(sections.indexOf(current)+1);
      });
    };
    window.addEventListener("scroll",onScroll,{passive:true});
    return ()=>{window.removeEventListener("scroll",onScroll);cancelAnimationFrame(frame)};
  },[summaryOpen]);
  const ceiling=!usePremierNumeric&&["rank","map","wingman"].includes(service)&&from===ranks.length-1;
  const changeStart=()=>{
    const selector=document.querySelector<HTMLElement>('[data-rank-kind="current"]');
    const details=selector?.closest("details");
    if(details)details.open=true;
    selector?.querySelector<HTMLButtonElement>('button[aria-checked=true]')?.focus();
    selector?.scrollIntoView({block:"center",behavior:"instant"});
  };
  useEffect(()=>{
    // Save only the validated calculator choices. Avoid remounting controls or moving focus.
    if(checkoutBlocked || previousQuery.current===editorQuery || location.pathname!=="/configure") return;
    previousQuery.current=editorQuery;
    const url=new URL(location.href);
    url.search=editorQuery;
    window.history.replaceState(window.history.state,"",url);
  },[checkoutBlocked,editorQuery]);
  // Similar quotes should be distinguishable without reopening each calculator.
  const quoteGoal = service==="wins" ? `${wins} ${t("calculator.winsLabel")}`
    : service==="placement" ? ""
    : usePremierNumeric ? `${csFromRating.toLocaleString(language)} → ${csToRating.toLocaleString(language)}`
    : `${rankName(ranks[from])} → ${rankName(ranks[to])}`;
  const quoteTitle = [
    t("calculator.game."+game), services.find(option=>option.id===service)?.label,
    service==="map" && CS2_MAPS.find(map=>map.id===mapId)?.name,
    quoteGoal, region, t("calculator."+mode),
  ].filter(Boolean).join(" · ");

  const offer=!invalidRankRange&&match&&<div className="route-offer" data-selected={Boolean(chosen)}>
    <span>{!eligible?t('journey.requires'):chosen?t('journey.only'):t('journey.save',{amount:formatEUR(result.total-match.bundlePrice)})}</span>
    {eligible&&<button type="button" className="rounded-md border border-accent/50 bg-accent/10 px-2" onClick={()=>setPicked(chosen?null:match.id)}>{chosen?t('journey.regular')+' '+formatEUR(result.total):t('journey.switch')+' '+formatEUR(match.bundlePrice)}</button>}
  </div>;
  const summaryContent=(<div className="boost-summary overflow-hidden rounded-2xl border border-accent/30 bg-gradient-to-b from-card to-background p-6 shadow-[var(--shadow-card)]">
            <div className="summary-details" key={showCost?"cost":"selection"}>
            {!invalidRankRange && !mobileSummary && showCost ? <>{chosen?<p>{t("journey.only")} · {formatEUR(amount)}</p>:<BoostPriceBreakdown input={priceInput}/>}</> : <>
            <BoostStepHeading number={5} title={t("calculator.orderSummary")}/>
            <p className="summary-service"><span>{t(`calculator.game.${game}`)} · {services.find(option => option.id === service)?.label}</span> · {region} · {t("calculator."+mode)}</p>

            {invalidRankRange ? null : service === "placement" ? (
              <div className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-border bg-background/40 p-3 text-sm">
                <Target className="h-4 w-4 text-accent" />
                <span className="font-semibold">{t(game === "cs2" ? "calculator.cs2PlacementFlat" : "calculator.valorantPlacementFlat")}</span>
              </div>
            ) : service === "wins" ? (
              <div className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-border bg-background/40 p-3 text-sm">
                <Trophy className="h-4 w-4 text-accent" />
                <span className="font-semibold">
                  {wins} {wins > 1 ? t("calculator.winsLabel") : t("calculator.winLabel")}{freeWins(wins) > 0 && <span className="text-coral"> {t("calculator.freeSuffix").replace("{value}", String(freeWins(wins)))}</span>} · {game === "valorant" ? t("calculator.game.valorant") : t("calculator.game.cs2")}
                  <span className="mt-1 block text-xs font-normal text-muted-foreground">{t('boostSummary.winStart')}: {game==='valorant'?`${rankName(VALORANT_RANKS[winValRank])} · ${winValRR} RR`:`${winCsRating.toLocaleString(language)} Premier`}</span>
                </span>
              </div>
            ) : (
              <div className="mt-4 space-y-2">
                {service === "map" && (
                  <div className="rounded-lg border border-border bg-background/40 px-3 py-2 text-xs font-bold uppercase tracking-wider text-accent">
                    {t("calculator.mapPrefix").replace("{value}", CS2_MAPS.find((m) => m.id === mapId)?.name ?? "")}
                  </div>
                )}
                {service === "wingman" && (
                  <div className="rounded-lg border border-border bg-background/40 px-3 py-2 text-xs font-bold uppercase tracking-wider text-accent">
                    {t("calculator.wingman2v2")}
                  </div>
                )}
                {usePremierNumeric ? <><div className="flex items-center justify-between gap-2 py-2 text-xl tabular-nums"><span className="font-bold">{csFromRating.toLocaleString(language)}</span><ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground"/><span className="font-bold text-accent">{csToRating.toLocaleString(language)}</span></div><p className="rank-distance">{t("rankPicker.ratingDistance",{count:Math.max(0,csToRating-csFromRating).toLocaleString(language)})}</p></> : <RankRangeSummary from={ranks[from]} to={ranks[to]} divisions={to-from}/>}
              </div>
            )}

            {!invalidRankRange && ["rank","map","wingman"].includes(service) && !usePremierNumeric && <Accordion type="single" collapsible className="rank-journey-details"><AccordionItem value="journey" className="border-0"><AccordionTrigger className="rank-journey-trigger hover:no-underline">{t("experience.rankJourney")}</AccordionTrigger><AccordionContent><div className="rank-journey-list">{ranks.slice(from,to+1).map(rank=><div key={rank.id}>{rank.image&&<img src={rank.image} alt="" width={32} height={32} loading="lazy"/>}<span>{rankName(rank)}</span></div>)}</div></AccordionContent></AccordionItem></Accordion>}
            {!invalidRankRange && mobileSummary && (chosen?<p className="mt-4 text-sm">{t('journey.only')} · {formatEUR(amount)}</p>:<BoostPriceBreakdown input={priceInput}/>)}
            </>}
            </div>
            <div className="summary-footer">
            {(!mobileSummary||summaryOpen)&&offer}

            {!invalidRankRange&&<div className="summary-total-row flex items-end justify-between">
              <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{needsGoal?t("purchase.example"):t(match ? chosen ? "journey.fixed" : "journey.custom" : "calculator.total")}</div>
              <SummaryPrice className="boost-summary-total text-4xl font-extrabold" value={amount} announce={!mobileSummary}/>
            </div>}

            {(() => {
              const blocked = checkoutBlocked || (preview && !needsGoal);
              return (
                <>
                  <Button variant="hero" size="lg" className="summary-checkout product-cta-tone mt-3 h-auto min-h-12 w-full gap-2 whitespace-normal py-3" onClick={goToCheckout} disabled={blocked}>
                    <ThemeSurface game={game}/>{adjusted?t("purchase.confirm"):needsGoal?<>{setGoalLabel}<ArrowRight size={16}/></>:preview?t("experience.closed"):<><ShoppingCart className="h-4 w-4" /> {t("calculator.continueToCheckout")}</>}
                  </Button>
                  {checkoutBlocked && <p className="mt-3 text-center text-sm font-semibold text-coral">{blockedReason}</p>}
                  {adjusted && !checkoutBlocked && <p role="status" className="mt-3 text-sm text-accent">{t("purchase.autoTarget",{rank:rankName(ranks[to])})}</p>}
                  <div className="summary-tools">
                    {!mobileSummary && !invalidRankRange && <button className="min-h-11 text-sm font-semibold text-accent hover:underline" type="button" aria-expanded={showCost} onClick={()=>setShowCost(v=>!v)}>{t(showCost?'actions.back':'boostSummary.breakdown')}</button>}

                    <div className="boost-save-quote">{!checkoutBlocked && <SaveQuote query={quote.toString()} title={quoteTitle} price={amount}/>}</div>
                  </div>
                  {!blocked && (
                    <>
                      <Link className="context-link flex min-h-11 items-center justify-center text-sm" to={"/contact?"+new URLSearchParams({source:"catalog",topic:t("journey.askTiming")+" · "+quoteTitle})}>
                        {t("journey.askTiming")}
                      </Link>
                      <SummaryTrust/>
                    </>
                  )}
                </>
              );
            })()}
            </div>
          </div>);
  return (
    <section id="calculator" data-boost-game={game} className="container py-20 scroll-mt-20">
      <div className="boost-intro">
        <div><h1>
          {t("calculator.titlePrefix")} <ThemeTone game={game}>{t("calculator.titleAccent")}</ThemeTone>
        </h1>
        <p className="mt-3 text-muted-foreground text-pretty">{needsGoal&&sampleCaption?sampleCaption:t("calculator.subtitle")}</p></div>
        <div className="product-intro-meta">{preview ? <span className="text-sm font-bold text-accent">{t("experience.previewTitle")}</span> : <BoostAvailability />}<Link className="product-trust min-h-11" to="/protection"><ShieldCheck size={14} aria-hidden="true"/>TradeShield</Link>
        {resume&&<Link className="context-link inline-flex min-h-11 items-center gap-2 text-sm" to={resume}>{t("orderGuide.restore")} <ArrowRight size={16}/></Link>}</div>
      </div>

      <nav className="boost-step-nav" aria-label={t("productFlow.steps")}>
        <select className="jump-step" aria-label={t("productFlow.steps")} value={activeStep} onChange={event=>{
          jumpToStep(Number(event.target.value),event.currentTarget);
        }}>{steps.map((key,i)=><option key={key} value={i+1}>{t("journey.step",{n:i+1})} · {t("productFlow."+key)}</option>)}</select>
        <ol>{steps.map((key,index)=><li key={key}><a href={"#boost-step-"+key} aria-current={activeStep===index+1?"step":undefined} onClick={event=>{event.preventDefault();jumpToStep(index+1,event.currentTarget)}}><StepBadge compact number={index+1} complete={stepComplete(index+1)}/><b>{t("productFlow."+key)}</b></a></li>)}</ol><div className="boost-step-progress" aria-hidden="true"><span style={scaleProgress([1,2,3,4].filter(stepComplete).length/4)}/></div></nav>
      <div className="boost-panel product-layout">
        {/* LEFT: configuration */}
        <div className="boost-config" data-reveal-container>
          <button type="button" className="chosen-service" aria-expanded={showChoices} aria-controls="boost-step-game boost-step-service"
            onClick={()=>{setShowChoices(!showChoices);setActiveStep(showChoices?3:1)}}>
            <span className="boost-game-icon" data-game={game}><img src={game==="valorant"?"/games/valorant.svg":"/games/counterstrike.svg"} alt="" width={22} height={22}/></span>
            <strong>{t("calculator.game."+game)} · {services.find(option=>option.id===service)?.label}</strong>
            <span>{t("purchase.editService")} <ChevronDown size={16}/></span>
          </button>
          <section hidden={!showChoices} id="boost-step-game" className="boost-step" data-complete={stepComplete(1)} aria-labelledby="boost-step-title-1" tabIndex={-1} onFocusCapture={()=>setActiveStep(1)} onPointerDownCapture={()=>setActiveStep(1)}>
          <BoostStepHeading complete={stepComplete(1)} number={1} title={t("productFlow.game")}/>
          <SegmentedControl label={t("productFlow.game")} value={game} onChange={handleGameChange} options={games.map(id=>({value:id,label:id==="cs2"&&mobileSummary?"CS2":t(`calculator.game.${id}`),icon:<span className="boost-game-icon" data-game={id}><img src={id==='valorant'?'/games/valorant.svg':'/games/counterstrike.svg'} width={22} height={22} alt=""/></span>}))}/>
          </section>
          {/* Service tabs */}
          <section hidden={!showChoices} id="boost-step-service" className="boost-step" data-complete={stepComplete(2)} aria-labelledby="boost-step-title-2" tabIndex={-1} onFocusCapture={()=>setActiveStep(2)} onPointerDownCapture={()=>setActiveStep(2)}>
            <BoostStepHeading complete={stepComplete(2)} number={2} title={t("productFlow.service")}/>

            <div className="is-services space-y-4">
              {[false,true].map(coachingGroup=>{
                const label=t(coachingGroup?"purchase.sessions":"purchase.boosts");
                const group=services.filter(({id})=>(id==="coaching"||id==="faceit")===coachingGroup);
                return <div key={label}>
                  <h3 className="boost-control-label">{label}</h3>
                  <SegmentedControl className="is-services" label={coachingGroup?label:t("calculator.serviceTypeLabel")} value={service}
                    onChange={handleServiceChange} options={group.map(({id,label})=>({
                      value:id, label:id==="faceit"?t("productFlow.faceit"):label, icon:<ServiceArt game={game} service={id}/>,
                      hint:t("boostControls."+ (game==="cs2"&&id==="rank"?"premier":id))
                    }))}/>
                </div>;
              })}
              <Link className="context-link inline-flex min-h-11 items-center gap-2 text-sm" to={"/account-leveling?game="+game}>
                {t("productFlow.leveling")} <ArrowRight size={16}/>
              </Link>
            </div>
          </section>

          <section id="boost-step-goal" className="boost-step" data-complete={stepComplete(3)} aria-labelledby="boost-step-title-3" tabIndex={-1} onFocusCapture={()=>setActiveStep(3)} onPointerDownCapture={()=>setActiveStep(3)} onChangeCapture={()=>confirmStep(3)} onClick={event=>{if((event.target as Element).closest("button[aria-pressed],button[role=radio]"))confirmStep(3)}}>
          <BoostStepHeading complete={stepComplete(3)} number={3} title={t("productFlow.goal")}/>
          {/* Map picker (CS2 map service) */}
          {service === "map" && <MapSelect value={mapId} onChange={setMapId} label={t("calculator.mapLabel")}/>}

          {ceiling&&<div role="alert" className="mb-3 text-pretty text-sm">
            <p>{t("purchase.ceiling")}</p>
            <button type="button" className="context-link min-h-11" onClick={changeStart}>{t("purchase.changeStart")}</button>
          </div>}
          {/* Rank pickers OR wins picker */}
          {service === "placement" ? (
            <div className="rounded-2xl border border-accent/30 bg-gradient-to-br from-accent/10 to-background p-6 text-center">
              <div className="mx-auto mb-4 inline-flex h-14 w-14 items-center justify-center text-accent">
                <Target className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-bold">
                {game === "cs2" ? t("calculator.placementTitleCs2") : t("calculator.placementTitleValorant")}
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                {game === "cs2"
                  ? t("calculator.placementDescCs2")
                  : t("calculator.placementDescValorant")}
                {" "}{t("calculator.oneTimeFlatSuffix")}
              </p>
              <div className="mt-5 inline-flex flex-col items-center rounded-xl border border-accent/40 bg-background/40 px-6 py-4">
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{t("calculator.oneTimePayment")}</span>
                <span className="mt-1 text-3xl font-extrabold text-success">{formatEUR(PLACEMENT_FLAT_PRICE)}</span>
              </div>
            </div>
          ) : service !== "wins" ? (
            <div className="grid gap-5 md:grid-cols-2">
              {usePremierNumeric ? (
                <>
                  <div>
                    <Label htmlFor="premier-start" className="mb-3 block text-xs font-bold uppercase tracking-wider text-muted-foreground">{t("calculator.currentPremierRating")}</Label>
                    <input
                      id="premier-start" aria-invalid={invalidStart} aria-describedby="premier-start-hint premier-validation" type="text" inputMode="numeric"
                      value={csFromText}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/[^\d]/g, "").slice(0, 5);
                        setCsFromText(raw);
                        if (raw === "") {setCsFromRating(0);return;}
                        const v = Math.min(40000, Number(raw));
                        setCsFromRating(v);
                      }}
                      placeholder="e.g. 8200"
                      className="w-full rounded-xl border border-border bg-background/40 px-4 py-3 text-lg font-bold text-foreground outline-none transition-all focus:border-accent"
                    />
                    <p id="premier-start-hint" className={"mt-1 text-sm "+(invalidStart?"text-coral":"text-muted-foreground")}>{PREMIER_MIN_RATING.toLocaleString(language)} – {(39999).toLocaleString(language)}</p>
                  </div>
                  <div>
                    <Label htmlFor="premier-goal" className="mb-3 block text-xs font-bold uppercase tracking-wider text-muted-foreground">{t("calculator.desiredPremierRating")}</Label>
                    <input
                      id="premier-goal" aria-invalid={invalidGoal} aria-describedby="premier-goal-hint premier-validation" type="text" inputMode="numeric"
                      value={csToText}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/[^\d]/g, "").slice(0, 5);
                        setCsToText(raw);
                        if (raw === "") {setCsToRating(0);return;}
                        setCsToRating(Math.min(40000, Number(raw)));
                      }}
                      placeholder="e.g. 18500"
                      className="w-full rounded-xl border border-border bg-background/40 px-4 py-3 text-lg font-bold text-accent outline-none transition-all focus:border-accent"
                    />
                    <p id="premier-goal-hint" className={"mt-1 text-sm "+(invalidGoal?"text-coral":"text-muted-foreground")}>{t("calculator.mustBeHigher")} · ≤ {(40000).toLocaleString(language)}</p>
                  </div>
                </>
              ) : (
                (['currentRank','desiredRank'] as const).map((field,index)=>{
                  const value=index?to:from,label=t('calculator.'+field);
                  const picker=<RankTierPicker ranks={ranks} value={value} onChange={next=>{if(index){setTo(next);setAdjusted(false);}else handleFromChange(next);confirmStep(3);}} disabledBefore={index?from:-1} label={label}/>;
                  return mobileSummary?<details className="rank-editor" key={field} onToggle={event=>{
                    const panel=event.currentTarget;
                    if(!panel.open)return;
                    panel.parentElement?.querySelectorAll<HTMLDetailsElement>("details").forEach(other=>{if(panel!==other)other.open=false;});
                    panel.scrollIntoView?.({block:"nearest"});
                  }}>
                    <summary>{label}<strong>{ranks[value]?.image&&<img src={ranks[value].image} alt="" width={32} height={30}/>}{ranks[value]&&rankName(ranks[value])}</strong><ChevronDown size={16}/></summary>
                    {picker}
                  </details>:<div key={field}>{picker}</div>;
                })
              )}
            </div>
          ) : (
            <div>
              {/* Current rank / RR inputs — drives dynamic per-win pricing */}
              {game === "valorant" ? (
                <div className="mb-4 grid gap-3 rounded-xl border border-border bg-background/40 p-3 ">
                  <div>
                    <RankTierPicker ranks={VALORANT_RANKS} value={winValRank} onChange={handleWinRankChange} label={t("calculator.yourCurrentRank")}/>
                  </div>
                  <div>
                    <Label htmlFor={rrId} className="boost-control-label">{t("calculator.currentRR")}</Label>
                    <Select value={String(winValRR)} onValueChange={value=>setWinValRR(clampRR(winValRank,Number(value)))}><SelectTrigger id={rrId} className="boost-select-trigger"><SelectValue/></SelectTrigger><SelectContent className="boost-select-content" position="popper">{[...new Set([...rrOptions,winValRR])].sort((a,b)=>a-b).map(rr=><SelectItem key={rr} value={String(rr)} className="boost-select-item">{rr} {t("calculator.rrUnit")}</SelectItem>)}</SelectContent></Select>
                  </div>
                </div>
              ) : (
                <div className="mb-4 rounded-xl border border-border bg-background/40 p-3">
                  <Label htmlFor="premier-wins" className="mb-2 block text-xs font-bold uppercase tracking-wider text-muted-foreground">{t("calculator.yourCurrentPremierRating")}</Label>
                  <input
                    id="premier-wins" aria-invalid={invalidWins} aria-describedby="premier-wins-hint" type="text" inputMode="numeric"
                    value={winCsText}
                    onChange={(e) => {
                      const raw = e.target.value.replace(/[^\d]/g, "").slice(0, 5);
                      setWinCsText(raw);
                      if (raw !== "") setWinCsRating(Math.min(40000, Number(raw)));
                    }}
                    placeholder="e.g. 8200"
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-semibold text-foreground"
                  />
                  <p id="premier-wins-hint" className={invalidWins?"text-coral":"text-muted-foreground"}>0 – {(40000).toLocaleString(language)}</p>
                </div>
              )}

              <div className="mb-3 rounded-xl border border-coral/40 bg-coral/10 px-3 py-2 text-center text-xs font-extrabold uppercase tracking-wider text-coral">
                {t("calculator.buy10Get1")}
              </div>

              <Label className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                <Trophy className="h-3.5 w-3.5" /> {t("calculator.numberOfWins")}
              </Label>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {WINS_OPTIONS.map((n) => {
                  const active = n === wins;
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setWins(n)}
                      className={cn(
                        "rounded-lg border px-3 py-3 text-center font-bold transition-all",
                        active
                          ? "border-accent bg-accent/15 text-accent"
                          : "border-border bg-background/40 text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {n}
                      {freeWins(n) > 0 && (
                        <span className="mt-0.5 block text-xs font-bold uppercase tracking-wider text-coral">
                          {t("calculator.freeSuffix").replace("{value}", String(freeWins(n)))}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {t("calculator.perWinAtRank").replace("{value}", formatEUR(
                  game === "valorant"
                    ? valorantWinPrice(winValRank, winValRR)
                    : cs2WinPrice(winCsRating),
                ))}
                {game === "valorant" && t("calculator.higherRRLowers")}.
                {freeWins(wins) > 0 && ` ${t("calculator.payForReceive").replace("{pay}", String(wins)).replace("{receive}", String(winsWithBonus(wins)))}`}
              </p>
            </div>
          )}

          {usePremierNumeric&&<p id="premier-validation" role={mobileSummary?undefined:"status"} className="text-sm font-semibold text-accent empty:hidden">
            {checkoutBlocked?blockedReason:""}
          </p>}
          {["rank","map","wingman"].includes(service)&&!checkoutBlocked&&
            <div className="goal-actions">
              {needsGoal&&<p className="text-muted-foreground text-pretty">{t("purchase.sampleGoal",{goal:quoteGoal})}</p>}
              <Button type="button" className="min-h-11 h-auto whitespace-normal" variant="outline"
                onClick={event=>{if(adjusted||needsGoal){setAdjusted(false);confirmStep(3)}else openReview(event.currentTarget)}}>
                {needsGoal||adjusted?t("purchase.confirm"):t("calculator.orderSummary")}
              </Button>
            </div>}
          {["rank","map","wingman"].includes(service)&&<details className="rank-quick-routes">
            <summary>{t("rankPicker.quickRoutes")}</summary>
            <p>{match&&eligible?t("purchase.soloBase",{custom:formatEUR(result.total),bundle:formatEUR(match.bundlePrice)}):t("rankPicker.routeHint")}</p>
            <div>
              {usePremierNumeric ? ratingRoutes.map(([start,end])=>
                <QuickRoute key={start} from={start} to={end} language={language}
                  selected={csFromRating===start&&csToRating===end}
                  onChoose={()=>{setCsFromRating(start);setCsToRating(end);setCsFromText(String(start));setCsToText(String(end));}}/>
              ) : rankRoutes.map(route=>
                <QuickRoute key={route.from} from={ranks[route.from]} to={ranks[route.to]}
                  selected={from===route.from&&to===route.to}
                  onChoose={()=>{setFrom(route.from);setTo(route.to);setAdjusted(false);confirmStep(3);}}/>
              )}
            </div>
          </details>}
          </section>
          <section id="boost-step-options" className="boost-step" data-complete={stepComplete(4)} aria-labelledby="boost-step-title-4" tabIndex={-1} onFocusCapture={()=>setActiveStep(4)} onPointerDownCapture={()=>setActiveStep(4)} onChangeCapture={()=>confirmStep(4)} onClick={event=>{if((event.target as Element).closest("button[role=switch],button[aria-pressed]"))confirmStep(4)}}>
          <BoostStepHeading complete={stepComplete(4)} number={4} title={t("productFlow.options")}/>
          {!stepComplete(4)&&<p className="text-sm text-muted-foreground">{t("purchase.defaults")} · {region} · {t("calculator."+mode)}</p>}
          <div className="boost-setup grid gap-4 md:grid-cols-2"><div className="min-w-0"><span className="boost-control-label">{t("calculator.region")}</span><SegmentedControl<Region> label={t("calculator.region")} value={region} onChange={setRegion} options={(["EU","NA"] as Region[]).map(value=>({value,label:value,badge:REGION_MULTIPLIER[value]!==1?"×"+REGION_MULTIPLIER[value].toLocaleString(language):undefined}))}/></div><div className="min-w-0"><span className="boost-control-label">{t("calculator.boostMode")}</span><SegmentedControl<BoostMode> label={t("calculator.boostMode")} value={mode} onChange={setMode} options={(["solo","duo"] as BoostMode[]).map(value=>({value,label:t("calculator."+value),icon:<ModeArt mode={value}/>,badge:MODE_MULTIPLIER[value]!==1?"×"+MODE_MULTIPLIER[value].toLocaleString(language):undefined}))}/></div></div>
          <p className="text-sm leading-relaxed text-pretty text-muted-foreground">
            {t("detail."+mode)} <Link className="context-link" to="/disclaimer" target="_blank" rel="noopener">{t("journey.risk")}</Link>
          </p>
          <ModeComparison mode={mode} onSelect={setMode}/>
          <details className="boost-extras" open={!mobileSummary || addOns.length>0 || undefined}>
            <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold hover:text-accent focus-visible:outline focus-visible:outline-accent">
              {t("calculator.addOnsLabel",{percent:(ADDON_MULTIPLIER*100).toLocaleString(language)})} · {addOns.length}
            </summary>
            <h3 id="boost-extras-title" className="sr-only">{t("calculator.addOnsLabel",{percent:(ADDON_MULTIPLIER*100).toLocaleString(language)})}</h3>
            {chosen&&<p id="bundle-extras" className="mb-3 text-sm leading-relaxed text-muted-foreground">
              {discounted ? t("journey.bundleExtras",{saving:formatEUR(result.total-amount),base:formatEUR(result.total)}) : t("purchase.customTerms")}
            </p>}
            <div className="boost-addon-list" role="group" aria-labelledby="boost-extras-title" aria-describedby={chosen?"bundle-extras":undefined}>
              {availableAddOns.map(option=>{
                const active=addOns.includes(option.id);
                const nextTotal=calcBoostPrice({...priceInput,addOns:active?addOns.filter(id=>id!==option.id):[...addOns,option.id]}).total;
                const price=invalidRankRange ? "—" : chosen ? t("calculator.total")+" "+formatEUR(nextTotal) : "+"+formatEUR(Math.abs(nextTotal-result.total));
                return <BoostAddOnCard key={option.id} option={option} checked={active} onChange={()=>toggleAddOn(option.id)} price={price}/>;
              })}
            </div>
            <div className="boost-addon-total" aria-live="polite" aria-atomic="true">
              <span>{t("boostControls.selected",{count:addOns.length})}</span>
              {!invalidRankRange&&<span>{t("boostControls.total")}: <strong>+{formatEUR(result.total-calcBoostPrice({...priceInput,addOns:[]}).total)}</strong></span>}
            </div>
          </details>
          <PriorityOption checked={priority} onChange={setPriority} fee={chosen
            ? t("calculator.total")+" "+formatEUR(calcBoostPrice({...priceInput,priority:true}).total)
            : "+"+formatEUR(PRIORITY_FEE)}/>
          {mobileSummary&&<Button type="button" variant="outline" aria-haspopup="dialog"
            className="h-auto min-h-11 w-full gap-2 whitespace-normal" onClick={event=>openReview(event.currentTarget)}>
            {t("productFlow.review")} · {t("calculator.orderSummary")} <ArrowRight size={16}/>
          </Button>}
          </section>
        </div>

        {/* RIGHT: summary */}
        {!mobileSummary && <aside ref={desktopSummary} tabIndex={-1} id="boost-step-review" className="product-summary" onFocusCapture={()=>setActiveStep(5)} onPointerDownCapture={()=>setActiveStep(5)}>{summaryContent}</aside>}
      </div>
      <SavedQuotes compact />
      <BoostNextSteps/>
      {mobileSummary&&createPortal(<aside className="commerce-type product-mobile-summary" data-boost-game={game} aria-label={t("calculator.orderSummary")}>
        <Dialog.Root open={summaryOpen} onOpenChange={setSummaryOpen}>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-background/80"/>
            <Dialog.Content className="commerce-type product-mobile-summary product-dialog" data-boost-game={game}
              aria-describedby={undefined}
              onCloseAutoFocus={event=>{
                event.preventDefault();
                opener.current?.focus({preventScroll:true});
                opener.current=null;
              }}>
              <Dialog.Title className="sr-only">{t("calculator.orderSummary")}</Dialog.Title>
              <Dialog.Close className="context-link ml-auto flex min-h-11 items-center gap-2 px-2 text-sm">
                {t("common.close")} <ChevronDown size={16}/>
              </Dialog.Close>
              <div className="product-expanded-summary">{summaryContent}</div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
        <div ref={mobileBar} className="product-mobile-bar">
          {atBundles?<button type="button" className="quote-return" onClick={()=>focusGoal()}>
            <span>{t("purchase.backQuote")} <CaretUp size={16}/></span>
            <span>{quoteGoal||services.find(s=>s.id===service)?.label}{!invalidRankRange&&" · "+mobileTotal}</span>
          </button>:<>
          <button type="button" className="summary-details-toggle"
            aria-label={t("productFlow.showDetails")} aria-describedby={summaryId+"-quote"}
            aria-expanded={summaryOpen} aria-haspopup="dialog" onClick={event=>openReview(event.currentTarget)}>
            <span className="dock-total"><strong aria-live="polite" aria-atomic="true" data-long={mobileTotal.length>7}>{invalidRankRange?'—':mobileTotal}</strong><CaretUp size={16} aria-hidden="true"/></span>
            <span id={summaryId+"-quote"} className="dock-goal">
              {invalidRankRange?t("productFlow.goal"):needsGoal?t("purchase.example"):chosen?t("journey.fixed"):quoteGoal || services.find(s=>s.id===service)?.label}
              {!chosen&&!invalidRankRange&&!needsGoal&&<span className={eligible&&match?"sr-only":"dock-mode"}> · {region} {t("calculator."+mode)}</span>}
            </span>
          </button>
          {!invalidRankRange&&match&&(eligible?
            <div className="route-offer" data-selected={Boolean(chosen)}>
              <button type="button" onClick={()=>setPicked(chosen?null:match.id)}
                aria-label={chosen?t("journey.regular")+" "+formatEUR(result.total):t("journey.switch")+" "+formatEUR(match.bundlePrice)+". "+t("journey.save",{amount:formatEUR(result.total-match.bundlePrice)})}>
                <span>{chosen?t("journey.custom"):t("journey.switch")}</span>
                <span>{chosen?formatEUR(result.total):formatEUR(match.bundlePrice)+" · −"+formatEUR(result.total-match.bundlePrice)}</span>
              </button>
            </div>:offer)}
          <Button variant="hero" className={cn("product-cta-tone min-h-12 whitespace-normal px-3 text-sm",eligible&&match&&!checkoutBlocked&&"flex-col gap-0 py-1")}
            disabled={checkoutBlocked || (preview && !needsGoal)} aria-describedby={checkoutBlocked?summaryId+"-blocked":undefined} onClick={goToCheckout}>
            <ThemeSurface game={game}/>{adjusted?t("purchase.confirm"):needsGoal?setGoalLabel:preview?t("experience.closed"):checkoutBlocked?t("calculator.continueToCheckout"):t("actions.checkout")}
            {!preview&&!adjusted&&!needsGoal&&!checkoutBlocked&&<span className={eligible&&match?"block text-xs font-semibold":"sr-only"}>{formatEUR(amount)}</span>}{(!preview||needsGoal)&&(!eligible||!match||checkoutBlocked)&&<ArrowRight size={16} aria-hidden="true"/>}
          </Button>
          {adjusted&&!checkoutBlocked&&<p role="status" className="col-span-full text-sm text-accent">{t("purchase.autoTarget",{rank:rankName(ranks[to])})}</p>}
          {checkoutBlocked&&<p id={summaryId+"-blocked"} role="status" className="product-mobile-blocked">{blockedReason}</p>}
          </>}
        </div>
      </aside>,document.body)}

    </section>
  );
};

