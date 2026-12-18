import { Fragment, useEffect, useRef, useId, type CSSProperties } from "react";
import { BUNDLES, getRanks, CS2_MAPS, type GameId, type ServiceType, formatEUR } from "@/data/pricing";

import { Check, Sparkles, ArrowRight } from '@/components/icons/ClutchIcon';
import { Link,useNavigate } from "react-router-dom";
import { useLocale } from "@/i18n/LocaleContext";
import "./bundles.css";
import {MapSelect} from "../calculator/MapSelect";
import {SegmentedControl} from "../calculator/SegmentedControl";
import {PremierRating,premierRatingColor} from './PremierRating';


// The existing icon alpha (or the rating plate clip) supplies every glow silhouette.
const RankGlow = ({image,premier}:{image?:string;premier:boolean}) => <span className={'bundle-silhouette'+(premier?' bundle-silhouette-plate':'')} style={{'--rank-mask':image?'url('+JSON.stringify(image)+')':'none'} as CSSProperties}>
  {[0,1,2].map(index=><i key={index} className={'bundle-silhouette-layer bundle-silhouette-layer-'+index}><b/></i>)}
  <i className="bundle-silhouette-light"><b/></i><i className="bundle-silhouette-backing"><b/></i>
</span>;

function useRankLight(root:React.RefObject<HTMLElement>,game:GameId,mode:string){
  useEffect(()=>{
    const host=root.current;if(!host||typeof IntersectionObserver==='undefined')return;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)'),coarse=matchMedia('(hover: none), (pointer: coarse)');
    const cards=Array.from(host.querySelectorAll<HTMLElement>('.bundle-silhouette')).map(shape=>({shape,card:shape.closest<HTMLElement>('.bundle-card')!,art:shape.closest<HTMLElement>('.bundle-art')!,light:shape.querySelector<HTMLElement>('.bundle-silhouette-light')!,layers:Array.from(shape.querySelectorAll<HTMLElement>('.bundle-silhouette-layer')),visible:false,level:0,x:0,y:0,mx:50,my:50}));
    let pointerX=-1e5,pointerY=-1e5,frame=0,last=0;
    function tick(now:number){
      frame=0;const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;let active=false;
      if(document.hidden||reduced.matches)return;
      cards.forEach(card=>{
        if(!card.visible)return;
        const bounds=card.art.getBoundingClientRect(),touch=coarse.matches,near=touch||(pointerX>bounds.left-bounds.width*.25&&pointerX<bounds.right+bounds.width*.25&&pointerY>bounds.top-bounds.height*.25&&pointerY<bounds.bottom+bounds.height*.25);
        if(!near&&Math.max(card.level,Math.abs(card.x),Math.abs(card.y))<.001)return;
        active=true;const box=card.shape.getBoundingClientRect(),size=Math.max(box.width,box.height),px=touch?box.left+box.width*(.5+.65*Math.cos(now/4500)):pointerX,py=touch?box.top+box.height*(.5+.65*Math.sin(now/4500)):pointerY;
        const distance=Math.hypot(Math.max(box.left-px,0,px-box.right),Math.max(box.top-py,0,py-box.bottom)),q=near?Math.max(0,1-distance/(size*1.2)):0,target=q*q*(3-2*q),tau=target>card.level?.28:.45;
        card.level+=(target-card.level)*(1-Math.exp(-dt/tau));
        const ease=1-Math.pow(.94,dt*60),mx=near?Math.max(-80,Math.min(180,(px-box.left)/box.width*100)):50,my=near?Math.max(-80,Math.min(180,(py-box.top)/box.height*100)):50;
        card.mx+=(mx-card.mx)*ease;card.my+=(my-card.my)*ease;
        card.x+=((near?Math.max(-1,Math.min(1,(mx-50)/50)):0)-card.x)*ease;card.y+=((near?Math.max(-1,Math.min(1,(my-50)/50)):0)-card.y)*ease;
        card.card.style.setProperty('--mx',card.mx.toFixed(2)+'%');card.card.style.setProperty('--my',card.my.toFixed(2)+'%');
        card.light.style.opacity=card.level.toFixed(3);card.light.style.transform='translate('+card.x*4.5+'px,'+card.y*4.5+'px) scale(1.055)';
        card.layers.forEach((layer,i)=>{const shift=[3,2,1][i];layer.style.transform='translate('+card.x*shift+'px,'+card.y*shift+'px) scale('+(i===2?1.03:1)+')'});
      });
      if(active)frame=requestAnimationFrame(tick);
    }
    function wake(){if(!frame&&!document.hidden&&!reduced.matches){last=performance.now();frame=requestAnimationFrame(tick)}}
    const move=(event:PointerEvent)=>{pointerX=event.clientX;pointerY=event.clientY;wake()};
    const leave=()=>{pointerX=pointerY=-1e5;wake()};
    const reset=()=>{cancelAnimationFrame(frame);frame=0;cards.forEach(card=>{card.level=0;card.x=card.y=0;card.mx=card.my=50;card.card.style.removeProperty('--mx');card.card.style.removeProperty('--my');card.light.style.removeProperty('opacity');card.light.style.removeProperty('transform');card.layers.forEach(layer=>layer.style.removeProperty('transform'))});wake()};
    const observer=new IntersectionObserver(entries=>{entries.forEach(entry=>{const card=cards.find(item=>item.art===entry.target);if(card)card.visible=entry.isIntersecting});wake()});
    cards.forEach(card=>observer.observe(card.art));
    window.addEventListener('pointermove',move,{passive:true});document.documentElement.addEventListener('pointerleave',leave);window.addEventListener('scroll',wake,{passive:true});window.addEventListener('resize',wake);document.addEventListener('visibilitychange',reset);reduced.addEventListener('change',reset);coarse.addEventListener('change',reset);
    return()=>{cancelAnimationFrame(frame);observer.disconnect();window.removeEventListener('pointermove',move);document.documentElement.removeEventListener('pointerleave',leave);window.removeEventListener('scroll',wake);window.removeEventListener('resize',wake);document.removeEventListener('visibilitychange',reset);reduced.removeEventListener('change',reset);coarse.removeEventListener('change',reset)};
  },[root,game,mode]);
}

export const Bundles = ({game='valorant',service='rank',mapId=CS2_MAPS[0].id}:{game?:GameId;service?:ServiceType;mapId?:string}) => {
  const { t } = useLocale();
  const grainId=useId();
  const navigate=useNavigate(),mode=game==='cs2'&&service==='map'?'map':'rank',ranks=getRanks(game,mode),offers=BUNDLES.filter(bundle=>bundle.game===game&&(bundle.service||'rank')===mode);
  const artworkRoot=useRef<HTMLElement>(null);
  useRankLight(artworkRoot,game,mode);
  const selectedMap=CS2_MAPS.find(map=>map.id===mapId)?.id??CS2_MAPS[0].id;
  const switchMode=(next:string,map=selectedMap)=>navigate('/configure?'+new URLSearchParams({game:'cs2',service:next,map})+'#bundles');
  return (
    <section ref={artworkRoot} id="bundles" data-boost-game={game} className="container py-20">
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
                <div className="bundle-particles">{Array.from({length:10},(_,i)=><i key={i} style={{'--mote-size':(1.5+(i*7%4)*.5)+'px','--mote-x':((i*37+11)%96)+'%','--mote-bottom':(10+(i*13)%65)+'%','--mote-drift':((i%2?1:-1)*(6+i*5%12))+'px','--mote-delay':(-i*.83)+'s','--mote-duration':(7+i*7%6)+'s'} as CSSProperties}/>)}</div>
                <svg className="bundle-grain" viewBox="0 0 480 280" preserveAspectRatio="none" focusable="false"><defs><filter id={grainId+'-'+bundle.id} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" x="0" y="0" width="480" height="280"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter></defs><rect width="480" height="280" filter={'url(#'+grainId+'-'+bundle.id+')'}/></svg>
                <div className="bundle-card-meta">
                  <span>{game==='cs2'?'CS2 · '+(mode==='map'?'Competitive':'Premier'):'Valorant'}</span>
                  {bundle.badge && <span className="bundle-badge">{bundle.badge}</span>}
                </div>
                <div className="bundle-rank-journey">
                  <div className="bundle-from"><div className="bundle-source-shape">
                    {from?.image && <img src={from.image} alt="" width={72} height={72} loading="lazy" />}
                    {premier&&<PremierRating rating={bundle.fromRating!}/>}
                    </div><span>{premier?'CS Rating':from?.name} {!premier&&from?.tier}</span>
                  </div>
                  <span className="bundle-path"><svg viewBox="0 0 80 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" focusable="false"><defs><mask id={grainId+'-arrow-'+bundle.id} maskUnits="userSpaceOnUse" x="0" y="0" width="80" height="24"><path d="M5 12h69m-7-6 7 6-7 6" stroke="white" vectorEffect="non-scaling-stroke"/></mask></defs><path className="bundle-energy-base" d="M5 12h69m-7-6 7 6-7 6" vectorEffect="non-scaling-stroke"/><g mask={'url(#'+grainId+'-arrow-'+bundle.id+')'}><g className="bundle-energy-flow"><rect x="-24" width="24" height="24" fill="currentColor" stroke="none"/></g></g></svg></span>
                  <div className="bundle-target">
                    <div className="bundle-reward"><span className="bundle-reward-icon"><RankGlow image={to?.image} premier={premier}/>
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
