import { Fragment, useId, type CSSProperties } from "react";
import { BUNDLES, getRanks, CS2_MAPS, type GameId, type ServiceType, formatEUR } from "@/data/pricing";

import { Check, Sparkles, ArrowRight } from '@/components/icons/ClutchIcon';
import { Link,useNavigate } from "react-router-dom";
import { useLocale } from "@/i18n/LocaleContext";
import "./bundles.css";
import {MapSelect} from "../calculator/MapSelect";
import {SegmentedControl} from "../calculator/SegmentedControl";
import {PremierRating,premierRatingColor} from './PremierRating';

export const Bundles = ({game='valorant',service='rank',mapId=CS2_MAPS[0].id}:{game?:GameId;service?:ServiceType;mapId?:string}) => {
  const { t } = useLocale();
  const grainId=useId();
  const navigate=useNavigate(),mode=game==='cs2'&&service==='map'?'map':'rank',ranks=getRanks(game,mode),offers=BUNDLES.filter(bundle=>bundle.game===game&&(bundle.service||'rank')===mode);
  const selectedMap=CS2_MAPS.find(map=>map.id===mapId)?.id??CS2_MAPS[0].id;
  const switchMode=(next:string,map=selectedMap)=>navigate('/configure?'+new URLSearchParams({game:'cs2',service:next,map})+'#bundles');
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
      <div className="mb-7 flex flex-wrap items-center justify-center gap-3"><span className="text-sm font-bold">{game==='cs2'?'Counter-Strike 2':'Valorant'}</span>{game==='cs2'&&<><SegmentedControl label={t('bundleOffers.mode')} value={mode} onChange={next=>switchMode(next)} options={[{value:'rank',label:t('calculator.service.premierBoost')},{value:'map',label:t('calculator.service.mapRank')}]}/>{mode==='map'&&<MapSelect id="bundle-map" compact value={selectedMap} onChange={value=>switchMode('map',value)} label={t('bundleOffers.map')}/>}</>}<p className="basis-full text-center text-xs text-muted-foreground">{t(mode==='map'?'bundleOffers.oneMap':'bundleOffers.terms')}</p></div>

      <div className="grid gap-5 md:grid-cols-3">
        {offers.map((bundle) => {
          const from = ranks.find(rank => rank.id === bundle.fromRankId);
          const to = ranks.find(rank => rank.id === bundle.toRankId);
          const savings = bundle.originalPrice - bundle.bundlePrice;
          const percentage = Math.round(savings / bundle.originalPrice * 100);
          const premier=game==='cs2'&&mode==='rank';
          const style = { "--rank-color": premier?premierRatingColor(bundle.toRating!):to?.color || "#939aa8" } as CSSProperties;
          return (
            <Link key={bundle.id} to={`/bundles/${bundle.id}`+(mode==='map'?'?map='+encodeURIComponent(selectedMap):'')} data-game={game} className="bundle-card group" style={style}>
              <div className="bundle-art" aria-hidden="true">
                <div className="bundle-art-grid" />
                <div className="bundle-streaks"><i/><i/><i/></div>
                <div className="bundle-particles">{Array.from({length:10},(_,i)=><i key={i} style={{'--mote-size':(1.5+(i*7%4)*.5)+'px','--mote-x':((i*37+11)%96)+'%','--mote-bottom':(10+(i*13)%65)+'%','--mote-drift':((i%2?1:-1)*(6+i*5%12))+'px','--mote-delay':(-i*.83)+'s','--mote-duration':(7+i*7%6)+'s'} as CSSProperties}/>)}</div>
                <svg className="bundle-grain" viewBox="0 0 480 280" preserveAspectRatio="none" focusable="false"><defs><filter id={grainId+'-'+bundle.id} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" x="0" y="0" width="480" height="280"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter></defs><rect width="480" height="280" filter={'url(#'+grainId+'-'+bundle.id+')'}/></svg>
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
                  <span className="bundle-path"><svg viewBox="0 0 80 24" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" focusable="false"><path className="bundle-energy-base" d="M2 12h68" vectorEffect="non-scaling-stroke"/>{/* Translate a clipped bright segment instead of animating stroke-dashoffset. */}<g className="bundle-energy-flow"><path d="M-24 12h18" vectorEffect="non-scaling-stroke"/></g><path d="m66 8 5 4-5 4" vectorEffect="non-scaling-stroke"/></svg></span>
                  <div className="bundle-target">
                    <div className="bundle-reward"><span className="bundle-spotlight"><i/><i/><i/></span><svg className="bundle-orbit" viewBox="0 0 160 160" fill="none" stroke="currentColor" strokeWidth=".75" focusable="false"><circle className="bundle-orbit-inner" cx="80" cy="80" r="64"/><g className="bundle-orbit-outer"><circle cx="80" cy="80" r="74"/><path d="M80 2v6m0 144v6M2 80h6m144 0h6M25 25l4 4m102 102 4 4M25 135l4-4M131 29l4-4"/></g></svg><span className="bundle-reward-icon">
                    {to?.image && <img src={to.image} alt="" width={104} height={104} loading="lazy" />}
                    {premier&&<PremierRating rating={bundle.toRating!}/>}
                    </span></div>
                    <span>{premier?'CS Rating':to?.name} {!premier&&to?.tier}</span>
                  </div>
                </div>
              </div>

              <div className="bundle-content">
                <h3 aria-label={bundle.title}>{bundle.title.split("→").map((part,index)=><Fragment key={index}>{index>0&&<> <ArrowRight size={18}/> </>}{part.trim()}</Fragment>)}</h3>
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
                <span className="bundle-cta">{t("bundles.cta")}<ArrowRight size={20}/></span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
};
