import * as Slider from "@radix-ui/react-slider";
import {LEVEL_EXTRAS} from "@/data/pricing";
import {readSelection,selectionPrice} from "../../supabase/functions/_shared/selection";
import {useEffect,useRef,useState} from "react";
import {Link,useSearchParams} from "react-router-dom";
import {Header} from "@/components/sections/Header";
import {Footer} from "@/components/sections/Footer";
import {Button} from "@/components/ui/button";
import {AddOnArt} from "@/components/calculator/OptionArt";
import {ArrowRight,Check,ClutchIcon,Zap} from "@/components/icons/ClutchIcon";
import {SegmentedControl} from "@/components/calculator/SegmentedControl";
import {StepTimeline} from "@/components/StepTimeline";
import {Count} from "@/components/MarketCount";
import {useLocale} from "@/i18n/LocaleContext";
import {plannerLevels,levelGoal,levelLimit,type LevelGame} from "@/lib/levelGoal";
import "@/styles/leveling.css";

function Emblem({level,progress}:{level:number;progress:number}){
 return <div className="lv-emblem" aria-hidden="true">
  <svg viewBox="0 0 360 270" fill="none">
   <defs>
    <linearGradient id="lv-metal" x2="0" y2="1">
     <stop stopColor="white"/><stop offset=".48" stopColor="currentColor"/><stop offset="1" stopColor="currentColor" stopOpacity=".24"/>
    </linearGradient>
    <linearGradient id="lv-glass" x2=".3" y2="1">
     <stop stopColor="currentColor" stopOpacity=".38"/><stop offset="1" stopColor="currentColor" stopOpacity=".04"/>
    </linearGradient>
   </defs>
   <g transform="translate(180 135)">
    <circle r="124" stroke="currentColor" strokeOpacity=".44" strokeDasharray="1 6" strokeWidth="5" className="lv-ticks"/>
    <circle r="114" stroke="white" strokeOpacity=".15" strokeWidth="2"/>
    <circle r="114" pathLength="100" stroke="currentColor" strokeWidth="3" transform="rotate(-90)" strokeDasharray={progress+" 100"}/>
   </g>
   {[false,true].map(flip=><g key={String(flip)} transform={flip?"translate(360 0) scale(-1 1)":undefined}>
    <path d="M7 86h90l19 35H52zM42 129h70l8 26H76zM81 164h42l7 25h-19z" fill="url(#lv-metal)" />
    <path d="M7 86h90l5 8H17zM42 129h70l2 5H49z" fill="white" opacity=".55"/>
   </g>)}
   <path d="M180 31 268 81v99l-88 59-88-59V81z" fill="var(--cv-background)" stroke="url(#lv-metal)" strokeWidth="4"/>
   <path d="M180 41 259 87v87l-79 54-79-54V87z" fill="url(#lv-glass)" stroke="currentColor" strokeOpacity=".66"/>
   <path d="m148 83 32-19 32 19-32-8zM142 189l38 12 38-12-38 27z" fill="url(#lv-metal)"/>
   <path d="m180 19 10 12-10 12-10-12z" fill="currentColor" stroke="white"/>
  </svg>
  <strong key={level} data-digits={String(level).length}>{level||"–"}</strong>
 </div>;
}

function LevelInput({label,value,set,max}:{label:string;value:string;set:(v:string)=>void;max:number}){
 const {t}=useLocale();
 const n=Number(value);
 return <div className="lv-input">
  <span>{label}</span>
  <div>
   <button type="button" aria-label={t("leveling.less")+" · "+label} disabled={n<=1} onClick={()=>set(String(n-1))}>−</button>
   <input type="number" aria-label={label} inputMode="numeric" min={1} max={max} step={1} required value={value}
    onChange={e=>{if(/^\d{0,4}$/.test(e.target.value))set(e.target.value)}}/>
   <button type="button" aria-label={t("leveling.more")+" · "+label} disabled={n>=max} onClick={()=>set(String(n+1))}>+</button>
  </div>
 </div>;
}

type LevelExtraProps = {
 id:"specific-agent"|"priority"|"stream";
 label:string;
 price:string;
 checked:boolean;
 onChange:(checked:boolean)=>void;
};

function LevelExtra({id,label,price,checked,onChange}:LevelExtraProps){
 return <label className="lv-extra" data-selected={checked}>
  <input type="checkbox" checked={checked} onChange={event=>onChange(event.target.checked)}/>
  {id==="priority" ? <span className="addon-emblem" aria-hidden="true"><Zap size={34}/></span> : <AddOnArt id={id}/>}
  <span className="lv-extra-name">{label}</span>
  <b>{price}</b>
  <span className="lv-extra-toggle" aria-hidden="true">
   <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
    <path d="M4 10h12M10 4v12"/>
   </svg>
   <Check size={18}/>
  </span>
 </label>;
}

export default function Leveling(){
 const {t,formatPrice}=useLocale();
 const [params,change]=useSearchParams();
 const game:LevelGame=params.get("game")==="cs2"?"cs2":"valorant";
 const [plans,setPlans]=useState(()=>{
  const defaults={valorant:{from:"1",to:"20"},cs2:{from:"1",to:"10"}};
  defaults[game]=plannerLevels(game,params)??defaults[game];
  return defaults;
 });
 const plan=plans[game],limit=levelLimit(game);
 const update=(patch:Partial<typeof plan>)=>setPlans({...plans,[game]:{...plan,...patch}});
 const goal=levelGoal(game,plan.from,plan.to);
 const m=(key:string)=>t("leveling."+key);
 const target=Number(plan.to);
 const [region,setRegion]=useState(params.get("region")==="NA"?"NA":"EU");
 const [mode,setMode]=useState(params.get("mode")==="duo"?"duo":"solo");
 const [priority,setPriority]=useState(params.get("priority")==="1");
 const [stream,setStream]=useState(params.get("addons")?.split(",").includes("stream")??false);
 const [agents,setAgents]=useState(game==="valorant"&&!!params.get("addons")?.split(",").includes("specific-agent"));
 const addons=[...(agents&&game==="valorant"?["specific-agent"]:[]),...(stream?["stream"]:[])];
 const query=new URLSearchParams({game,service:"leveling",from:plan.from,to:plan.to,region,mode,
  priority:priority?"1":"0",addons:addons.join(",")});
 const selection=query.toString();
 const quote=goal?selectionPrice(readSelection(selection),priority):null;
 const previous=useRef(selection);
 useEffect(()=>{
  // Keep Back and refresh on the last valid quote, even while a number field is empty.
  if(!goal||previous.current===selection||location.pathname!=="/account-leveling")return;
  previous.current=selection;
  const url=new URL(location.href);
  url.search=selection;
  window.history.replaceState(window.history.state,"",url);
 },[goal,selection]);
 const sliderMax=Math.min(limit,Math.max(500,Number(plan.from)+1,target));
 const low=Math.min(sliderMax-1,Math.max(1,Number(plan.from)));
 const high=Math.min(sliderMax,Math.max(low+1,target));
 return <div className="lv-page" data-boost-game={game}>
  <Header variant="product" game={game}/>
  <main id="main-content" className="lv-wrap">
   <section className="lv-stage">
    <div className="lv-form">
     <p className="lv-label"><ClutchIcon name="progress" size={18}/>{m("planner")}</p>
     <h1>{t("productFlow.leveling")}<em>.</em></h1>
     <p>{m(game==="cs2"?"levelRange":"intro")}</p>
     <SegmentedControl<LevelGame> label={t("productFlow.game")} value={game}
      onChange={id=>change({game:id},{replace:true,preventScrollReset:true})}
      options={([ "valorant","cs2" ] as const).map(id=>({value:id,label:t("calculator.game."+id),
       icon:<span className="boost-game-icon" data-game={id}><img alt="" width="22" height="22" src={id==="valorant"?"/games/valorant.svg":"/games/counterstrike.svg"}/></span>}))}/>
     <div className="lv-running-total">
      <strong aria-live="polite">{quote?formatPrice(quote.total):"–"}</strong>
      <button type="button" onClick={()=>{const target=document.getElementById("level-review");target?.focus({preventScroll:true});target?.scrollIntoView({block:"center"})}}>{t("calculator.orderSummary")} <ArrowRight size={16}/></button>
     </div>
     <div className="lv-fields">
      <LevelInput label={m("current")} value={plan.from} max={limit-1} set={from=>update({from})}/>
      <ArrowRight size={22}/>
      <LevelInput label={m("target")} value={plan.to} max={limit} set={to=>update({to})}/>
     </div>
     {(["current","target"] as const).map(endpoint=>{
      const current=endpoint==="current";
      const min=current?1:low+1, max=current?high-1:sliderMax;
      return <div key={endpoint} className="lv-range">
       <span>{m(endpoint)}</span>
       <Slider.Root className="lv-slider" value={[current?low:high]} min={1} max={sliderMax} disabled={!goal}
        onValueChange={([value])=>update({[current?"from":"to"]:String(Math.max(min,Math.min(max,value)))})}>
        <Slider.Track className="lv-track"><Slider.Range/></Slider.Track>
        <Slider.Thumb aria-label={m(endpoint)} aria-valuemin={min} aria-valuemax={max} className="lv-thumb"/>
       </Slider.Root>
      </div>;
     })}
     <div className="lv-presets" role="group" aria-label={m("gain")}>
      <span>{m("gain")}</span>
      {[5,10,20].map(n=><button type="button" key={n} aria-pressed={goal?.gain===n}
      aria-label={"+"+n+" · "+m("target")+" "+(Number(plan.from)+n)}
      disabled={!Number(plan.from)||Number(plan.from)+n>limit} onClick={()=>update({to:String(Number(plan.from)+n)})}><span>+{n}</span>{Number(plan.from)>0&&Number(plan.from)+n<=limit&&<small>→ {Number(plan.from)+n}</small>}</button>)}</div>
     <p className="lv-info" role="status" data-error={!goal}><ClutchIcon name="info" size={17}/>{!goal?m(game==="cs2"&&(target>limit||Number(plan.from)>=limit)?"cap":"invalid"):m(game)}</p>
     <div className="lv-options">
      <span>{t("calculator.region")}</span>
      <SegmentedControl label={t("calculator.region")} value={region} onChange={setRegion}
       options={["EU","NA"].map(value=>({value,label:value}))}/>
      <span>{m("method")}</span>
      <SegmentedControl label={m("method")} value={mode} onChange={setMode}
       options={[{value:"solo",label:t("calculator.solo")},{value:"duo",label:m("self")+" +"+LEVEL_EXTRAS.self+"%"}]}/>
      <p className="text-sm leading-relaxed text-muted-foreground" aria-live="polite">
       {t(mode==="solo"?"detail.solo":"purchase.selfAccess")}
      </p>
      <fieldset>
       <legend>{m("optional")}</legend>
       <div className="lv-extras">
        {game==="valorant"&&<LevelExtra id="specific-agent" label={m("agents")} price={`+${LEVEL_EXTRAS.agents}%`} checked={agents} onChange={setAgents}/>}
        <LevelExtra id="priority" label={m("priority")} price={`+${LEVEL_EXTRAS.priority}%`} checked={priority} onChange={setPriority}/>
        <LevelExtra id="stream" label={m("stream")} price={`+${formatPrice(LEVEL_EXTRAS.streamCents/100)}`} checked={stream} onChange={setStream}/>
       </div>
      </fieldset>
     </div>
    </div>
    <aside className="lv-result" aria-label={t("calculator.orderSummary")}>
     <div className="lv-art" key={game}>
      <img src={"/assets/"+game+".webp"} alt=""/>
      <span>{t("calculator.game."+game)} · {m("target")}</span>
      <Emblem level={goal?.to??0} progress={goal?100*goal.from/goal.to:0}/>
     </div>
     <div className="lv-summary" tabIndex={-1} id="level-review">
      {goal&&<p className="text-sm text-muted-foreground">{goal.from} → {goal.to} · {region} · {mode==="solo"?t("calculator.solo"):m("self")}</p>}
      <div aria-live="polite"><span>{m("gain")}</span><strong>{goal?<><span>+</span><Count value={goal.gain}/></>:"–"}</strong></div>
      {quote&&<dl className="lv-lines">{quote.breakdown.map(line=><div key={line.label} data-saving={line.amount<0}>
       <dt>{m(line.label)}</dt><dd>{formatPrice(line.amount)}</dd>
      </div>)}</dl>}
      <div aria-live="polite"><span>{m("total")}</span><strong>{quote?formatPrice(quote.total):"–"}</strong></div>
      {import.meta.env.MODE === "public-preview" ? <Button disabled>{t("experience.closed")}</Button> : quote?<Button asChild><Link to={"/checkout?"+selection}>{m("quote")} <ArrowRight size={20}/></Link></Button>:<Button disabled>{m("quote")}</Button>}
      <small>{m("note")}</small>
     </div>
    </aside>
   </section>
   <section className="lv-steps"><h2>{m("how")}<em>.</em></h2>
    <StepTimeline steps={["choose","details","review"].map(k=>({title:m(k),body:m(k+"Body")}))}/>
   </section>
  </main>
  <Footer/>
 </div>;
}
