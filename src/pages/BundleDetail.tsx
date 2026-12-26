import { useMemo,useState } from "react";
import { Link, useLocation, useNavigate, useParams,useSearchParams } from "react-router-dom";
import { PageShell } from "@/components/sections/PageShell";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ArrowRight, Check, Crown, ShieldCheck, Zap } from "lucide-react";
import { BUNDLES, getRanks,CS2_MAPS } from "@/data/pricing";
import {bundleSelection} from '@/lib/bundleSelection';
import { useLocale } from "@/i18n/LocaleContext";
import {PremierRating} from '@/components/sections/PremierRating';
import {MapSelect} from '@/components/calculator/MapSelect';

const BundleDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const {state}=useLocation();
  const [query]=useSearchParams();
  const [mapId,setMapId]=useState(CS2_MAPS.some(map=>map.id===query.get('map'))?query.get('map')!:CS2_MAPS[0].id);
  const { t, formatPrice, language } = useLocale();
  const bundle = useMemo(() => BUNDLES.find((b) => b.id === id), [id]);

  const PERKS = [
    { icon: ShieldCheck, label: t("journey.handoff") },
    { icon: Zap,         label: t("journey.timing") },
    { icon: Crown,       label: t("bundleDetail.perkTracking") },
    { icon: Check,       label: t(bundle && bundle.bundlePrice < bundle.originalPrice ? "bundleDetail.perkPricing" : "journey.fixed") },
  ];

  if (!bundle) {
    return (
      <PageShell eyebrow={t("bundleDetail.eyebrowValorant")} title={t("bundleDetail.notFoundTitle")} subtitle={t("bundleDetail.notFoundSubtitle")}>
        <Button asChild variant="hero"><Link to="/configure#bundles">{t("bundleDetail.backToBundles")}</Link></Button>
      </PageShell>
    );
  }

  const service=bundle.service||'rank',premier=bundle.game==='cs2'&&service==='rank';
  const fallback=new URLSearchParams({game:bundle.game,service,...(service==='map'?{map:mapId}:{})});
  const editor=typeof state?.editor==="string" && state.editor ? new URLSearchParams(state.editor) : fallback;
  const back='/configure?'+editor+'#bundles';
  const ranks = getRanks(bundle.game,service);
  const fromIndex = ranks.findIndex((r) => r.id === bundle.fromRankId);
  const toIndex = ranks.findIndex((r) => r.id === bundle.toRankId);
  const from = ranks[fromIndex];
  const to = ranks[toIndex];
  const savings = bundle.originalPrice - bundle.bundlePrice;
  const pct = Math.round((savings / bundle.originalPrice) * 100);
  const divisions = premier?bundle.toRating!-bundle.fromRating!:Math.max(0, toIndex - fromIndex);

  const title=premier?[bundle.fromRating,bundle.toRating].map(rating=>rating?.toLocaleString(language)).join(" → ")
    :bundle.game==="valorant" && from && to ? from.name+" "+from.tier+" → "+to.name+" "+to.tier : bundle.title;
  const timing=new URLSearchParams({source:"catalog",topic:[t("journey.askTiming"),t("calculator.game."+bundle.game),title,t("journey.fixed"),service==="map"&&mapId].filter(Boolean).join(" · ")});
  const custom=bundleSelection(bundle,mapId);
  custom.delete('bundle');
  const goToCheckout = () => {
    const params = bundleSelection(bundle,mapId);
    navigate(`/checkout?${params.toString()}`);
  };

  return (
    <div data-boost-game={bundle.game}><PageShell game={bundle.game}
      eyebrow={bundle.game === "valorant" ? t("bundleDetail.eyebrowValorant") : t("bundleDetail.eyebrowCs2")}
      title={title}
      subtitle={t("journey.only")}
    >
      <Link to={back} className="mb-3 inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> {t("bundleDetail.backToBundles")}
      </Link>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-4">
          <div className="rounded-2xl bg-cover bg-center p-4 sm:p-7"
            style={{backgroundImage:`linear-gradient(hsl(var(--background)/.68), hsl(var(--background)/.94)),url(${bundle.game==='cs2'?'/maps/cs2/mirage.jpg':'/maps/valorant/ascent-b.jpg'})`}}>
            <div className="text-xs font-bold uppercase tracking-wider text-accent">{t("bundleDetail.climbRoute")}</div>
            <div className="mt-4 flex flex-wrap items-center gap-2 sm:gap-4">
              <div className="flex flex-1 flex-col items-center gap-2 text-center sm:flex-row sm:text-left">
                {from?.image && <img src={from.image} alt="" className="h-12 w-12 object-contain" width={48} height={48} />}
                {premier&&<PremierRating language={language} rating={bundle.fromRating!}/>}
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{t("bundleDetail.from")}</div>
                  <div className="text-base font-bold">{from?.name} {from?.tier}</div>
                </div>
              </div>
              <ArrowRight className="h-5 w-5 text-muted-foreground" />
              <div className="flex flex-1 flex-col items-center gap-2 text-center sm:flex-row sm:text-left">
                {to?.image && <img src={to.image} alt="" className="h-12 w-12 object-contain" width={48} height={48} />}
                {premier&&<PremierRating language={language} rating={bundle.toRating!}/>}
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-accent">{t("bundleDetail.to")}</div>
                  <div className="text-base font-bold">{to?.name} {to?.tier}</div>
                </div>
              </div>
              <div className="flex w-full items-center justify-between gap-3 border-t border-border pt-3 sm:mt-3">
                <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{t(premier?'bundleOffers.ratingGain':"bundleDetail.divisions")}</div>
                <div className="text-base font-bold">{divisions}</div>
              </div>
            </div>
          </div>

          {service==='map'&&<div className="rounded-2xl border border-accent/30 bg-card/60 p-6"><p className="mb-4 text-sm text-muted-foreground">{t('bundleOffers.mapHint')} {t('bundleOffers.oneMap')}</p><MapSelect id="bundle-detail-map" value={mapId} onChange={setMapId} label={t('bundleOffers.map')}/></div>}
        </div>
        <aside className="lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-accent/30 bg-card p-5 sm:p-6">
            <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{t("bundleDetail.bundlePrice")}</div>
            <div className="mt-2 flex flex-wrap items-end gap-3">
              <div className="text-5xl font-extrabold text-success">{formatPrice(bundle.bundlePrice)}</div>
              {savings > 0 && <div className="pb-1 text-base text-muted-foreground line-through">{formatPrice(bundle.originalPrice)}</div>}
            </div>
            {savings > 0 ? <div className="mt-2 inline-block rounded-md bg-success/15 px-2 py-1 text-xs font-bold text-success">
              {t("bundleDetail.youSave", { amount: formatPrice(savings), pct })}
            </div> : <Link className="context-link inline-flex min-h-11 items-center" to={'/configure?'+custom+'#calculator'}>
              {t("journey.regular")} {formatPrice(bundle.originalPrice)}
            </Link>}

            <div className="my-5 h-px bg-border" />

            <p className="text-sm leading-relaxed text-muted-foreground">{t("purchase.customTerms")}</p>

            <Button variant="hero" size="lg" className="mt-5 w-full gap-2" disabled={import.meta.env.MODE === "public-preview"} onClick={goToCheckout}>
              {import.meta.env.MODE === "public-preview" ? t("experience.closed") : <>{t("bundleDetail.getThisBundle")} <ArrowRight className="h-4 w-4" /></>}
            </Button>
            <p className="mt-3 text-center text-sm text-muted-foreground">
              {savings > 0 && <><Link className="context-link inline-flex min-h-11 items-center" to={'/configure?'+custom+'#calculator'}>{t('journey.customize')}</Link><br/></>}
              {import.meta.env.MODE!=="public-preview"&&<><Link className="context-link inline-flex min-h-11 items-center" to={"/contact?"+timing}>{t("journey.askTiming")}</Link><br/></>}
              <Link className="context-link inline-flex min-h-11 items-center" to="/disclaimer">{t('journey.risk')}</Link>
            </p>
          </div>
        </aside>
        <div className="space-y-6 lg:col-start-1">
          <div className="rounded-2xl border border-border bg-card/60 p-4 sm:p-7">
            <h2 className="text-xl font-extrabold">{t("bundleDetail.whatsIncluded")}</h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {PERKS.map(({ icon: Icon, label }) => (
                <li key={label} className="flex items-start gap-3 py-2">
                  <span className="mt-0.5 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-accent/15 text-accent">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="text-sm">{label}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-border bg-card/60 p-4 sm:p-7">
            <h2 className="text-xl font-extrabold">{t("bundleDetail.howItWorks")}</h2>
            <ol className="mt-4 space-y-3 text-sm text-muted-foreground">
              <li><span className="mr-2 font-bold text-accent">1.</span> {t("bundleDetail.step1")}</li>
              <li><span className="mr-2 font-bold text-accent">2.</span> {t("journey.assignment")}</li>
              <li><span className="mr-2 font-bold text-accent">3.</span> {t("journey.track")}</li>
            </ol>
          </div>
        </div>
      </div>
    </PageShell></div>
  );
};

export default BundleDetail;
