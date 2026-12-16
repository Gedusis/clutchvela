import { SaveQuote, SavedQuotes } from "@/components/SavedQuotes";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useStickySummary } from "@/hooks/useStickySummary";
import { createPortal } from "react-dom";
import { BoostStepHeading } from "./BoostStepHeading";
import "./product-layout.css";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  getAddOns,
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
  type Rank,
  type Region,
  type ServiceType,
} from "@/data/pricing";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Crosshair, Gamepad2, ArrowRight, Zap, Globe, Users, ShoppingCart, Trophy, Map as MapIcon, Swords, Target, GraduationCap, Flame, ChevronDown, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { translate } from "@/i18n/LocaleContext";
import { BoostersOnline } from "@/components/BoostersOnline";
import { useLocale } from "@/i18n/LocaleContext";

const games: { id: GameId; icon: typeof Crosshair }[] = [
  { id: "valorant", icon: Crosshair },
  { id: "cs2",      icon: Gamepad2 },
];

/** Brightness ramp 60% → 100% so higher ranks read as "brighter" text. */
function rankBrightness(index: number, total: number): number {
  if (total <= 1) return 1;
  return 0.6 + (index / (total - 1)) * 0.4;
}

/** Text-only dropdown rank picker used for CS2 (all CS2 services). */
function CS2RankPicker({
  ranks,
  value,
  onChange,
  disabledBefore = -1,
  label,
}: {
  ranks: Rank[];
  value: number;
  onChange: (i: number) => void;
  disabledBefore?: number;
  label: string;
}) {
  const total = ranks.length;
  const hintId = useId();
  const disabledHint = translate("calculator.higherRankHint");
  const current = ranks[value];
  const currentBrightness = rankBrightness(value, total);
  return (
    <div>
      <Label className="mb-3 block text-xs font-bold uppercase tracking-wider text-muted-foreground">{label}</Label>
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="flex w-full items-center justify-between rounded-xl border border-border bg-background/40 px-4 py-3 text-left transition-all hover:border-accent/60"
          >
            <span
              className="flex items-center gap-3 text-sm font-bold text-foreground"
              style={{ opacity: currentBrightness, textShadow: `0 0 ${8 * currentBrightness}px hsl(var(--accent) / ${0.3 * currentBrightness})` }}
            >
              {current.image && <img src={current.image} alt="" className="h-8 w-20 shrink-0 object-contain" />}
              {current.name}{current.tier && ` ${current.tier}`}
            </span>
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="max-h-72 w-[var(--radix-popover-trigger-width)] overflow-y-auto p-1">
          {ranks.map((r, i) => {
            const disabled = i <= disabledBefore;
            const active = i === value;
            const brightness = rankBrightness(i, total);
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => !disabled && onChange(i)}
                disabled={disabled}
                title={disabled ? disabledHint : undefined}
                aria-describedby={disabled ? hintId : undefined}
                className={cn(
                  "flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm font-semibold transition-colors",
                  active ? "bg-accent/15 text-accent" : "text-foreground hover:bg-secondary",
                  disabled && "cursor-not-allowed opacity-25 hover:bg-transparent",
                )}
              >
                <span className="flex items-center gap-3"
                  style={{
                    opacity: brightness,
                    textShadow: active ? undefined : `0 0 ${6 * brightness}px hsl(var(--accent) / ${0.25 * brightness})`,
                  }}
                >
                  {r.image && <img src={r.image} alt="" loading="lazy" className="h-7 w-16 shrink-0 object-contain" />}
                  {r.name}{r.tier && ` ${r.tier}`}
                </span>
                {active && <span className="text-[10px] font-bold uppercase tracking-wider text-accent">{translate("calculator.selected")}</span>}
              </button>
            );
          })}
        </PopoverContent>
      </Popover>
      {disabledBefore >= 0 && <p id={hintId} className="mt-2 text-xs text-muted-foreground">{disabledHint}</p>}
    </div>
  );
}

function RankPicker({
  ranks,
  value,
  onChange,
  disabledBefore = -1,
  label,
}: {
  ranks: Rank[];
  value: number;
  onChange: (i: number) => void;
  disabledBefore?: number;
  label: string;
}) {
  const hintId = useId();
  const disabledHint = translate("calculator.higherRankHint");
  return (
    <div>
      <Label className="mb-3 block text-xs font-bold uppercase tracking-wider text-muted-foreground">{label}</Label>
      <div className="rank-grid grid max-h-80 grid-cols-3 gap-2 overflow-y-auto rounded-xl border border-border bg-background/40 p-2 sm:grid-cols-4 lg:grid-cols-3">
        {ranks.map((r, i) => {
          const disabled = i <= disabledBefore;
          const active = i === value;
          return (
            <button
              key={r.id}
              aria-pressed={active}
              type="button"
              onClick={() => !disabled && onChange(i)}
              disabled={disabled}
              title={disabled ? disabledHint : undefined}
              aria-describedby={disabled ? hintId : undefined}
              className={cn(
                "group flex flex-col items-center justify-center gap-1 rounded-lg border p-2 text-center text-[11px] font-semibold transition-all",
                active
                  ? "border-accent bg-accent/15 text-accent shadow-[0_0_20px_hsl(var(--accent)/0.3)]"
                  : "border-border bg-card text-muted-foreground hover:border-accent/50 hover:text-foreground",
                disabled && "cursor-not-allowed border-dashed opacity-40 saturate-0 hover:border-border",
              )}
            >
                {r.image ? (
                  <img
                    src={r.image}
                    alt=""
                    width={40}
                    height={40}
                    loading="lazy"
                    className="h-9 w-9 object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)]"
                    aria-hidden
                  />
                ) : (
                  <span
                    className="h-5 w-5 rounded-full ring-2 ring-background"
                    style={{ background: r.color }}
                    aria-hidden
                  />
                )}
              <span className="leading-tight">
                {r.name}{r.tier && <> <span className="opacity-70">{r.tier}</span></>}
              </span>
            </button>
          );
        })}
      </div>
      {disabledBefore >= 0 && <p id={hintId} className="mt-2 text-xs text-muted-foreground">{disabledHint}</p>}
    </div>
  );
}

export const PriceCalculator = ({onSelectionChange}:{onSelectionChange?:(game:GameId,service:ServiceType,mapId:string)=>void}) => {
  const { t } = useLocale();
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
  const addOns = selectedAddOns.filter(id => availableAddOns.some(option => option.id === id));
  const [priority, setPriority] = useState(params.get("priority") === "1");
  const [wins, setWins] = useState<number>(() => numberParam("wins", 5, 1, 100));
  const [mapId, setMapId] = useState<string>(CS2_MAPS.find(map => map.id === params.get("map"))?.id ?? CS2_MAPS[0].id);
  useEffect(()=>{onSelectionChange?.(game,service,mapId);},[game,service,mapId,onSelectionChange]);

  // Win-boost inputs: current rank/RR (Valorant) or current Premier rating (CS2).
  const [winValRank, setWinValRank] = useState<number>(() => numberParam("winRank", 9, 0, 24)); // Gold I default
  const [winValRR, setWinValRR]     = useState<number>(() => numberParam("winRR", 50, 0, 100));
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
    setGame(g);
    // Wingman, Map and Faceit are CS2-only; we keep Placement on both (CS2 = Premier placements).
    if (g === "valorant" && (service === "wingman" || service === "map")) setService("rank");
    setFrom(0);
    setTo(g === "valorant" ? 3 : 2);
  };

  const handleServiceChange = (s: ServiceType) => {
    // Coming-soon services route to a dedicated page instead of mutating state.
    if (s === "coaching") { navigate("/request?" + new URLSearchParams({game: game === "cs2" ? "Counter-Strike 2" : "Valorant",topic:"Online coaching"})); return; }
    if (s === "faceit") { navigate("/request?" + new URLSearchParams({game:"Counter-Strike 2",topic:"FACEIT coaching"})); return; }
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
    if (usePremierNumeric && csFromRating < PREMIER_MIN_RATING || result.total < MIN_BOOST_PRICE) return;
    navigate("/checkout?" + selectionParams());
  };

  // Service tab definitions, filtered per game below.
  const allServices: { id: ServiceType; label: string; icon: typeof Crosshair; comingSoon?: boolean }[] = [
    { id: "rank",      label: game === "cs2" ? t("calculator.service.premierBoost") : t("calculator.service.rankBoost"), icon: Swords },
    { id: "placement", label: game === "cs2" ? t("calculator.service.premierPlacements") : t("calculator.service.placementGames"), icon: Target },
    { id: "wins",      label: t("calculator.service.winBoost"),       icon: Trophy },
    { id: "wingman",   label: t("calculator.service.wingman"),         icon: Users },
    { id: "map",       label: t("calculator.service.mapRank"),        icon: MapIcon },
    { id: "faceit",    label: t("calculator.service.faceit"),          icon: Flame, comingSoon: false },
    { id: "coaching",  label: t("calculator.service.coaching"),        icon: GraduationCap, comingSoon: false },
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
  const [mobileSummary,setMobileSummary]=useState(()=>matchMedia("(max-width:1023px)").matches);
  const [summaryOpen,setSummaryOpen]=useState(false);
  const desktopSummary=useStickySummary(!mobileSummary);
  const mobileBar=useRef<HTMLDivElement>(null),summaryToggle=useRef<HTMLButtonElement>(null);
  const summaryId=useId();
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
    if(!summaryOpen||!mobileSummary)return;
    const frame=requestAnimationFrame(()=>document.getElementById(summaryId)?.focus({preventScroll:true}));
    return()=>cancelAnimationFrame(frame);
  },[summaryOpen,mobileSummary,summaryId]);
  const steps=["game","service","goal","options","review"] as const;
  const belowPremierMinimum=usePremierNumeric&&csFromRating<PREMIER_MIN_RATING;
  const checkoutBlocked=belowPremierMinimum||result.total<MIN_BOOST_PRICE;
  const blockedReason=belowPremierMinimum?t("calculator.premierMinRequirement").replace("{value}",String(PREMIER_MIN_RATING)):t("calculator.minimumPurchase").replace("{value}",formatEUR(MIN_BOOST_PRICE));
  const summaryContent=(<div className="boost-summary overflow-hidden rounded-2xl border border-accent/30 bg-gradient-to-b from-card to-background p-6 shadow-[var(--shadow-card)]">
            <div className="summary-details">
            <BoostStepHeading number={5} title={t("calculator.orderSummary")}/>
            <p className="mt-2 text-sm text-muted-foreground">{t(`calculator.game.${game}`)} · {services.find(option => option.id === service)?.label}</p>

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
                <div className="flex items-center justify-between rounded-xl border border-border bg-background/40 p-3 text-sm">
                  {usePremierNumeric ? (
                    <>
                      <span className="font-bold text-foreground">{csFromRating.toLocaleString()} Premier</span>
                      <ArrowRight className="mx-2 h-4 w-4 text-muted-foreground" />
                      <span className="font-bold text-accent">{csToRating.toLocaleString()} Premier</span>
                    </>
                  ) : [from, to].map((idx, i) => (
                    <div key={idx + "-" + i} className="flex items-center gap-2">
                      {i === 1 && null}
                      {game === "cs2" ? (
                        <span
                          className="font-bold text-foreground"
                          style={{ opacity: rankBrightness(idx, ranks.length) }}
                        >
                          {ranks[idx].name}{ranks[idx].tier && ` ${ranks[idx].tier}`}
                        </span>
                      ) : (
                        <>
                          {ranks[idx].image ? (
                            <img src={ranks[idx].image} alt="" width={24} height={24} loading="lazy" className="h-6 w-6 object-contain" aria-hidden />
                          ) : (
                            <span className="h-3 w-3 rounded-full" style={{ background: ranks[idx].color }} />
                          )}
                          <span className="font-semibold">{ranks[idx].name}{ranks[idx].tier && ` ${ranks[idx].tier}`}</span>
                        </>
                      )}
                      {i === 0 && <ArrowRight className="ml-2 h-4 w-4 text-muted-foreground" />}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {["rank","map","wingman"].includes(service) && !usePremierNumeric && <div role="region" tabIndex={0} className="mt-4 flex w-full min-w-0 gap-2 overflow-x-auto pb-2" aria-label={t("experience.rankJourney")}>{ranks.slice(from,to+1).map(rank=><div key={rank.id} className="flex min-w-12 shrink-0 flex-col items-center rounded-lg border border-border bg-background/30 p-2">{rank.image&&<img src={rank.image} alt="" className="h-7 w-7 object-contain" loading="lazy"/>}<span className="mt-1 whitespace-nowrap text-[9px] text-muted-foreground">{rank.name} {rank.tier}</span></div>)}</div>}
            <ul className="mt-4 space-y-2 text-sm">
              {result.breakdown.map((b) => (
                <li key={b.label} className="flex justify-between gap-3 text-muted-foreground">
                  <span>{b.label}</span>
                  <span className="font-mono text-foreground">{formatEUR(b.amount)}</span>
                </li>
              ))}
            </ul>

            <SaveQuote query={selectionParams().toString()} title={(game==="cs2"?"CS2":"Valorant")+" · "+(game==="cs2"&&service==="rank"?"Premier":t("experience.service"+service))} price={result.total}/>
            </div>
            <div className="summary-footer">

            <div className="flex items-end justify-between">
              <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{t("calculator.total")}</div>
              <div className="text-4xl font-extrabold text-success">{formatEUR(result.total)}</div>
            </div>

            {(() => {
              const belowPremierMin = usePremierNumeric && csFromRating < PREMIER_MIN_RATING;
              const belowMin = result.total < MIN_BOOST_PRICE;
              const blocked = belowPremierMin || belowMin;
              return (
                <>
                  <Button variant="hero" size="lg" className="summary-checkout mt-5 w-full gap-2" onClick={goToCheckout} disabled={blocked}>
                    <ShoppingCart className="h-4 w-4" /> {t("calculator.continueToCheckout")}
                  </Button>
                  {belowPremierMin && (
                    <p className="mt-3 text-center text-[11px] font-semibold text-coral">
                      {t("calculator.premierMinRequirement").replace("{value}", String(PREMIER_MIN_RATING))}
                    </p>
                  )}
                  {!belowPremierMin && belowMin && (
                    <p className="mt-3 text-center text-[11px] font-semibold text-coral">
                      {t("calculator.minimumPurchase").replace("{value}", formatEUR(MIN_BOOST_PRICE))}
                    </p>
                  )}
                  {!blocked && (
                    <p className="mt-3 text-center text-[11px] text-muted-foreground">
                      {t("calculator.securePaymentFooter")}
                    </p>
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
            <a className="inline-block rounded-md bg-primary px-4 py-2 font-semibold text-primary-foreground" href="https://discord.gg/N4J4NG8EW" target="_blank" rel="noopener">Join Discord ↗</a>
          </section>
          <section className="space-y-2 border-t border-border pt-4">
            <p className="text-sm text-muted-foreground">Prefer email? Send your question through the website.</p>
            <a className="font-semibold text-accent hover:underline" href={"/contact?" + new URLSearchParams({game: game === "cs2" ? "Counter-Strike 2" : "Valorant",topic:coachingTopic})}>Create ClutchVela ticket →</a>
          </section>
        </DialogContent>
      </Dialog>
      <div className="mb-10 text-center">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-primary/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary-glow">
          <Zap className="h-3.5 w-3.5" /> {t("calculator.badge")}
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
          {t("calculator.titlePrefix")} <span className="text-accent">{t("calculator.titleAccent")}</span>
        </h1>
        <p className="mt-3 text-muted-foreground">{t("calculator.subtitle")}</p>
        <div className="product-intro-meta"><BoostersOnline /><Link className="product-trust" to="/protection"><ShieldCheck size={14} aria-hidden="true"/>TradeShield</Link></div>
      </div>

      <nav className="boost-step-nav" aria-label={t("productFlow.steps")}><ol>{steps.map((key,index)=><li key={key}><a href={"#boost-step-"+key} aria-current={activeStep===index+1?"step":undefined} onClick={event=>{setActiveStep(index+1);if(key==="review"&&mobileSummary){event.preventDefault();setSummaryOpen(true)}}}><span aria-hidden="true">{index+1}</span><b>{t("productFlow."+key)}</b></a></li>)}</ol><div className="boost-step-progress" aria-hidden="true"><span style={{width:((activeStep-1)/4*100)+"%"}}/></div></nav>
      <div className="boost-panel product-layout">
        {/* LEFT: configuration */}
        <div className="boost-config" data-reveal-container>
          <section id="boost-step-game" className="boost-step" aria-labelledby="boost-step-title-1" tabIndex={-1} onFocusCapture={()=>setActiveStep(1)} onPointerDownCapture={()=>setActiveStep(1)}>
          <BoostStepHeading number={1} title={t("productFlow.game")}/>
          {/* Game switch */}
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-background/40 p-1.5">
            {games.map((g) => {
              const Icon = g.icon;
              const active = g.id === game;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => handleGameChange(g.id)}
                  className={cn(
                    "flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-all",
                    active
                      ? "bg-gradient-to-r from-primary to-primary-glow text-primary-foreground shadow-[0_4px_20px_-4px_hsl(var(--primary)/0.6)]"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="h-4 w-4" /> {t(`calculator.game.${g.id}`)}
                </button>
              );
            })}
          </div>

          </section>
          {/* Service tabs */}
          <section id="boost-step-service" className="boost-step" aria-labelledby="boost-step-title-2" tabIndex={-1} onFocusCapture={()=>setActiveStep(2)} onPointerDownCapture={()=>setActiveStep(2)}>
            <BoostStepHeading number={2} title={t("productFlow.service")}/>

            <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-background/40 p-1.5 sm:grid-cols-3 lg:grid-cols-4">
              {services.map((s) => {
                const Icon = s.icon;
                const active = service === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleServiceChange(s.id)}
                    className={cn(
                      "relative flex h-12 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-all sm:text-[13px]",
                      active
                        ? "bg-accent text-accent-foreground shadow-[0_4px_20px_-4px_hsl(var(--accent)/0.6)]"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                    title={s.comingSoon ? t("calculator.comingSoonTooltip") : undefined}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{s.label}</span>
                    {s.comingSoon && (
                      <span className="absolute -top-1.5 -right-1.5 rounded-full bg-coral px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-background shadow">
                        {t("calculator.soonBadge")}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          <section id="boost-step-goal" className="boost-step" aria-labelledby="boost-step-title-3" tabIndex={-1} onFocusCapture={()=>setActiveStep(3)} onPointerDownCapture={()=>setActiveStep(3)}>
          <BoostStepHeading number={3} title={t("productFlow.goal")}/>
          {/* Map picker (CS2 map service) */}
          {service === "map" && (
            <div>
              <Label className="mb-2 block text-xs font-bold uppercase tracking-wider text-muted-foreground">{t("calculator.mapLabel")}</Label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {CS2_MAPS.map((m) => {
                  const active = m.id === mapId;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMapId(m.id)}
                      className={cn(
                        "rounded-lg border px-3 py-2 text-sm font-semibold transition-all",
                        active
                          ? "border-accent bg-accent/15 text-accent"
                          : "border-border bg-background/40 text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {m.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Rank pickers OR wins picker */}
          {service === "placement" ? (
            <div className="rounded-2xl border border-accent/30 bg-gradient-to-br from-accent/10 to-background p-6 text-center">
              <div className="mx-auto mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/15 text-accent">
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
                  <CS2RankPicker ranks={ranks} value={from} onChange={handleFromChange} label={t("calculator.currentRank")} />
                  <CS2RankPicker ranks={ranks} value={to} onChange={setTo} disabledBefore={from} label={t("calculator.desiredRank")} />
                </>
              ) : (
                <>
                  <RankPicker ranks={ranks} value={from} onChange={handleFromChange} label={t("calculator.currentRank")} />
                  <RankPicker ranks={ranks} value={to} onChange={setTo} disabledBefore={from} label={t("calculator.desiredRank")} />
                </>
              )}
            </div>
          ) : (
            <div>
              {/* Current rank / RR inputs — drives dynamic per-win pricing */}
              {game === "valorant" ? (
                <div className="mb-4 grid gap-3 rounded-xl border border-border bg-background/40 p-3 sm:grid-cols-[1fr_120px]">
                  <div>
                    <Label className="mb-2 block text-xs font-bold uppercase tracking-wider text-muted-foreground">{t("calculator.yourCurrentRank")}</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <button
                          type="button"
                          className="flex w-full items-center justify-between rounded-lg border border-border bg-background px-3 py-2 text-left text-sm font-semibold text-foreground transition-colors hover:border-accent/60"
                        >
                          <span className="flex items-center gap-2">
                            {VALORANT_RANKS[winValRank].image && (
                              <img src={VALORANT_RANKS[winValRank].image} alt="" className="h-5 w-5 object-contain" aria-hidden />
                            )}
                            {VALORANT_RANKS[winValRank].name}{VALORANT_RANKS[winValRank].tier && ` ${VALORANT_RANKS[winValRank].tier}`}
                          </span>
                          <ChevronDown className="h-4 w-4 text-muted-foreground" />
                        </button>
                      </PopoverTrigger>
                      <PopoverContent align="start" className="max-h-64 w-[var(--radix-popover-trigger-width)] overflow-y-auto p-1">
                        {VALORANT_RANKS.map((r, i) => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => handleWinRankChange(i)}
                            className={cn(
                              "flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm font-semibold transition-colors",
                              i === winValRank ? "bg-accent/15 text-accent" : "text-foreground hover:bg-secondary",
                            )}
                          >
                            {r.image && <img src={r.image} alt="" className="h-5 w-5 object-contain" aria-hidden />}
                            {r.name}{r.tier && ` ${r.tier}`}
                          </button>
                        ))}
                      </PopoverContent>
                    </Popover>
                  </div>
                  <div>
                    <Label className="mb-2 block text-xs font-bold uppercase tracking-wider text-muted-foreground">{t("calculator.currentRR")}</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <button
                          type="button"
                          className="flex w-full items-center justify-between rounded-lg border border-border bg-background px-3 py-2 text-left text-sm font-semibold text-foreground transition-colors hover:border-accent/60"
                        >
                          {winValRR} {t("calculator.rrUnit")}
                          <ChevronDown className="h-4 w-4 text-muted-foreground" />
                        </button>
                      </PopoverTrigger>
                      <PopoverContent align="start" className="max-h-64 w-[var(--radix-popover-trigger-width)] overflow-y-auto p-1">
                        {rrOptions.map((v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() => setWinValRR(v)}
                            className={cn(
                              "w-full rounded-md px-3 py-2 text-left text-sm font-semibold transition-colors",
                              v === winValRR ? "bg-accent/15 text-accent" : "text-foreground hover:bg-secondary",
                            )}
                          >
                            {v} {t("calculator.rrUnit")}
                          </button>
                        ))}
                      </PopoverContent>
                    </Popover>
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
          <section id="boost-step-options" className="boost-step" aria-labelledby="boost-step-title-4" tabIndex={-1} onFocusCapture={()=>setActiveStep(4)} onPointerDownCapture={()=>setActiveStep(4)}>
          <BoostStepHeading number={4} title={t("productFlow.options")}/>
          {/* Region & Mode */}
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <Label className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                <Globe className="h-3.5 w-3.5" /> {t("calculator.region")}
              </Label>
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-background/40 p-1.5">
                {(["EU", "NA"] as Region[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRegion(r)}
                    className={cn(
                      "rounded-lg px-3 py-2 text-sm font-semibold transition-all",
                      region === r ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {r} {r === "NA" && <span className="ml-1 text-[10px] opacity-80">{t("calculator.naMultiplier")}</span>}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <Label className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                <Users className="h-3.5 w-3.5" /> {t("calculator.boostMode")}
              </Label>
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-background/40 p-1.5">
                {(["solo", "duo"] as BoostMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={cn(
                      "rounded-lg px-3 py-2 text-sm font-semibold capitalize transition-all",
                      mode === m ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {t(`calculator.${m}`)} {m === "duo" && <span className="ml-1 text-[10px] opacity-80">{t("calculator.duoMultiplier")}</span>}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <details className="rounded-xl border border-border bg-background/30 p-4 text-sm"><summary className="cursor-pointer font-semibold">{t("experience.compareModes")}</summary><div className="mt-3 grid gap-4 sm:grid-cols-2"><p className="text-muted-foreground"><strong className="text-foreground">Solo</strong><br/>{t("experience.soloInfo")}</p><p className="text-muted-foreground"><strong className="text-foreground">Duo</strong><br/>{t("experience.duoInfo")}</p></div></details>
          {/* Add-ons */}
          <div>
            <Label className="mb-2 block text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {t("calculator.addOnsLabel")}
            </Label>
            <div className="grid gap-2 sm:grid-cols-3">
              {availableAddOns.map((a) => {
                const active = addOns.includes(a.id);
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => toggleAddOn(a.id)}
                    className={cn(
                      "rounded-xl border p-3 text-left transition-all",
                      active
                        ? "border-coral bg-coral/10 shadow-[0_0_20px_hsl(var(--coral)/0.25)]"
                        : "border-border bg-background/40 hover:border-coral/40",
                    )}
                  >
                    <div className={cn("text-sm font-semibold", active ? "text-coral" : "text-foreground")}>{t(a.labelKey)}</div>
                    <div className="mt-0.5 text-xs text-muted-foreground">{t(a.descriptionKey)}</div>
                    <span className="mt-2 block text-xs font-semibold text-accent">{active?"−":"+"}{formatEUR(Math.abs(calcBoostPrice({...priceInput,addOns:active?addOns.filter(id=>id!==a.id):[...addOns,a.id]}).total-result.total))}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Priority */}
          <div className="flex items-center justify-between rounded-xl border border-border bg-background/40 p-4">
            <div>
              <div className="font-semibold">{t("calculator.priorityOrder")}</div>
              <div className="text-xs text-muted-foreground">{t("calculator.prioritySkipQueue")}</div>
            </div>
            <Switch aria-label={t("calculator.priorityOrder")} checked={priority} onCheckedChange={setPriority} />
          </div>
          </section>
        </div>

        {/* RIGHT: summary */}
        {!mobileSummary && <aside ref={desktopSummary} tabIndex={-1} id="boost-step-review" className="product-summary" onFocusCapture={()=>setActiveStep(5)} onPointerDownCapture={()=>setActiveStep(5)}>{summaryContent}</aside>}
      </div>
      <SavedQuotes />
      {mobileSummary&&createPortal(<aside className="product-mobile-summary" data-boost-game={game} aria-label={t("calculator.orderSummary")} onKeyDown={event=>{if(event.key==="Escape"&&summaryOpen){event.stopPropagation();setSummaryOpen(false);summaryToggle.current?.focus()}}}>
        <div id={summaryId} tabIndex={-1} role="region" aria-label={t("calculator.orderSummary")} className="product-expanded-summary" hidden={!summaryOpen}>{summaryContent}</div>
        <div ref={mobileBar} className="product-mobile-bar">
          <div><button ref={summaryToggle} type="button" className="summary-details-toggle" aria-expanded={summaryOpen} aria-controls={summaryId} onClick={()=>{setActiveStep(5);setSummaryOpen(value=>!value)}}>{t(summaryOpen?"productFlow.hideDetails":"productFlow.showDetails")}<ChevronDown size={14} className={summaryOpen?"rotate-180":""}/></button><strong>{formatEUR(result.total)}</strong></div>
          <Button variant="hero" className="min-h-12 whitespace-normal px-4 text-sm" disabled={checkoutBlocked} aria-describedby={checkoutBlocked?summaryId+"-blocked":undefined} onClick={goToCheckout}>{t("calculator.continueToCheckout")}<ArrowRight size={16}/></Button>
          {checkoutBlocked&&<p id={summaryId+"-blocked"} role="status" className="product-mobile-blocked">{blockedReason}</p>}
        </div>
      </aside>,document.body)}

    </section>
  );
};

