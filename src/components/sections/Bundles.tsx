import { Fragment, useEffect, useRef, useId, type CSSProperties } from "react";
import { BUNDLES, getRanks, CS2_MAPS, type GameId, type ServiceType, formatEUR } from "@/data/pricing";

import { Check, Sparkles, ArrowRight } from '@/components/icons/ClutchIcon';
import { Link,useNavigate } from "react-router-dom";
import { useLocale } from "@/i18n/LocaleContext";
import "./bundles.css";
import {MapSelect} from "../calculator/MapSelect";
import {SegmentedControl} from "../calculator/SegmentedControl";
import {PremierRating,premierRatingColor} from './PremierRating';


// One scheduler for every visible artwork; edge normals are derived from the polygon.
const TRIANGLE = [[200,80],[320,290],[80,290]];
const TRIANGLE_POINTS = TRIANGLE.map(point=>point.join(',')).join(' ');
const Triangle = ({id}:{id:string}) => <svg className="bundle-triangle" viewBox="0 0 400 400" focusable="false">
  <defs>{[55,20,5].map((blur,index)=><filter key={blur} id={id+'-'+index} filterUnits="userSpaceOnUse" x="-100" y="-100" width="600" height="600"><feGaussianBlur stdDeviation={blur}/></filter>)}</defs>
  {[0,1,2].map(index=><g key={index} className="bundle-triangle-layer"><polygon points={TRIANGLE_POINTS} filter={'url(#'+id+'-'+index+')'}/></g>)}
  {TRIANGLE.map((point,index)=>{const end=TRIANGLE[(index+1)%3];return <g className="bundle-triangle-edge" key={index}><line x1={point[0]} y1={point[1]} x2={end[0]} y2={end[1]} strokeWidth="14" filter={'url(#'+id+'-1)'}/><line x1={point[0]} y1={point[1]} x2={end[0]} y2={end[1]} strokeWidth="2" filter={'url(#'+id+'-2)'}/></g>})}
  <polygon className="bundle-triangle-solid" points={TRIANGLE_POINTS}/>
  <polygon className="bundle-triangle-travel" points={TRIANGLE_POINTS} pathLength="100" fill="none" strokeWidth="1.5" strokeLinejoin="round" filter={'url(#'+id+'-2)'}/>
</svg>;

function useTriangleLight(root:React.RefObject<HTMLElement>,game:GameId,mode:string){
  useEffect(()=>{
    const host=root.current;if(!host||typeof IntersectionObserver==="undefined")return;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)'),coarse=matchMedia('(hover: none), (pointer: coarse)');
    const cards=Array.from(host.querySelectorAll<SVGSVGElement>('.bundle-triangle')).map(svg=>({svg,art:svg.closest<HTMLElement>('.bundle-art')!,edges:Array.from(svg.querySelectorAll<SVGGElement>('.bundle-triangle-edge')),layers:Array.from(svg.querySelectorAll<SVGGElement>('.bundle-triangle-layer')),visible:false,levels:[0,0,0],x:0,y:0}));
    const normals=TRIANGLE.map((a,i)=>{const b=TRIANGLE[(i+1)%3],dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);return [dy/length,-dx/length]});
    let pointerX=-1e5,pointerY=-1e5,frame=0,last=0;
    const distance=(x:number,y:number,a:number[],b:number[])=>{const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)));return Math.hypot(a[0]+t*dx-x,a[1]+t*dy-y)};
    function tick(now:number){
      frame=0;const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;let active=false;
      if(document.hidden||reduced.matches||coarse.matches)return;
      cards.forEach(card=>{
        if(!card.visible)return;
        const bounds=card.art.getBoundingClientRect(),near=pointerX>bounds.left-bounds.width*.25&&pointerX<bounds.right+bounds.width*.25&&pointerY>bounds.top-bounds.height*.25&&pointerY<bounds.bottom+bounds.height*.25;
        if(!near&&Math.max(...card.levels,Math.abs(card.x),Math.abs(card.y))<.001)return;
        active=true;const box=card.svg.getBoundingClientRect(),x=(pointerX-box.left)*400/box.width,y=(pointerY-box.top)*400/box.height;
        const distances=TRIANGLE.map((a,i)=>distance(x,y,a,TRIANGLE[(i+1)%3])),minimum=Math.min(...distances),weights=distances.map(d=>Math.exp(-(d-minimum)/45)),sum=weights.reduce((a,b)=>a+b,0),q=near?Math.max(0,1-minimum/260):0,proximity=q*q*(3-2*q);
        card.edges.forEach((edge,i)=>{const target=proximity*(.12+.88*weights[i]/sum),tau=target>card.levels[i]?.28:.45;card.levels[i]+=(target-card.levels[i])*(1-Math.exp(-dt/tau));const level=card.levels[i];edge.style.opacity=level.toFixed(3);edge.style.transform='translate('+normals[i][0]*level*14+'px,'+normals[i][1]*level*14+'px)'});
        const ease=1-Math.pow(.94,dt*60),tx=near?Math.max(-1,Math.min(1,(x-200)/200)):0,ty=near?Math.max(-1,Math.min(1,(y-200)/200)):0;
        card.x+=(tx-card.x)*ease;card.y+=(ty-card.y)*ease;
        card.layers.forEach((layer,i)=>{const shift=[22,12,5][i];layer.style.transform='translate('+card.x*shift+'px,'+card.y*shift+'px)'});
      });
      if(active)frame=requestAnimationFrame(tick);
    }
    function wake(){if(!frame&&!document.hidden&&!reduced.matches&&!coarse.matches){last=performance.now();frame=requestAnimationFrame(tick)}}
    const move=(event:PointerEvent)=>{pointerX=event.clientX;pointerY=event.clientY;wake()};
    const leave=()=>{pointerX=pointerY=-1e5;wake()};
    const reset=()=>{cancelAnimationFrame(frame);frame=0;cards.forEach(card=>{card.levels=[0,0,0];card.x=card.y=0;card.edges.forEach(edge=>{edge.style.removeProperty('opacity');edge.style.removeProperty('transform')});card.layers.forEach(layer=>layer.style.removeProperty('transform'))});wake()};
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
  useTriangleLight(artworkRoot,game,mode);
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
                  <div className="bundle-from">
                    {from?.image && <img src={from.image} alt="" width={72} height={72} loading="lazy" />}
                    {premier&&<PremierRating rating={bundle.fromRating!}/>}
                    <span>{premier?'CS Rating':from?.name} {!premier&&from?.tier}</span>
                  </div>
                  <span className="bundle-path"><svg viewBox="0 0 80 24" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" focusable="false"><path className="bundle-energy-base" d="M2 12h68" vectorEffect="non-scaling-stroke"/>{/* Translate a clipped bright segment instead of animating stroke-dashoffset. */}<g className="bundle-energy-flow"><path d="M-24 12h18" vectorEffect="non-scaling-stroke"/></g><path d="m66 8 5 4-5 4" vectorEffect="non-scaling-stroke"/></svg></span>
                  <div className="bundle-target">
                    <div className="bundle-reward"><Triangle id={grainId+'-triangle-'+bundle.id}/><span className="bundle-reward-icon">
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
