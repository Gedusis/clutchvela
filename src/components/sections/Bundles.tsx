import type { CSSProperties } from "react";
import { BUNDLES, getRanks, CS2_MAPS, type GameId, type ServiceType, formatEUR } from "@/data/pricing";
import { Sparkles, ArrowRight, Check } from "lucide-react";
import { Link,useNavigate } from "react-router-dom";
import { useLocale } from "@/i18n/LocaleContext";
import "./bundles.css";
import {PremierRating,premierRatingColor} from './PremierRating';

export const Bundles = ({game='valorant',service='rank',mapId=CS2_MAPS[0].id}:{game?:GameId;service?:ServiceType;mapId?:string}) => {
  const { t } = useLocale();
  const navigate=useNavigate(),mode=game==='cs2'&&service==='map'?'map':'rank',ranks=getRanks(game,mode),offers=BUNDLES.filter(bundle=>bundle.game===game&&(bundle.service||'rank')===mode);
  const switchMode=(next:string,map=mapId)=>navigate('/configure?'+new URLSearchParams({game:'cs2',service:next,map})+'#bundles');
  return (
    <section id="bundles" data-boost-game={game} className="container py-20">
      <div className="mb-10 text-center">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-accent/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-accent">
          <Sparkles className="h-3.5 w-3.5" /> {t("bundles.badge")}
        </div>
        <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
          {t("bundles.heading")} <span className="text-accent">{t("bundles.headingAccent")}</span>
        </h2>
        <p className="mt-3 text-muted-foreground">{t("bundles.subtitle")}</p>
      </div>
      <div className="mb-7 flex flex-wrap items-center justify-center gap-3"><span className="text-sm font-bold">{game==='cs2'?'Counter-Strike 2':'Valorant'}</span>{game==='cs2'&&<><div role="group" aria-label={t('bundleOffers.mode')} className="inline-flex rounded-xl border border-border bg-card p-1">{(['rank','map'] as const).map(key=><button key={key} type="button" aria-pressed={mode===key} onClick={()=>switchMode(key)} className={'rounded-lg px-4 py-2 text-sm font-semibold transition '+(mode===key?'bg-accent text-accent-foreground':'text-muted-foreground hover:text-foreground')}>{key==='rank'?'Premier':'Competitive'}</button>)}</div>{mode==='map'&&<div><label className="sr-only" htmlFor="bundle-map">{t('bundleOffers.map')}</label><select id="bundle-map" className="max-w-full rounded-xl border border-border bg-card px-4 py-3 text-sm" value={CS2_MAPS.some(map=>map.id===mapId)?mapId:CS2_MAPS[0].id} onChange={event=>switchMode('map',event.target.value)}>{CS2_MAPS.map(map=><option key={map.id} value={map.id}>{map.name}</option>)}</select></div>}</>}<p className="basis-full text-center text-xs text-muted-foreground">{t(mode==='map'?'bundleOffers.oneMap':'bundleOffers.terms')}</p></div>

      <div className="grid gap-5 md:grid-cols-3">
        {offers.map((bundle) => {
          const from = ranks.find(rank => rank.id === bundle.fromRankId);
          const to = ranks.find(rank => rank.id === bundle.toRankId);
          const savings = bundle.originalPrice - bundle.bundlePrice;
          const percentage = Math.round(savings / bundle.originalPrice * 100);
          const premier=game==='cs2'&&mode==='rank';
          const style = { "--rank-color": premier?premierRatingColor(bundle.toRating!):to?.color || "#939aa8" } as CSSProperties;
          return (
            <Link key={bundle.id} to={`/bundles/${bundle.id}`+(mode==='map'?'?map='+encodeURIComponent(mapId):'')} data-game={game} className="bundle-card group" style={style}>
              <div className="bundle-art" aria-hidden="true">
                <div className="bundle-art-grid" />
                <div className="bundle-card-meta">
                  <span>{game==='cs2'?'CS2 · '+(mode==='map'?'Competitive':'Premier'):'Valorant'}</span>
                  {bundle.badge && <span className="bundle-badge">{bundle.badge}</span>}
                </div>
                <div className="bundle-rank-journey">
                  <div className="bundle-from">
                    {from?.image && <img src={from.image} alt="" width={72} height={72} loading="lazy" />}
                    {premier&&<PremierRating rating={bundle.fromRating!}/>}
                    <span>{premier?'CS Rating':from?.name} {!premier&&from?.tier}</span>
                  </div>
                  <span className="bundle-path"><i /><ArrowRight size={19} /><i /></span>
                  <div className="bundle-target">
                    {to?.image && <img src={to.image} alt="" width={104} height={104} loading="lazy" />}
                    {premier&&<PremierRating rating={bundle.toRating!}/>}
                    <span>{premier?'CS Rating':to?.name} {!premier&&to?.tier}</span>
                  </div>
                </div>
              </div>

              <div className="bundle-content">
                <h3>{bundle.title}</h3>
                <div className="bundle-price-row">
                  <div className="bundle-prices">
                    <strong>{formatEUR(bundle.bundlePrice)}</strong>
                    <del>{formatEUR(bundle.originalPrice)}</del>
                  </div>
                  <span className="bundle-saving">{t("bundles.save")} {percentage}%</span>
                </div>
                <ul>
                  {[t("bundles.feature1"), t("bundles.feature2"), t("bundles.feature3")].map(feature => (
                    <li key={feature}><Check size={15} aria-hidden="true" /><span>{feature}</span></li>
                  ))}
                </ul>
                <span className="bundle-cta">{t("bundles.cta")}</span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
};
