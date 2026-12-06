import { useMemo,useState } from "react";
import { Link, useNavigate, useParams,useSearchParams } from "react-router-dom";
import { PageShell } from "@/components/sections/PageShell";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ArrowRight, Check, Crown, ShieldCheck, Zap } from "lucide-react";
import { BUNDLES, getRanks,CS2_MAPS } from "@/data/pricing";
import {bundleSelection} from '@/lib/bundleSelection';
import { useLocale } from "@/i18n/LocaleContext";

const BundleDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [query]=useSearchParams();
  const [mapId,setMapId]=useState(CS2_MAPS.some(map=>map.id===query.get('map'))?query.get('map')!:CS2_MAPS[0].id);
  const { t, formatPrice } = useLocale();
  const bundle = useMemo(() => BUNDLES.find((b) => b.id === id), [id]);

  const PERKS = [
    { icon: ShieldCheck, label: t("bundleDetail.perkSafe") },
    { icon: Zap,         label: t("bundleDetail.perkFast") },
    { icon: Crown,       label: t("bundleDetail.perkTracking") },
    { icon: Check,       label: t("bundleDetail.perkPricing") },
  ];

  if (!bundle) {
    return (
      <PageShell eyebrow={t("bundleDetail.eyebrowValorant")} title={t("bundleDetail.notFoundTitle")} subtitle={t("bundleDetail.notFoundSubtitle")}>
        <Button asChild variant="hero"><Link to="/#bundles">{t("bundleDetail.backToBundles")}</Link></Button>
      </PageShell>
    );
  }

  const service=bundle.service||'rank',premier=bundle.game==='cs2'&&service==='rank';
  const back='/configure?'+new URLSearchParams({game:bundle.game,service,...(service==='map'?{map:mapId}:{})})+'#bundles';
  const ranks = getRanks(bundle.game,service);
  const fromIndex = ranks.findIndex((r) => r.id === bundle.fromRankId);
  const toIndex = ranks.findIndex((r) => r.id === bundle.toRankId);
  const from = ranks[fromIndex];
  const to = ranks[toIndex];
  const savings = bundle.originalPrice - bundle.bundlePrice;
  const pct = Math.round((savings / bundle.originalPrice) * 100);
  const divisions = premier?bundle.toRating!-bundle.fromRating!:Math.max(0, toIndex - fromIndex);

  const goToCheckout = () => {
    const params = bundleSelection(bundle,mapId);
    navigate(`/checkout?${params.toString()}`);
  };

  return (
    <div data-boost-game={bundle.game}><PageShell
      eyebrow={bundle.game === "valorant" ? t("bundleDetail.eyebrowValorant") : t("bundleDetail.eyebrowCs2")}
      title={bundle.title}
      subtitle={t("bundleDetail.subtitle")}
    >
      <Link to={back} className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> {t("bundleDetail.backToBundles")}
      </Link>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        {/* LEFT */}
        <div className="space-y-6">
          <div className="rounded-3xl border border-border bg-card/60 p-6 sm:p-8">
            <div className="text-xs font-bold uppercase tracking-wider text-accent">{t("bundleDetail.climbRoute")}</div>
            <div className="mt-4 flex flex-wrap items-center gap-4 sm:gap-6">
              <div className="flex items-center gap-3 rounded-2xl border border-border bg-background/40 px-4 py-3">
                {from?.image && <img src={from.image} alt="" className="h-12 w-12 object-contain" width={48} height={48} />}
                {premier&&<b className="rounded-lg border border-accent/30 bg-accent/10 p-3 font-mono text-lg">{bundle.fromRating?.toLocaleString()}</b>}
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{t("bundleDetail.from")}</div>
                  <div className="text-base font-bold">{from?.name} {from?.tier}</div>
                </div>
              </div>
              <ArrowRight className="h-5 w-5 text-muted-foreground" />
              <div className="flex items-center gap-3 rounded-2xl border border-accent/40 bg-accent/10 px-4 py-3">
                {to?.image && <img src={to.image} alt="" className="h-12 w-12 object-contain" width={48} height={48} />}
                {premier&&<b className="rounded-lg border border-accent/30 bg-accent/10 p-3 font-mono text-lg">{bundle.toRating?.toLocaleString()}</b>}
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-accent">{t("bundleDetail.to")}</div>
                  <div className="text-base font-bold">{to?.name} {to?.tier}</div>
                </div>
              </div>
              <div className="ml-auto rounded-xl border border-border bg-background/40 px-4 py-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{t(premier?'bundleOffers.ratingGain':"bundleDetail.divisions")}</div>
                <div className="text-base font-bold">{divisions}</div>
              </div>
            </div>
          </div>

          {service==='map'&&<div className="rounded-2xl border border-accent/30 bg-card/60 p-6"><label htmlFor="bundle-detail-map" className="mb-2 block font-semibold">{t('bundleOffers.map')}</label><p className="mb-4 text-sm text-muted-foreground">{t('bundleOffers.mapHint')} {t('bundleOffers.oneMap')}</p><select id="bundle-detail-map" value={mapId} onChange={event=>setMapId(event.target.value)} className="w-full rounded-xl border border-border bg-background px-4 py-3">{CS2_MAPS.map(map=><option key={map.id} value={map.id}>{map.name}</option>)}</select></div>}

          <div className="rounded-3xl border border-border bg-card/60 p-6 sm:p-8">
            <h2 className="text-xl font-extrabold">{t("bundleDetail.whatsIncluded")}</h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {PERKS.map(({ icon: Icon, label }) => (
                <li key={label} className="flex items-start gap-3 rounded-xl border border-border bg-background/40 p-3">
                  <span className="mt-0.5 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-accent/15 text-accent">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="text-sm">{label}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-3xl border border-border bg-card/60 p-6 sm:p-8">
            <h2 className="text-xl font-extrabold">{t("bundleDetail.howItWorks")}</h2>
            <ol className="mt-4 space-y-3 text-sm text-muted-foreground">
              <li><span className="mr-2 font-bold text-accent">1.</span> {t("bundleDetail.step1")}</li>
              <li><span className="mr-2 font-bold text-accent">2.</span> {t("bundleDetail.step2")}</li>
              <li><span className="mr-2 font-bold text-accent">3.</span> {t("bundleDetail.step3", { rank: to?.name ?? "" })}</li>
            </ol>
          </div>
        </div>

        {/* RIGHT — sticky purchase card */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="overflow-hidden rounded-2xl border border-accent/30 bg-gradient-to-b from-card to-background p-6 shadow-[var(--shadow-card)]">
            {bundle.badge && (
              <div className="mb-3 inline-block rounded-full bg-accent/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-accent">
                {bundle.badge}
              </div>
            )}
            <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{t("bundleDetail.bundlePrice")}</div>
            <div className="mt-2 flex items-end gap-3">
              <div className="text-5xl font-extrabold text-success">{formatPrice(bundle.bundlePrice)}</div>
              <div className="pb-1 text-base text-muted-foreground line-through">{formatPrice(bundle.originalPrice)}</div>
            </div>
            <div className="mt-2 inline-block rounded-md bg-success/15 px-2 py-1 text-xs font-bold text-success">
              {t("bundleDetail.youSave", { amount: formatPrice(savings), pct })}
            </div>

            <div className="my-5 h-px bg-border" />

            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>✓ {t(premier?'bundleOffers.ratingIncluded':"bundleDetail.includedDivisions", { count: divisions })}</li>
              <li>✓ {t("bundleDetail.includedSolo")}</li>
              <li>✓ {t("bundleDetail.includedPro")}</li>
            </ul>

            <Button variant="hero" size="lg" className="mt-5 w-full gap-2" onClick={goToCheckout}>
              {t("bundleDetail.getThisBundle")} <ArrowRight className="h-4 w-4" />
            </Button>
            <p className="mt-3 text-center text-[11px] text-muted-foreground">
              {t("bundleDetail.secureNote")}
            </p>
          </div>
        </aside>
      </div>
    </PageShell></div>
  );
};

export default BundleDetail;
