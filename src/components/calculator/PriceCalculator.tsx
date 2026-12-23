import {Accordion,AccordionItem,AccordionTrigger,AccordionContent} from '@/components/ui/accordion';
import { SaveQuote, SavedQuotes } from "@/components/SavedQuotes";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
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
import { ArrowRight, Zap, ShoppingCart, Trophy, Target, ChevronDown, ShieldCheck } from '@/components/icons/ClutchIcon';
import { cn } from "@/lib/utils";
import { useLocale } from "@/i18n/LocaleContext";

const games: GameId[] = ['valorant','cs2'];

const MAX_VALORANT_RR=Math.max(...VALORANT_RANKS.map((_,index)=>valorantRRRange(index).max));

export const PriceCalculator = ({onSelectionChange}:{onSelectionChange?:(game:GameId,service:ServiceType,mapId:string)=>void}) => {
  const { t, language } = useLocale();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const numberParam = (key: string, fallback: number, min: number, max: number) => {
    const raw = params.get(key);
    const value = raw === null ? NaN : Number(raw);
    return Number.isInteger(value) && value >= min && value <= max ? value : fallback;
  };
  const initialGame = (params.get("game") as GameId) === "cs2" ? "cs2" : "valorant";
  const initialServiceParam = params.get("service") as ServiceType | null;
  const [coachingTopic, setCoachingTopic] = useState("");
  const [game, setGame] = useState<GameId>(initialGame);
  const [service, setService] = useState<ServiceType>(
    initialServiceParam && ["rank", "placement", "wingman", "map", "wins"].includes(initialServiceParam)
      ? (initialServiceParam as ServiceType)
      : "rank",
  );
  const ranks = getRanks(game, service);

  const [from, setFrom] = useState(() => numberParam("from", 0, 0, ranks.length - 1));
  const [to, setTo] = useState(() => numberParam("to", 3, 0, ranks.length - 1));
  const [region, setRegion] = useState<Region>(params.get("region") === "NA" ? "NA" : "EU");
  const [mode, setMode] = useState<BoostMode>(params.get("mode") === "duo" ? "duo" : "solo");
  const [selectedAddOns, setAddOns] = useState<string[]>(() => (params.get("addons") || "").split(",").filter(Boolean));
  const availableAddOns = getAddOns(game);
  const addOns = [...new Set(selectedAddOns.filter(id => availableAddOns.some(option => option.id === id)))];
  const [priority, setPriority] = useState(params.get("priority") === "1");
  const [wins, setWins] = useState<number>(() => numberParam("wins", 5, 1, 100));
  const [mapId, setMapId] = useState<string>(CS2_MAPS.find(map => map.id === params.get("map"))?.id ?? CS2_MAPS[0].id);
  useEffect(()=>{onSelectionChange?.(game,service,mapId);},[game,service,mapId,onSelectionChange]);

  // Win-boost inputs: current rank/RR (Valorant) or current Premier rating (CS2).
  const [winValRank, setWinValRank] = useState<number>(() => numberParam("winRank", 9, 0, 24)); // Gold I default
  const [winValRR, setWinValRR]     = useState<number>(() => clampRR(winValRank, numberParam("winRR", 50, 0, MAX_VALORANT_RR)));
  const [winCsRating, setWinCsRating] = useState<number>(() => numberParam("winRating", 8000, 100, 40000));

  // CS2 Premier rank uses numeric ratings (Eldorado-style) instead of fixed steps.
  const [csFromRating, setCsFromRating] = useState<number>(() => numberParam("fromRating", 5000, 100, 40000));
  const [csToRating, setCsToRating] = useState<number>(() => numberParam("toRating", 15000, 100, 40000));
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
    setReviewedSteps([1]);
    setGame(g);
    // Wingman, Map and Faceit are CS2-only; we keep Placement on both (CS2 = Premier placements).
    if (g === "valorant" && (service === "wingman" || service === "map")) setService("rank");
    setFrom(0);
    setTo(g === "valorant" ? 3 : 2);
  };

  const handleServiceChange = (s: ServiceType) => {
    if (s === "coaching" || s === "faceit") {
      navigate("/coaching?" + new URLSearchParams({game,service:s}));
      return;
    }
    setReviewedSteps([1,2]);
    setService(s);
    setFrom(0);
    setTo(2);
    // Continue to the goal step without hiding any earlier choices.
    requestAnimationFrame(() => {
      const el = document.getElementById("boost-step-goal");
      if (el) {
        setActiveStep(3);
        el.focus({preventScroll:true});
        const y = el.getBoundingClientRect().top + window.scrollY - 112;
        window.scrollTo({ top: y, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      }
    });
  };

  const handleFromChange = (i: number) => {
    setFrom(i);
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
  const goToCheckout = () => {
    if (checkoutBlocked) return;
    navigate("/checkout?" + selectionParams());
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

  const [activeStep,setActiveStep]=useState(1);
  const [reviewedSteps,setReviewedSteps]=useState<number[]>([]);
  const confirmStep=(step:number)=>setReviewedSteps(current=>current.includes(step)?current:[...current,step]);
  const [mobileSummary,setMobileSummary]=useState(()=>matchMedia("(max-width:1023px)").matches);
  const [summaryOpen,setSummaryOpen]=useState(false);
  const desktopSummary=useStickySummary(!mobileSummary);
  const mobileBar=useRef<HTMLDivElement>(null),summaryToggle=useRef<HTMLButtonElement>(null);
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
    if(!summaryOpen||!mobileSummary)return;
    const frame=requestAnimationFrame(()=>document.getElementById(summaryId)?.focus({preventScroll:true}));
    return()=>cancelAnimationFrame(frame);
  },[summaryOpen,mobileSummary,summaryId]);
  const routePairs = game === "valorant" ? [["iron-1","silver-1"],["silver-1","platinum-1"],["gold-1","diamond-1"]] : [["Silver I","Gold Nova I"],["Gold Nova I","Master Guardian I"],["Master Guardian I","Legendary Eagle"]];
  const rankRoutes = routePairs.map(([start,end])=>({from:ranks.findIndex(rank=>(game==="valorant"?rank.id:rank.name)===start),to:ranks.findIndex(rank=>(game==="valorant"?rank.id:rank.name)===end)})).filter(route=>route.from>=0&&route.to>route.from);
  const ratingRoutes = [[5000,10000],[10000,15000],[15000,20000]];
  const steps=["game","service","goal","options","review"] as const;
  const belowPremierMinimum=usePremierNumeric&&csFromRating<PREMIER_MIN_RATING;
  const invalidRankRange=["rank","map","wingman"].includes(service)&&(usePremierNumeric?csToRating<=csFromRating||csToRating>40000:to<=from);
  const checkoutBlocked=belowPremierMinimum||invalidRankRange||result.total<MIN_BOOST_PRICE;
  const blockedReason=belowPremierMinimum?t("calculator.premierMinRequirement").replace("{value}",String(PREMIER_MIN_RATING)):invalidRankRange?t("rankPicker.validRange"):t("calculator.minimumPurchase").replace("{value}",formatEUR(MIN_BOOST_PRICE));
  const stepComplete=(step:number)=>reviewedSteps.includes(step)&&(step<3||!checkoutBlocked);
  const confirmReview=()=>{if(!checkoutBlocked)setReviewedSteps([1,2,3,4])};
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

  const summaryContent=(<div className="boost-summary overflow-hidden rounded-2xl border border-accent/30 bg-gradient-to-b from-card to-background p-6 shadow-[var(--shadow-card)]">
            <div className="summary-details">
            <BoostStepHeading number={5} title={t("calculator.orderSummary")}/>
            <p className="summary-service">{t(`calculator.game.${game}`)} · {services.find(option => option.id === service)?.label}</p>

            {service === "placement" ? (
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
                {usePremierNumeric ? <><div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background/40 p-3 text-sm"><span className="font-bold">{csFromRating.toLocaleString(language)} Premier</span><ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground"/><span className="font-bold text-accent">{csToRating.toLocaleString(language)} Premier</span></div><p className="rank-distance">{t("rankPicker.ratingDistance",{count:Math.max(0,csToRating-csFromRating).toLocaleString(language)})}</p></> : <RankRangeSummary from={ranks[from]} to={ranks[to]} divisions={to-from}/>}
              </div>
            )}

            {["rank","map","wingman"].includes(service) && !usePremierNumeric && <Accordion type="single" collapsible className="rank-journey-details"><AccordionItem value="journey" className="border-0"><AccordionTrigger className="rank-journey-trigger hover:no-underline">{t("experience.rankJourney")}</AccordionTrigger><AccordionContent><div className="rank-journey-list">{ranks.slice(from,to+1).map(rank=><div key={rank.id}>{rank.image&&<img src={rank.image} alt="" width={32} height={32} loading="lazy"/>}<span>{rankName(rank)}</span></div>)}</div></AccordionContent></AccordionItem></Accordion>}
            <BoostPriceBreakdown input={priceInput}/>

            <div className="boost-save-quote"><SaveQuote query={selectionParams().toString()} title={quoteTitle} price={result.total}/></div>
            </div>
            <div className="summary-footer">

            <div className="summary-total-row flex items-end justify-between">
              <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{t("calculator.total")}</div>
              <SummaryPrice className="boost-summary-total text-4xl font-extrabold" value={result.total} announce={!mobileSummary}/>
            </div>

            {(() => {
              const belowPremierMin = usePremierNumeric && csFromRating < PREMIER_MIN_RATING;
              const belowMin = result.total < MIN_BOOST_PRICE;
              const blocked = checkoutBlocked;
              return (
                <>
                  <Button variant="hero" size="lg" className="summary-checkout product-cta-tone mt-5 w-full gap-2" onClick={goToCheckout} disabled={blocked}>
                    <ThemeSurface game={game}/><ShoppingCart className="h-4 w-4" /> {t("calculator.continueToCheckout")}
                  </Button>
                  {belowPremierMin && (
                    <p className="mt-3 text-center text-[11px] font-semibold text-coral">
                      {t("calculator.premierMinRequirement").replace("{value}", String(PREMIER_MIN_RATING))}
                    </p>
                  )}
                  {!belowPremierMin && invalidRankRange && <p className="mt-3 text-center text-xs text-coral">{t("rankPicker.validRange")}</p>}
                  {!belowPremierMin && !invalidRankRange && belowMin && (
                    <p className="mt-3 text-center text-[11px] font-semibold text-coral">
                      {t("calculator.minimumPurchase").replace("{value}", formatEUR(MIN_BOOST_PRICE))}
                    </p>
                  )}
                  {!blocked && (
                    <SummaryTrust/>
                  )}
                </>
              );
            })()}
            </div>
          </div>);
  return (
    <section id="calculator" data-boost-game={game} className="container py-20 scroll-mt-20">
      <Dialog open={Boolean(coachingTopic)} onOpenChange={open => { if (!open) setCoachingTopic(""); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{game === "cs2" ? "CS2" : "Valorant"} · {coachingTopic}</DialogTitle>
            <DialogDescription>Tell our team your current rank and what you want to work on.</DialogDescription>
          </DialogHeader>
          <section className="space-y-3">
            <h3 className="font-semibold">Continue in Discord</h3>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground"><li>Join the server and verify in <strong>#verify</strong>.</li><li>Open <strong>#ticket-for-order</strong> and select Create ticket.</li><li>Describe your coaching goal. Support will reply in your ticket.</li></ol>
            <a className="inline-block rounded-md bg-primary px-4 py-2 font-semibold text-primary-foreground" href="https://discord.gg/N4J4NG8EW" target="_blank" rel="noopener">Join Discord <ArrowRight size={16}/></a>
          </section>
          <section className="space-y-2 border-t border-border pt-4">
            <p className="text-sm text-muted-foreground">Prefer email? Send your question through the website.</p>
            <a className="font-semibold text-accent hover:underline" href={"/contact?" + new URLSearchParams({game: game === "cs2" ? "Counter-Strike 2" : "Valorant",topic:coachingTopic})}>Create ClutchVela ticket <ArrowRight size={16}/></a>
          </section>
        </DialogContent>
      </Dialog>
      <div className="boost-intro">
        <div className="boost-intro-label">
          <ThemeTone game={game} className="product-tone-badge"><span><Zap className="h-3.5 w-3.5" /> {t("calculator.badge")}</span></ThemeTone>
        </div>
        <h1>
          {t("calculator.titlePrefix")} <ThemeTone game={game}>{t("calculator.titleAccent")}</ThemeTone>
        </h1>
        <p className="mt-3 text-muted-foreground">{t("calculator.subtitle")}</p>
        <div className="product-intro-meta"><BoostAvailability /><Link className="product-trust" to="/protection"><ShieldCheck size={14} aria-hidden="true"/>TradeShield</Link></div>
      </div>

      <nav className="boost-step-nav" aria-label={t("productFlow.steps")}><ol>{steps.map((key,index)=><li key={key}><a href={"#boost-step-"+key} aria-current={activeStep===index+1?"step":undefined} onClick={event=>{setActiveStep(index+1);if(key==="review")confirmReview();if(key==="review"&&mobileSummary){event.preventDefault();setSummaryOpen(true)}}}><StepBadge compact number={index+1} complete={stepComplete(index+1)}/><b>{t("productFlow."+key)}</b></a></li>)}</ol><div className="boost-step-progress" aria-hidden="true"><span style={scaleProgress([1,2,3,4].filter(stepComplete).length/4)}/></div></nav>
      <div className="boost-panel product-layout">
        {/* LEFT: configuration */}
        <div className="boost-config" data-reveal-container>
          <section id="boost-step-game" className="boost-step" data-complete={stepComplete(1)} aria-labelledby="boost-step-title-1" tabIndex={-1} onFocusCapture={()=>setActiveStep(1)} onPointerDownCapture={()=>setActiveStep(1)}>
          <BoostStepHeading complete={stepComplete(1)} number={1} title={t("productFlow.game")}/>
          <SegmentedControl label={t("productFlow.game")} value={game} onChange={handleGameChange} options={games.map(id=>({value:id,label:t(`calculator.game.${id}`),icon:<span className="boost-game-icon" data-game={id}><img src={id==='valorant'?'/games/valorant.svg':'/games/counterstrike.svg'} width={22} height={22} alt=""/></span>}))}/>
          </section>
          {/* Service tabs */}
          <section id="boost-step-service" className="boost-step" data-complete={stepComplete(2)} aria-labelledby="boost-step-title-2" tabIndex={-1} onFocusCapture={()=>setActiveStep(2)} onPointerDownCapture={()=>setActiveStep(2)}>
            <BoostStepHeading complete={stepComplete(2)} number={2} title={t("productFlow.service")}/>

            <SegmentedControl className="is-services" label={t("calculator.serviceTypeLabel")} value={service}
              onChange={handleServiceChange} options={services.map(({id,label})=>({
                value:id, label, icon:<ServiceArt game={game} service={id}/>,
                hint:t("boostControls."+ (game==="cs2"&&id==="rank"?"premier":id))
              }))}/>
          </section>

          <section id="boost-step-goal" className="boost-step" data-complete={stepComplete(3)} aria-labelledby="boost-step-title-3" tabIndex={-1} onFocusCapture={()=>setActiveStep(3)} onPointerDownCapture={()=>setActiveStep(3)} onChangeCapture={()=>confirmStep(3)} onClick={event=>{if((event.target as Element).closest("button[aria-pressed],button[role=radio]"))confirmStep(3)}}>
          <BoostStepHeading complete={stepComplete(3)} number={3} title={t("productFlow.goal")}/>
          {["rank","map","wingman"].includes(service)&&<div className="rank-quick-routes">
            <span>{t("rankPicker.quickRoutes")}</span>
            <p>{t("rankPicker.routeHint")}</p>
            <div>
              {usePremierNumeric ? ratingRoutes.map(([start,end])=>
                <QuickRoute key={start} from={start} to={end} language={language}
                  selected={csFromRating===start&&csToRating===end}
                  onChoose={()=>{setCsFromRating(start);setCsToRating(end);setCsFromText(String(start));setCsToText(String(end));}}/>
              ) : rankRoutes.map(route=>
                <QuickRoute key={route.from} from={ranks[route.from]} to={ranks[route.to]}
                  selected={from===route.from&&to===route.to}
                  onChoose={()=>{setFrom(route.from);setTo(route.to);}}/>
              )}
            </div>
          </div>}
          {/* Map picker (CS2 map service) */}
          {service === "map" && <MapSelect value={mapId} onChange={setMapId} label={t("calculator.mapLabel")}/>}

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
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{t("calculator.oneTimePayment")}</span>
                <span className="mt-1 text-3xl font-extrabold text-success">{formatEUR(PLACEMENT_FLAT_PRICE)}</span>
              </div>
            </div>
          ) : service !== "wins" ? (
            <div className="grid gap-5 md:grid-cols-2">
              {usePremierNumeric ? (
                <>
                  <div>
                    <Label className="mb-3 block text-xs font-bold uppercase tracking-wider text-muted-foreground">{t("calculator.currentPremierRating")}</Label>
                    <input
                      type="text" inputMode="numeric"
                      value={csFromText}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/[^\d]/g, "").slice(0, 5);
                        setCsFromText(raw);
                        if (raw === "") return;
                        const v = Math.min(40000, Number(raw));
                        setCsFromRating(v);
                      }}
                      onBlur={() => {
                        const v = Math.max(0, Math.min(40000, Number(csFromText) || 0));
                        setCsFromRating(v);
                        setCsFromText(String(v));
                        if (csToRating <= v) {
                          const nt = Math.min(40000, v + 1000);
                          setCsToRating(nt);
                          setCsToText(String(nt));
                        }
                      }}
                      placeholder="e.g. 8200"
                      className="w-full rounded-xl border border-border bg-background/40 px-4 py-3 text-lg font-bold text-foreground outline-none transition-all focus:border-accent"
                    />
                    <p className="mt-1 text-[11px] text-muted-foreground">{t("calculator.premierRangeHint")}</p>
                  </div>
                  <div>
                    <Label className="mb-3 block text-xs font-bold uppercase tracking-wider text-muted-foreground">{t("calculator.desiredPremierRating")}</Label>
                    <input
                      type="text" inputMode="numeric"
                      value={csToText}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/[^\d]/g, "").slice(0, 5);
                        setCsToText(raw);
                        if (raw === "") return;
                        setCsToRating(Math.min(40000, Number(raw)));
                      }}
                      onBlur={() => {
                        const v = Math.max(csFromRating + 1, Math.min(40000, Number(csToText) || 0));
                        setCsToRating(v);
                        setCsToText(String(v));
                      }}
                      placeholder="e.g. 18500"
                      className="w-full rounded-xl border border-border bg-background/40 px-4 py-3 text-lg font-bold text-accent outline-none transition-all focus:border-accent"
                    />
                    <p className="mt-1 text-[11px] text-muted-foreground">{t("calculator.mustBeHigher")}</p>
                  </div>
                </>
              ) : game === "cs2" && service !== "rank" ? (
                <>
                  <RankTierPicker ranks={ranks} value={from} onChange={handleFromChange} label={t("calculator.currentRank")} />
                  <RankTierPicker ranks={ranks} value={to} onChange={setTo} disabledBefore={from} label={t("calculator.desiredRank")} />
                </>
              ) : (
                <>
                  <RankTierPicker ranks={ranks} value={from} onChange={handleFromChange} label={t("calculator.currentRank")} />
                  <RankTierPicker ranks={ranks} value={to} onChange={setTo} disabledBefore={from} label={t("calculator.desiredRank")} />
                </>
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
                  <Label className="mb-2 block text-xs font-bold uppercase tracking-wider text-muted-foreground">{t("calculator.yourCurrentPremierRating")}</Label>
                  <input
                    type="text" inputMode="numeric"
                    value={winCsText}
                    onChange={(e) => {
                      const raw = e.target.value.replace(/[^\d]/g, "").slice(0, 5);
                      setWinCsText(raw);
                      if (raw !== "") setWinCsRating(Math.min(40000, Number(raw)));
                    }}
                    onBlur={() => {
                      const v = Math.max(0, Math.min(40000, Number(winCsText) || 0));
                      setWinCsRating(v);
                      setWinCsText(String(v));
                    }}
                    placeholder="e.g. 8200"
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-semibold text-foreground"
                  />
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
                        <span className="mt-0.5 block text-[9px] font-bold uppercase tracking-wider text-coral">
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

          </section>
          <section id="boost-step-options" className="boost-step" data-complete={stepComplete(4)} aria-labelledby="boost-step-title-4" tabIndex={-1} onFocusCapture={()=>setActiveStep(4)} onPointerDownCapture={()=>setActiveStep(4)} onChangeCapture={()=>confirmStep(4)} onClick={event=>{if((event.target as Element).closest("button[role=switch]"))confirmStep(4)}}>
          <BoostStepHeading complete={stepComplete(4)} number={4} title={t("productFlow.options")}/>
          <div className="boost-setup grid gap-4 md:grid-cols-2"><div className="min-w-0"><span className="boost-control-label">{t("calculator.region")}</span><SegmentedControl<Region> label={t("calculator.region")} value={region} onChange={setRegion} options={(["EU","NA"] as Region[]).map(value=>({value,label:value,badge:REGION_MULTIPLIER[value]!==1?"×"+REGION_MULTIPLIER[value].toLocaleString(language):undefined}))}/></div><div className="min-w-0"><span className="boost-control-label">{t("calculator.boostMode")}</span><SegmentedControl<BoostMode> label={t("calculator.boostMode")} value={mode} onChange={setMode} options={(["solo","duo"] as BoostMode[]).map(value=>({value,label:t("calculator."+value),icon:<ModeArt mode={value}/>,badge:MODE_MULTIPLIER[value]!==1?"×"+MODE_MULTIPLIER[value].toLocaleString(language):undefined}))}/></div></div>
          <ModeComparison mode={mode} onSelect={setMode}/>
          <div className="boost-extras">
            <h3 id="boost-extras-title" className="boost-control-label">{t("calculator.addOnsLabel",{percent:(ADDON_MULTIPLIER*100).toLocaleString(language)})}</h3>
            <div className="boost-addon-list" role="group" aria-labelledby="boost-extras-title">
              {availableAddOns.map(option=>{
                const active=addOns.includes(option.id);
                const delta=Math.abs(calcBoostPrice({...priceInput,addOns:active?addOns.filter(id=>id!==option.id):[...addOns,option.id]}).total-result.total);
                return <BoostAddOnCard key={option.id} option={option} checked={active} onChange={()=>toggleAddOn(option.id)} price={formatEUR(delta)}/>;
              })}
            </div>
            <div className="boost-addon-total" aria-live="polite" aria-atomic="true">
              <span>{t("boostControls.selected",{count:addOns.length})}</span>
              <span>{t("boostControls.total")}: <strong>+{formatEUR(result.total-calcBoostPrice({...priceInput,addOns:[]}).total)}</strong></span>
            </div>
          </div>
          <PriorityOption checked={priority} onChange={setPriority} fee={formatEUR(PRIORITY_FEE)}/>
          </section>
        </div>

        {/* RIGHT: summary */}
        {!mobileSummary && <aside ref={desktopSummary} tabIndex={-1} id="boost-step-review" className="product-summary" onFocusCapture={()=>setActiveStep(5)} onPointerDownCapture={()=>setActiveStep(5)}>{summaryContent}</aside>}
      </div>
      <SavedQuotes compact />
      <BoostNextSteps/>
      {mobileSummary&&createPortal(<aside className="commerce-type product-mobile-summary" data-boost-game={game} aria-label={t("calculator.orderSummary")} onKeyDown={event=>{if(event.key==="Escape"&&summaryOpen){event.stopPropagation();setSummaryOpen(false);summaryToggle.current?.focus()}}}>
        <div id={summaryId} tabIndex={-1} role="region" aria-label={t("calculator.orderSummary")} className="product-expanded-summary" hidden={!summaryOpen}>{summaryContent}</div>
        <div ref={mobileBar} className="product-mobile-bar">
          <div><button ref={summaryToggle} type="button" className="summary-details-toggle" aria-expanded={summaryOpen} aria-controls={summaryId} onClick={()=>{setActiveStep(5);confirmReview();setSummaryOpen(value=>!value)}}>{t(summaryOpen?"productFlow.hideDetails":"productFlow.showDetails")}<ChevronDown size={16} aria-hidden="true"/></button><strong aria-live="polite" aria-atomic="true"><SummaryPrice value={result.total}/></strong></div>
          <Button variant="hero" className="product-cta-tone min-h-12 whitespace-normal px-4 text-sm" disabled={checkoutBlocked} aria-describedby={checkoutBlocked?summaryId+"-blocked":undefined} onClick={goToCheckout}><ThemeSurface game={game}/>{t("calculator.continueToCheckout")}<ArrowRight size={16}/></Button>
          {checkoutBlocked&&<p id={summaryId+"-blocked"} role="status" className="product-mobile-blocked">{blockedReason}</p>}
        </div>
      </aside>,document.body)}

    </section>
  );
};

