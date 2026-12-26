import {HighlightIcon,ValorantFactIcon} from "./ValorantFactIcon";
import {Eye,Images} from "lucide-react";
import {useSeen,rankOf,rankAccent} from "@/lib/marketMotion";
import {Count} from "./MarketCount";
import {RankGlow} from "./RankGlow";
import {SummaryPrice} from "@/components/calculator/SummaryPrice";
import {Accordion,AccordionContent,AccordionItem,AccordionTrigger} from "@/components/ui/accordion";
import {generatedTitle,matching,photoIndex,titleFor,withCounts} from "@/lib/accountFacts";
import {useEffect,useRef,useState,type CSSProperties,type ReactNode} from "react";
import {Link,useNavigate} from "react-router-dom";
import {flushSync} from "react-dom";
import {motionReduced} from "@/lib/productMotion";
import {supabase} from "@/integrations/supabase/client";
import {useLocale} from "@/i18n/LocaleContext";
import {isDemo,label,request,type Listing,type Photo,type Skin} from "@/lib/catalog";
import {Button} from "@/components/ui/button";
import {Dialog,DialogContent,DialogTitle,DialogTrigger} from "@/components/ui/dialog";
import {Select,SelectContent,SelectItem,SelectTrigger,SelectValue} from "@/components/ui/select";
import {ClutchIcon,ArrowRight} from "@/components/icons/ClutchIcon";
import {StepTimeline} from "@/components/StepTimeline";
import "@/styles/catalog.css";
import "@/styles/market-effects.css";

export function useMarket(){
 const {t}=useLocale();
 return (k:string)=>import.meta.env.MODE === "public-preview" && k==="available" ? t("experience.previewListing") : label(k)||t("market."+k);
}
export function Choice({title,value,options,change,raw=false,showRank=false}:{title:string;value:string;options:readonly string[];change:(v:string)=>void;raw?:boolean;showRank?:boolean}){
 const m=useMarket();
 return <label>{title}<Select value={value||"any"} onValueChange={change}><SelectTrigger aria-label={title}><SelectValue/></SelectTrigger>
 <SelectContent className="z-[75]">{options.map(x=>{
  const image=showRank&&x!=="any"?rankOf(x)?.image:null;
  return <SelectItem key={x} value={x}>{image?<span className="inline-flex items-center gap-2"><img width="20" height="20" src={image} alt=""/>{x}</span>:raw&&x!=="any"?x:m(x)}</SelectItem>;
 })}</SelectContent></Select></label>;
}

export function Picture({photo,eager=false,onReady}:{photo:Photo;eager?:boolean;onReady?:()=>void}){
 const ref=useRef<HTMLSpanElement>(null);
 const [url,setUrl]=useState("");
 const path=photo.storage_path;
 useEffect(()=>{
  setUrl("");
  if(photo.local||!ref.current||typeof IntersectionObserver==="undefined")return;
  let active=true,src="";
  const observer=new IntersectionObserver(entries=>{
   if(!entries.some(x=>x.isIntersecting))return;
   observer.disconnect();
   supabase.storage.from("account-photos").download(path).then(({data})=>{
    if(active&&data){src=URL.createObjectURL(data);setUrl(src)}
   });
  },{rootMargin:eager?"2000px":"240px"});
  observer.observe(ref.current);
  return ()=>{active=false;observer.disconnect();if(src)URL.revokeObjectURL(src)};
 },[path,photo.local,eager]);
 const src=photo.local||url;
 return <span className="mk-photo" ref={ref}>{src&&<img loading={eager?"eager":"lazy"} src={src} alt={photo.alt} onLoad={e=>{e.currentTarget.dataset.ready="";onReady?.()}}/>}</span>;
}
// Retain the last decoded layer until its successor has finished fading in.
function MainPhoto({photo}:{photo:Photo}){
 const [shown,setShown]=useState<Photo|null>(null);
 const [ready,setReady]=useState("");
 const path=photo.storage_path;
 useEffect(()=>{
  if(ready!==path)return;
  const timer=setTimeout(()=>setShown(photo),260);
  return ()=>clearTimeout(timer);
 },[path,photo,ready]);
 const layers=shown&&shown.storage_path!==path?[shown,photo]:[photo];
 return <>
 {layers.map(p=><Picture key={p.storage_path} photo={p} onReady={p===photo?()=>setReady(path):undefined}/>)}
 </>;
}

function ZoomPhoto({photo,step}:{photo:Photo;step:(d:number)=>void}){
 const m=useMarket();
 const [scale,zoom]=useState(1);
 const [pan,move]=useState({x:0,y:0});
 const start=useRef({x:0,y:0,dx:0,dy:0,drag:false});
 const clamp=(n:number,max:number)=>Math.max(-max,Math.min(max,n));
 function resize(n:number){
  zoom(Math.max(1,Math.min(4,n)));
  move({x:0,y:0});
 }
 function shift(node:HTMLElement,x:number,y:number){
  move({x:clamp(x,node.clientWidth*(scale-1)/2),y:clamp(y,node.clientHeight*(scale-1)/2)});
 }
 return <button type="button" className="mk-zoom" aria-label={m("zoom")} aria-pressed={scale>1}
  onPointerDown={e=>{
   e.currentTarget.setPointerCapture?.(e.pointerId);
   start.current={x:e.clientX,y:e.clientY,dx:pan.x,dy:pan.y,drag:false};
  }}
  onPointerMove={e=>{
   if(!e.currentTarget.hasPointerCapture?.(e.pointerId))return;
   const a=start.current,x=e.clientX-a.x,y=e.clientY-a.y;
   if(Math.hypot(x,y)>6)a.drag=true;
   if(scale>1)shift(e.currentTarget,a.dx+x,a.dy+y);
  }}
  onPointerUp={e=>{
   const dx=e.clientX-start.current.x;
   if(scale===1&&Math.abs(dx)>50)step(dx<0?1:-1);
  }}
  onWheel={e=>resize(scale-Math.sign(e.deltaY)*.25)}
  onKeyDown={e=>{
   if(["+","=","-","0"].includes(e.key))resize(e.key==="0"?1:scale+(e.key==="-"?-.5:.5));
   if(scale>1&&e.key.startsWith("Arrow")){
    e.stopPropagation();e.preventDefault();
    shift(e.currentTarget,pan.x+(e.key==="ArrowLeft"?50:e.key==="ArrowRight"?-50:0),pan.y+(e.key==="ArrowUp"?50:e.key==="ArrowDown"?-50:0));
   }
  }}
  onClick={e=>{if(!e.detail||!start.current.drag)resize(scale===1?2:1)}}>
  <span style={{transform:"translate("+pan.x+"px,"+pan.y+"px) scale("+scale+")"}}><Picture photo={photo}/></span>
 </button>
}

export function Gallery({images,demo=false,quick=false,skins=[],children}:{images:Photo[];demo?:boolean;quick?:boolean;skins?:Skin[];children?:(show:(i:number)=>void)=>ReactNode}){
 const m=useMarket();
 const strip=useRef<HTMLDivElement>(null),returnTo=useRef<HTMLElement|null>(null);
 const start=useRef(0),direction=useRef(0),trigger=useRef<HTMLButtonElement>(null),panel=useRef<HTMLDivElement>(null);
 function origin(){
  const target=returnTo.current??trigger.current;
  const dialog=panel.current;
  if(!target||!dialog||motionReduced())return;
  const rect=target.getBoundingClientRect();
  const dx=rect.left+rect.width/2-innerWidth/2,dy=rect.top+rect.height/2-innerHeight/2;
  dialog.style.setProperty("--origin","translate(calc(-50% + "+dx+"px),calc(-50% + "+dy+"px)) scale("+rect.width/dialog.offsetWidth+","+rect.height/dialog.offsetHeight+")");
 }
 const [idx,select]=useState(Math.max(0,images.findIndex(x=>x.is_cover)));
 const [open,setOpen]=useState(false);
 const step=(d:number)=>{direction.current=d;select(i=>(i+images.length+d)%images.length)};
 const current=images[idx]??images[0];
 const next=images[(idx+1)%images.length];
 useEffect(()=>{
  const node=strip.current,button=node?.children[idx] as HTMLElement|undefined;
  if(node&&button){
   node.style.setProperty("--active-x",button.offsetLeft+"px");
   node.scrollLeft=button.offsetLeft-(node.clientWidth-button.clientWidth)/2;
  }
 },[idx]);
 if(!current)return <>{children?.(()=>{})}</>;
 const caption=skins.find(s=>photoIndex(s,images)===idx)?.name||current.alt;
 const keys=(e:React.KeyboardEvent)=>{if(e.key==="ArrowLeft")step(-1);if(e.key==="ArrowRight")step(1)};
 const nav=images.length>1&&<div className="mk-nav"><Button type="button" variant="outline" aria-label={m("prev")} onClick={()=>step(-1)}>‹</Button>
 <span aria-live="polite">{idx+1} / {images.length}</span><Button type="button" variant="outline" aria-label={m("next")} onClick={()=>step(1)}>›</Button></div>;
 return <>
 <Dialog open={open} onOpenChange={value=>{if(!value)origin();direction.current=0;setOpen(value)}}>
 <div className={quick?"mk-quick":"mk-gallery"}>
 <DialogTrigger asChild>{quick?
  <button ref={trigger} type="button" aria-label={m("preview")}><Images size={17} aria-hidden="true"/><span aria-hidden="true">{images.length}</span></button>:
  <button ref={trigger} type="button" className="mk-main" aria-label={m("preview")} onKeyDown={keys}
   onTouchStart={e=>{start.current=e.touches[0].clientX}}
   onTouchEnd={e=>{const dx=e.changedTouches[0].clientX-start.current;if(Math.abs(dx)>50)step(dx<0?1:-1)}}>
   {demo&&<Ribbon/>}<MainPhoto photo={current}/>
  </button>}
 </DialogTrigger>
 {!quick&&<>
 <div className="mk-line"><b>{caption}</b>{nav}</div>
 {images.length>1&&<div className="mk-film">
 {[-1,1].map(d=><Button type="button" key={d} variant="ghost" aria-label={m(d===1?"next":"prev")} onClick={()=>strip.current?.scrollBy({left:d*208})}>{d===1?"›":"‹"}</Button>)}
 <div ref={strip} className="mk-thumbs">{images.map((p,i)=><button type="button" key={p.storage_path} aria-label={p.alt} aria-pressed={i===idx} onClick={()=>select(i)}><Picture photo={p}/></button>)}</div>
 </div>}</>}
 </div>
 <DialogContent ref={panel} onOpenAutoFocus={origin} aria-describedby={undefined} className="mk-light" onKeyDown={keys} onCloseAutoFocus={e=>{
  if(returnTo.current){e.preventDefault();returnTo.current.focus();returnTo.current=null}
 }}>
 <DialogTitle>{caption}</DialogTitle><div className="mk-slide" key={current.storage_path} style={{"--start":direction.current*32+"px"} as CSSProperties}><ZoomPhoto photo={current} step={step}/></div>{nav}
 </DialogContent></Dialog>
 {next!==current&&(!quick||open)&&<div className="mk-preload" aria-hidden="true"><Picture key={next.storage_path} photo={next} eager/></div>}
 {children?.(i=>{returnTo.current=document.activeElement as HTMLElement;direction.current=0;select(i);setOpen(true)})}
 </>
}

function Highlight({text,query}:{text:string;query:string}){
 const i=text.toLowerCase().indexOf(query.toLowerCase());
 if(!query||i<0)return <>{text}</>;
 return <>{text.slice(0,i)}<mark>{text.slice(i,i+query.length)}</mark>{text.slice(i+query.length)}</>;
}

export function Collection({item,show}:{item:Listing;show:(i:number)=>void}){
 const m=useMarket(),{t}=useLocale();
 const [query,search]=useState(""),[all,expand]=useState(false),[by,group]=useState<"tier"|"weapon">("tier");
 const order=["exclusive","ultra","premium","deluxe","select","standard"];
 const priority=(s:Skin)=>s.tier&&order.includes(s.tier)?order.indexOf(s.tier):order.length;
 const grid=useRef<HTMLDivElement>(null),pending=useRef<Animation|null>(null);
 useEffect(()=>()=>pending.current?.cancel(),[]);
 function swap(update:()=>void){
  const node=grid.current;
  pending.current?.cancel();
  if(!node?.animate||motionReduced()){update();return}
  const out=node.animate([{opacity:1},{opacity:0,transform:"translateY(3px)"}],{duration:75});
  pending.current=out;
  out.onfinish=()=>{
   if(pending.current!==out)return;
   update();
   node.animate([{opacity:0,transform:"translateY(3px)"},{opacity:1}],{duration:75});
  };
 }
 const [input,write]=useState("");
 const skins=matching(item.skins,query).sort((a,b)=>
  (by==="weapon"?(a.weapon||"").localeCompare(b.weapon||""):0)||priority(a)-priority(b));
 const groups=new Map<string,Skin[]>();
 for(const skin of skins.slice(0,all?undefined:12)){
  const key=by==="tier"?"":skin.weapon||m("other");
  groups.set(key,[...(groups.get(key)??[]),skin]);
 }
 if(!item.skins.length)return null;
 return <section className="mk-col">
 <div className="mk-line"><h2>{m("collection")}</h2><span aria-live="polite">{m("skinsShown")} · <Count value={skins.length}/></span></div>
 <div className="mk-line"><input type="search" aria-label={m("name")} placeholder={m("name")} value={input} onChange={e=>{const value=e.target.value;write(value);swap(()=>{search(value);expand(false)})}}/>
 {item.skins.length>12&&<div>{(["tier","weapon"] as const).map(x=><Button type="button" key={x} variant={by===x?"secondary":"ghost"} aria-pressed={by===x} onClick={()=>swap(()=>{search(input);group(x)})}>{m(x)}</Button>)}</div>}</div>
 {!skins.length&&<p role="status">{m("noSkins")}</p>}
 <div ref={grid} className="mk-groups">{[...groups].map(([key,rows])=><div key={key} className="mk-col">
 {key&&<h3><Highlight text={key} query={query.trim()}/></h3>}
 <div className="mk-skins">{rows.map(s=>{
  const index=photoIndex(s,item.images);
  const photo=item.images[index];
  const focus=photo&&s.focus?.path===photo.storage_path?s.focus:null;
  const thumb=s.thumbnail??photo;
  const pos=focus&&!s.thumbnail?focus.x+"% "+focus.y+"%":undefined;
  const weapon=s.weapon||m("other");
  return <button type="button" key={s.name} className="mk-skin" data-tier={s.tier}
   aria-disabled={index<0} aria-label={index<0?s.name:t("market.showSkin",{skin:s.name})} onClick={()=>{if(index>=0)show(index)}}>
   <span className="mk-art" style={pos?{"--crop":pos,"--focus-x":focus?.x+"%"} as CSSProperties:undefined} data-crop={!!pos}>
    {thumb?<Picture photo={thumb}/>:<small><Highlight text={weapon} query={query.trim()}/></small>}
    {index>=0&&<Eye size={18}/>}
   </span>
   <b><Highlight text={s.name} query={query.trim()}/></b>
   <span className="mk-meta">{thumb&&s.weapon&&<small><Highlight text={weapon} query={query.trim()}/></small>}
   {s.tier&&<small className="mk-grade"><Highlight text={s.tier} query={query.trim()}/></small>}</span>
   {query.trim()&&s.collection?.toLowerCase().includes(query.trim().toLowerCase())&&<small><Highlight text={s.collection} query={query.trim()}/></small>}
  </button>;
 })}</div></div>)}</div>
 {!all&&skins.length>12&&<Button type="button" variant="outline" onClick={()=>expand(true)}>{t("market.moreSkins",{count:skins.length})}</Button>}
 </section>
}
const facts=["rank","last_act_rank","level","region","skins_count","agents_owned","vp_balance","rp_balance","peak_rank","peak_rr"] as const;
const icons=["act","act","level","region","weapon","agents","vp","rp","act","rr"] as const;
export function Stats({item,full=false}:{item:Listing;full?:boolean}){
 const m=useMarket();
 return <dl className={"mk-stats"+(full?" mk-tiles":"")}>{facts.map((k,i)=>{
  if(!full&&!["region","level","skins_count","agents_owned","vp_balance","rp_balance"].includes(k))return null;
  if(item[k]==null||!String(item[k]).trim())return null;
  if(k==="peak_rr"&&item.peak_rank?.trim())return null;
  const parts=String(item[k]).match(/^(.+?)\s*\((\d+\s*RR)\)$/i);
  const sub=k==="peak_rank"&&item.peak_rr!=null?item.peak_rr+" RR":parts?.[2];
  const badge=icons[i]==="act"?rankOf(parts?.[1]??String(item[k]))?.image:null;
  const label=full&&k==="rp_balance"?m("radianite"):full&&k==="vp_balance"?m("valorantPoints"):m(k);
  return <div key={k} data-fact={k}><dt>{badge?<img width="22" height="22" alt="" src={badge}/>:<ValorantFactIcon name={icons[i]}/>}{label}</dt><dd>{full&&typeof item[k]==="number"?<Count value={item[k] as number}/>:parts?.[1]??item[k]}{sub&&<small>{sub}</small>}</dd></div>;
 })}</dl>
}
function RankIcon({rank,glow=false}:{rank:string;glow?:boolean}){
 const entry=rankOf(rank);
 if(glow&&entry?.image)return <span className="mk-emblem" aria-hidden="true"><RankGlow image={entry.image} premier={false}/><img className="mk-rank" alt="" src={entry.image}/></span>;
 return entry?.image?<img className="mk-rank" alt="" src={entry.image}/>:<ClutchIcon name="rank"/>;
}

function Ribbon(){
 const m=useMarket();
 return <span className="mk-ribbon">{m("demo")}</span>;
}
function CoverLink({slug,children}:{slug:string;children:ReactNode}){
 const navigate=useNavigate();
 const to="/accounts/"+slug;
 return <Link to={to} onClick={e=>{
  if(!document.startViewTransition||motionReduced()||e.button!==0||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return;
  const img=e.currentTarget.querySelector<HTMLImageElement>(".mk-cover .mk-photo img");
  if(!img?.naturalWidth)return;
  e.preventDefault();
  img.style.viewTransitionName="market-cover";
  let next:HTMLElement|null=null;
  const transition=document.startViewTransition(async()=>{
   flushSync(()=>navigate(to));
   // BrowserRouter may defer its React commit until the next frame.
   if(!document.querySelector(".mk-page .mk-main"))await new Promise<void>(resolve=>{
    const observer=new MutationObserver(()=>{if(document.querySelector(".mk-page .mk-main"))done()});
    const timeout=setTimeout(done,350);
    function done(){clearTimeout(timeout);observer.disconnect();resolve()}
    observer.observe(document.body,{childList:true,subtree:true});
   });
   next=document.querySelector<HTMLElement>(".mk-page .mk-main");
   if(next){
    next.style.viewTransitionName="market-cover";
    // A temporary decoded cover avoids waiting on another storage download.
    next.style.backgroundImage="url("+JSON.stringify(img.src)+")";
    next.style.backgroundSize="cover";
    next.style.backgroundPosition="center";
    next.style.backgroundRepeat="no-repeat";
   }
  });
  const clean=()=>{
   img.style.removeProperty("view-transition-name");
   next?.style.removeProperty("view-transition-name");
   next?.style.removeProperty("background-image");
  };
  void transition.finished.then(clean,clean);
 }}>{children}</Link>;
}
export function Card({item:raw,preview=false}:{item:Listing;preview?:boolean}){
 const m=useMarket(),{formatPrice}=useLocale();
 const item=withCounts(raw),sold=item.status==="sold";
 const cover=item.images.find(i=>i.is_cover)??item.images[0];
 const title=sold?m("sold"):titleFor(item,m("level"));
 const autoTitle=title===generatedTitle(item,m("level"));
 const body=<><div className="mk-cover">
  {preview&&isDemo(item)&&<Ribbon/>}{cover&&!sold&&<Picture photo={cover}/>}
  <span className="mk-status" data-available={item.status==="available"}>{m(item.status)}</span>
 </div>
 <div className="mk-pad">
  <h3>{!sold&&item.rank&&<RankIcon rank={item.rank}/>}
   {/* Keep each heading identifiable by level and region when navigating by screen reader. */}
   <span>{autoTitle&&item.rank?<>{item.rank}<span className="sr-only">{title.slice(item.rank.trim().length)}</span></>:title}
    {!sold&&!autoTitle&&item.rank&&!title.toLowerCase().includes(item.rank.toLowerCase())&&<small>{item.rank}</small>}
   </span>
  </h3>
  {!sold&&<Stats item={item}/>}
  <div className="mk-card-footer">
   <b className="mk-price">{formatPrice(item.price_cents/100)}</b>
   {!preview&&<span>{m("viewAccount")}<ArrowRight size={17}/></span>}
  </div>
 </div></>;
 return <article className="mk-card" data-sold={sold} style={{"--tier":rankAccent(item.rank)} as CSSProperties}>
 {preview?body:<CoverLink slug={item.slug}>{body}</CoverLink>}
 {!sold&&cover&&<Gallery images={item.images} skins={item.skins} quick/>}
 </article>
}

const discord="https://discord.gg/N4J4NG8EW";
function Price({cents}:{cents:number}){
 const {ref,seen}=useSeen();
 const {formatPrice}=useLocale();
 return <span ref={ref}><SummaryPrice className="mk-price" value={seen?cents/100:0}
  formatted={seen?undefined:formatPrice(cents/100)}/></span>;
}
function Primary({item,preview=false}:{item:Listing;preview?:boolean}){
 const m=useMarket();
 const {t}=useLocale();
 if(import.meta.env.MODE === "public-preview")return <Button disabled>{t("experience.closed")}</Button>;
 const buy=item.status==="available";
 if(preview)return <Button disabled>{m("buy")}</Button>;
 const text=m(buy?"buy":"ask");
 return <Button asChild><Link to={request(text+" · "+item.slug)+"&listing="+encodeURIComponent(titleFor(item,m("level")).slice(0,140))}>{text}{buy&&<ArrowRight/>}</Link></Button>;
}
export function FinalOffer({item}:{item:Listing}){
 const m=useMarket(),{formatPrice}=useLocale();
 const band=useRef<HTMLElement>(null);
 const [visible,setVisible]=useState(false);
 useEffect(()=>{
  const box=band.current?.closest("main")?.querySelector(".mk-layout .mk-box");
  if(!box||typeof IntersectionObserver==="undefined")return;
  const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting),{rootMargin:"-96px 0px 0px"});
  observer.observe(box);
  return ()=>observer.disconnect();
 },[item.slug]);
 return <section ref={band} className="mk-panel mk-line mk-end" hidden={visible}>
  <strong className="mk-price">{formatPrice(item.price_cents/100)}</strong><span className="mk-pill" data-available={item.status==="available"}>{m(item.status)}</span>
  <div className="mk-actions"><Primary item={item}/>
  {import.meta.env.MODE !== "public-preview" && item.status==="available"&&<Button asChild variant="outline"><Link to={request(m("ask")+" · "+item.slug)}>{m("ask")}</Link></Button>}</div>
 </section>;
}
function BuyBox({item:a,preview}:{item:Listing;preview:boolean}){
 const m=useMarket(),{formatPrice,language}=useLocale();
 const sold=a.status==="sold",contact=(key:string)=>request(m(key)+" · "+a.slug);
 const included=[a.skins_count?m("collection")+" · "+a.skins_count:undefined,a.email_access_included&&m("email_access_included"),a.warranty_days?m("warranty_days")+" · "+a.warranty_days:null,
  a.delivery_method?.trim()&&m("method")+" · "+a.delivery_method,a.full_access&&m("access")].filter(Boolean);
 const facts=[a.region,a.rank,a.level&&m("level")+" "+a.level,a.skins_count!=null&&a.skins_count+" "+m("skins_count"),a.agents_owned!=null&&a.agents_owned+" "+m("agents_owned")].filter(Boolean);
 return <aside className={"mk-panel mk-box"+(sold?" mk-sold":"")}>
 <div className="mk-line"><Price cents={a.price_cents}/><span className="mk-pill" data-available={a.status==="available"}>{m(a.status)}</span></div>
 {sold?<>{a.sold_at&&<time dateTime={a.sold_at}>{new Date(a.sold_at).toLocaleDateString(language)}</time>}
 <Button asChild><Link to="/accounts">{m("browse")}</Link></Button>
 <Button variant="outline" asChild><a href={discord}>{m("notify")}</a></Button></>:<>
 {!!facts.length&&<p>{facts.join(" · ")}</p>}
 {!!included.length&&<><h2>{m("get")}</h2><ul>{included.map(v=><li key={String(v)}><ClutchIcon name="check" size={16}/>{v}</li>)}</ul></>}
 <small>{m("verify")}</small>
 <div className={preview?"mk-actions":"mk-actions mk-fixed"}>
 {!preview&&<b className="mk-mobile">{formatPrice(a.price_cents/100)}</b>}
 <Primary item={a} preview={preview}/>
 </div>
 {import.meta.env.MODE !== "public-preview" && !preview&&a.status==="available"&&<Button asChild variant="outline"><Link to={contact("ask")}>{m("ask")}</Link></Button>}
 <a className="mk-trust" href={discord}><ClutchIcon name="chat" size={18}/>{m("support")}</a></>}
 </aside>;
}

function Safety({item:a}:{item:Listing}){
 const m=useMarket(),{t}=useLocale();
 // TODO Confirm buyer-only delivery and specific checks before promising either.
 const questions=[["includes",[a.title,a.email_access_included&&m("email_access_included"),a.warranty_days&&m("warranty_days")+" · "+a.warranty_days].filter(Boolean).join(" · ")],
 ["delivery",a.delivery_method||m("receiveBody")],["problem",m("help")]];
 return <>
 <h2>{m("how")}</h2><StepTimeline steps={["choose","pay","receive","secure"].map(k=>({title:m(k),body:m(k+"Body")}))}/>
 <h2>{t("market.trust")}</h2>
 <div className="mk-grid">{(["card","chat","shield"] as const).map((icon,i)=><div className="mk-panel" key={icon}><ClutchIcon name={icon}/><h3>{m(["privateTitle","support","checks"][i])}</h3><small>{m(["privateBody","help","checksBody"][i])}</small></div>)}</div>
 <section className="mk-faq"><h2>{m("faq")}</h2>
 <Accordion type="single" collapsible>{questions.map(([q,answer])=><AccordionItem value={q} key={q}><AccordionTrigger>{m(q)}</AccordionTrigger><AccordionContent>{answer}</AccordionContent></AccordionItem>)}
 </Accordion><Link className="mk-back flex items-center gap-2" to="/refund-policy">{t("footer.refundPolicy")} <ArrowRight/></Link></section>
 </>
}

export function Details({item:raw,preview=false}:{item:Listing;preview?:boolean}){
 const m=useMarket(),item=withCounts(raw);
 const Heading=preview?"h2":"h1",sold=item.status==="sold";
 const title=sold?m("sold"):titleFor(item,m("level"));
 return <>
 <nav className="mk-line mk-crumb"><Link to="/accounts">{m("heading")}</Link> / <span aria-current="page">{title}</span></nav>
 <Heading className="mk-title"><span className="mk-sky" aria-hidden="true"><i/></span>{item.rank&&!sold&&<RankIcon rank={item.rank} glow/>}{title}</Heading>
 {sold?<BuyBox item={item} preview={preview}/>:<>
 <div className="mk-layout">
 <div className="mk-col"><Gallery demo={preview&&isDemo(item)} images={item.images} skins={item.skins}>{show=><>
 <Stats item={item} full/>
 {item.highlights.some(x=>x.trim())&&<div className="mk-tags">{item.highlights.filter(x=>x.trim()).map((x,i)=><span key={i}><HighlightIcon text={x}/>{x}</span>)}</div>}
 {item.description?.trim()&&<p className="whitespace-pre-line">{item.description}</p>}
 <Collection item={item} show={show}/>
 </>}</Gallery></div>
 <BuyBox item={item} preview={preview}/></div>
 <Safety item={{...item,title}}/></>}
 </>
}
