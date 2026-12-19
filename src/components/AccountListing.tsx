import {Eye} from "lucide-react";
import {getRanks} from "@/data/pricing";
import {SummaryPrice} from "@/components/calculator/SummaryPrice";
import {Accordion,AccordionContent,AccordionItem,AccordionTrigger} from "@/components/ui/accordion";
import {matching,photoIndex,titleFor,withCounts} from "@/lib/accountFacts";
import {useEffect,useRef,useState,type CSSProperties,type ReactNode} from "react";
import {Link} from "react-router-dom";
import {supabase} from "@/integrations/supabase/client";
import {useLocale} from "@/i18n/LocaleContext";
import {label,request,type Listing,type Photo,type Skin} from "@/lib/catalog";
import {Button} from "@/components/ui/button";
import {Dialog,DialogContent,DialogTitle,DialogTrigger} from "@/components/ui/dialog";
import {Select,SelectContent,SelectItem,SelectTrigger,SelectValue} from "@/components/ui/select";
import {ClutchIcon,ArrowRight} from "@/components/icons/ClutchIcon";
import {StepTimeline} from "@/components/StepTimeline";
import "@/styles/catalog.css";

export function useMarket(){
 const {t}=useLocale();
 return (k:string)=>label(k)||t("market."+k);
}
export function Choice({title,value,options,change,raw=false}:{title:string;value:string;options:readonly string[];change:(v:string)=>void;raw?:boolean}){
 const m=useMarket();
 return <label>{title}<Select value={value||"any"} onValueChange={change}><SelectTrigger aria-label={title}><SelectValue/></SelectTrigger>
 <SelectContent className="z-[75]">{options.map(x=><SelectItem key={x} value={x}>{raw&&x!=="any"?x:m(x)}</SelectItem>)}</SelectContent></Select></label>;
}

export function Picture({photo,eager=false}:{photo:Photo;eager?:boolean}){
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
 return <span className="mk-photo" ref={ref}>{src&&<img loading={eager?"eager":"lazy"} src={src} alt={photo.alt}/>}</span>;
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

export function Gallery({images,quick=false,skins=[],children}:{images:Photo[];quick?:boolean;skins?:Skin[];children?:(show:(i:number)=>void)=>ReactNode}){
 const m=useMarket();
 const strip=useRef<HTMLDivElement>(null),returnTo=useRef<HTMLElement|null>(null);
 const start=useRef(0);
 const [idx,select]=useState(Math.max(0,images.findIndex(x=>x.is_cover)));
 const [open,setOpen]=useState(false);
 const step=(d:number)=>select(i=>(i+images.length+d)%images.length);
 const current=images[idx]??images[0];
 const next=images[(idx+1)%images.length];
 useEffect(()=>{
  const node=strip.current,button=node?.children[idx] as HTMLElement|undefined;
  if(node&&button)node.scrollLeft=button.offsetLeft-(node.clientWidth-button.clientWidth)/2;
 },[idx]);
 if(!current)return <>{children?.(()=>{})}</>;
 const caption=skins.find(s=>photoIndex(s,images)===idx)?.name||current.alt;
 const keys=(e:React.KeyboardEvent)=>{if(e.key==="ArrowLeft")step(-1);if(e.key==="ArrowRight")step(1)};
 const nav=<div className="mk-nav"><Button type="button" variant="outline" aria-label={m("prev")} onClick={()=>step(-1)}>‹</Button>
 <span aria-live="polite">{idx+1} / {images.length}</span><Button type="button" variant="outline" aria-label={m("next")} onClick={()=>step(1)}>›</Button></div>;
 return <>
 <Dialog open={open} onOpenChange={setOpen}>
 <div className={quick?"mk-quick":"mk-gallery"}>
 <DialogTrigger asChild>{quick?
  <button type="button" aria-label={m("preview")}><Eye size={20}/></button>:
  <button type="button" className="mk-main" aria-label={m("preview")} onKeyDown={keys}
   onTouchStart={e=>{start.current=e.touches[0].clientX}}
   onTouchEnd={e=>{const dx=e.changedTouches[0].clientX-start.current;if(Math.abs(dx)>50)step(dx<0?1:-1)}}>
   <Picture key={current.storage_path} photo={current}/>
  </button>}
 </DialogTrigger>
 {!quick&&<>
 <div className="mk-line"><b>{caption}</b>{nav}</div>
 <div className="mk-film">
 {[-1,1].map(d=><Button type="button" key={d} variant="ghost" aria-label={m(d===1?"next":"prev")} onClick={()=>strip.current?.scrollBy({left:d*208})}>{d===1?"›":"‹"}</Button>)}
 <div ref={strip} className="mk-thumbs">{images.map((p,i)=><button type="button" key={p.storage_path} aria-label={p.alt} aria-pressed={i===idx} onClick={()=>select(i)}><Picture photo={p}/></button>)}</div>
 </div></>}
 </div>
 <DialogContent aria-describedby={undefined} className="mk-light" onKeyDown={keys} onCloseAutoFocus={e=>{
  if(returnTo.current){e.preventDefault();returnTo.current.focus();returnTo.current=null}
 }}>
 <DialogTitle>{caption}</DialogTitle><ZoomPhoto key={current.storage_path} photo={current} step={step}/>{nav}
 </DialogContent></Dialog>
 {next!==current&&(!quick||open)&&<div className="mk-preload" aria-hidden="true"><Picture key={next.storage_path} photo={next} eager/></div>}
 {children?.(i=>{returnTo.current=document.activeElement as HTMLElement;select(i);setOpen(true)})}
 </>
}

function Highlight({text,query}:{text:string;query:string}){
 const i=text.toLowerCase().indexOf(query.toLowerCase());
 if(!query||i<0)return <>{text}</>;
 return <>{text.slice(0,i)}<mark>{text.slice(i,i+query.length)}</mark>{text.slice(i+query.length)}</>;
}

export function Collection({item,show}:{item:Listing;show:(i:number)=>void}){
 const m=useMarket(),{t}=useLocale();
 const [query,search]=useState(""),[all,expand]=useState(false),[by,group]=useState<"tier"|"weapon">("weapon");
 const skins=matching(item.skins,query);
 const groups=new Map<string,Skin[]>();
 for(const skin of skins.slice(0,all?undefined:12)){
  const key=skin[by]||m("other");
  groups.set(key,[...(groups.get(key)??[]),skin]);
 }
 if(!item.skins.length)return null;
 return <section className="mk-col">
 <div className="mk-line"><h2>{m("collection")}</h2><span aria-live="polite">{skins.length} {m("skins_count")}</span></div>
 <div className="mk-line"><input type="search" aria-label={m("name")} placeholder={m("name")} value={query} onChange={e=>{search(e.target.value);expand(false)}}/>
 <div>{(["weapon","tier"] as const).map(x=><Button type="button" key={x} variant={by===x?"secondary":"ghost"} aria-pressed={by===x} onClick={()=>group(x)}>{m(x)}</Button>)}</div></div>
 {!skins.length&&<p role="status">{m("noSkins")}</p>}
 <div className="mk-groups">{[...groups].map(([key,rows])=><div key={key} className="mk-col">
 <h3><Highlight text={key} query={query.trim()}/></h3>
 <div className="mk-grid">{rows.map(s=>{
  const index=photoIndex(s,item.images);
  const info=[s.weapon,s.tier,s.collection].filter(Boolean).join(" · ");
  const content=<>{info&&<small><Highlight text={info} query={query.trim()}/></small>}<b><Highlight text={s.name} query={query.trim()}/></b></>;
  return index<0?<div key={s.name} className="mk-skin" data-tier={s.tier}>{content}</div>:
   <button type="button" key={s.name} className="mk-skin" data-tier={s.tier} onClick={()=>show(index)}>{content}<Eye size={16}/></button>;
 })}</div></div>)}</div>
 {!all&&skins.length>12&&<Button variant="outline" onClick={()=>expand(true)}>{t("market.moreSkins",{count:skins.length})}</Button>}
 </section>
}
const facts=["rank","last_act_rank","level","region","skins_count","agents_owned","vp_balance","rp_balance","peak_rank","peak_rr"] as const;
const icons=["rank","trophy","progress","globe","target","duo","card","bolt","trophy","rank"] as const;
function Stats({item,full=false}:{item:Listing;full?:boolean}){
 const m=useMarket();
 return <dl className={"mk-stats"+(full?" mk-tiles":"")}>{facts.map((k,i)=>{
  if(!full&&!["region","level","skins_count","agents_owned"].includes(k))return null;
  if(item[k]==null||!String(item[k]).trim())return null;
  return <div key={k}><dt>{full&&<ClutchIcon name={icons[i]} size={18}/>}{m(k)}</dt><dd>{item[k]}</dd></div>;
 })}</dl>
}
function rankOf(rank:string){
 const key=rank?.trim().toLowerCase().replace(/\s+/g,"-");
 return getRanks("valorant").find(r=>r.id===key||r.name.toLowerCase()+"-"+r.tier?.toLowerCase()===key||r.name.toLowerCase()===key);
}
function RankIcon({rank}:{rank:string}){
 const entry=rankOf(rank);
 return entry?.image?<img className="mk-rank" alt="" src={entry.image}/>:<ClutchIcon name="rank"/>;
}

export function Card({item:raw,preview=false}:{item:Listing;preview?:boolean}){
 const m=useMarket(),{formatPrice}=useLocale();
 const item=withCounts(raw),sold=item.status==="sold";
 const cover=item.images.find(i=>i.is_cover)??item.images[0];
 const title=sold?m("sold"):titleFor(item,m("level"));
 const body=<><div className="mk-cover">{cover&&!sold&&<Picture photo={cover}/>}<span className="mk-status">{m(item.status)}</span>
 {item.rank&&!sold&&<strong><RankIcon rank={item.rank}/>{item.rank}</strong>}</div>
 <div className="mk-pad"><div className="mk-line"><h3>{title}</h3><b className="mk-price">{formatPrice(item.price_cents/100)}</b></div>
 {!sold&&<><Stats item={item}/><div className="mk-tags">{item.skins.filter(s=>s.is_featured).slice(0,4).map(s=><span key={s.name}>{s.weapon&&s.name.toLowerCase().includes(s.weapon.toLowerCase())?s.name:[s.weapon,s.name].filter(Boolean).join(" · ")}</span>)}</div></>}</div></>;
 return <article className="mk-card" style={{"--tier":rankOf(item.rank)?.color||"var(--cv-accent)"} as CSSProperties}>
 {preview?body:<Link to={"/accounts/"+item.slug}>{body}</Link>}
 {!sold&&cover&&<Gallery images={item.images} skins={item.skins} quick/>}
 </article>
}

const discord="https://discord.gg/N4J4NG8EW";
function Price({cents}:{cents:number}){
 const [amount,set]=useState(0);
 useEffect(()=>{set(cents/100)},[cents]);
 return <SummaryPrice className="mk-price" value={amount}/>;
}
function BuyBox({item:a,preview}:{item:Listing;preview:boolean}){
 const m=useMarket(),{formatPrice,language}=useLocale();
 const sold=a.status==="sold",contact=(key:string)=>request(m(key)+" · "+a.slug);
 const included=[a.skins.length?m("collection")+" · "+a.skins.length:undefined,a.email_access_included&&m("email_access_included"),a.warranty_days?m("warranty_days")+" · "+a.warranty_days:null,
  a.delivery_method?.trim()&&m("method")+" · "+a.delivery_method,a.full_access&&m("access")].filter(Boolean);
 const facts=[a.region,a.rank,a.level&&m("level")+" "+a.level,a.skins_count!=null&&a.skins_count+" "+m("skins_count"),a.agents_owned!=null&&a.agents_owned+" "+m("agents_owned")].filter(Boolean);
 return <aside className={"mk-panel mk-box"+(sold?" mk-sold":"")}>
 <div className="mk-line"><Price cents={a.price_cents}/><span className="mk-pill">{m(a.status)}</span></div>
 {sold?<>{a.sold_at&&<time dateTime={a.sold_at}>{new Date(a.sold_at).toLocaleDateString(language)}</time>}
 <Button asChild><Link to="/accounts?hide=1">{m("browse")}</Link></Button>
 <Button variant="outline" asChild><a href={discord}>{m("notify")}</a></Button></>:<>
 {!!facts.length&&<p>{facts.join(" · ")}</p>}
 {!!included.length&&<><h2>{m("get")}</h2><ul>{included.map(v=><li key={String(v)}><ClutchIcon name="check" size={16}/>{v}</li>)}</ul></>}
 <small>{m("verify")}</small>
 <div className={preview?"mk-actions":"mk-actions mk-fixed"}>
 {!preview&&<b className="mk-mobile">{formatPrice(a.price_cents/100)}</b>}
 {preview?<Button disabled>{m("buy")}</Button>:a.status==="available"?<Button asChild><Link to={contact("buy")}>{m("buy")} <ArrowRight/></Link></Button>:<Button asChild><Link to={contact("ask")}>{m("ask")}</Link></Button>}
 </div>
 {!preview&&a.status==="available"&&<Button asChild variant="outline"><Link to={contact("ask")}>{m("ask")}</Link></Button>}
 <a className="mk-trust" href={discord}><ClutchIcon name="chat" size={18}/>{m("support")}</a></>}
 </aside>;
}

function Safety({item:a}:{item:Listing}){
 const m=useMarket(),{t}=useLocale();
 // TODO Confirm payment protections, private delivery terms, warranty and refund eligibility before promising them.
 const questions=[["includes",[a.title,a.email_access_included&&m("email_access_included"),a.warranty_days&&m("warranty_days")+" · "+a.warranty_days].filter(Boolean).join(" · ")],
 ["delivery",a.delivery_method||m("receiveBody")],["problem",m("help")]];
 return <>
 <h2>{m("how")}</h2><StepTimeline steps={["choose","pay","receive","secure"].map(k=>({title:m(k),body:m(k+"Body")}))}/>
 <h2>{t("market.trust")}</h2>
 <div className="mk-grid">{(["card","chat","shield"] as const).map((icon,i)=><div className="mk-panel" key={icon}><ClutchIcon name={icon}/><h3>{m(["pay","support","secure"][i])}</h3><small>{m(["payBody","help","secureBody"][i])}</small></div>)}</div>
 <section><h2>{m("faq")}</h2>
 <Accordion type="single" collapsible>{questions.map(([q,answer])=><AccordionItem value={q} key={q}><AccordionTrigger>{m(q)}</AccordionTrigger><AccordionContent>{answer}</AccordionContent></AccordionItem>)}
 <AccordionItem value="refund"><AccordionTrigger>{t("footer.refundPolicy")}</AccordionTrigger><AccordionContent><Link className="mk-back" to="/refund-policy">{t("footer.refundPolicy")} <ArrowRight/></Link></AccordionContent></AccordionItem></Accordion></section>
 </>
}

export function Details({item:raw,preview=false}:{item:Listing;preview?:boolean}){
 const m=useMarket(),item=withCounts(raw);
 const Heading=preview?"h2":"h1",sold=item.status==="sold";
 const title=sold?m("sold"):titleFor(item,m("level"));
 return <>
 <nav className="mk-line mk-crumb"><Link to="/accounts">{m("heading")}</Link> / <span aria-current="page">{title}</span></nav>
 <Heading className="mk-title">{item.rank&&!sold&&<RankIcon rank={item.rank}/>}{title}</Heading>
 {sold?<BuyBox item={item} preview={preview}/>:<>
 <div className="mk-layout">
 <div className="mk-col"><Gallery images={item.images} skins={item.skins}>{show=><>
 <Stats item={item} full/>
 {item.highlights.some(x=>x.trim())&&<div className="mk-tags">{item.highlights.filter(x=>x.trim()).map((x,i)=><span key={i}><ClutchIcon name="trophy" size={16}/>{x}</span>)}</div>}
 {item.description?.trim()&&<p className="whitespace-pre-line">{item.description}</p>}
 <Collection item={item} show={show}/>
 </>}</Gallery></div>
 <BuyBox item={item} preview={preview}/></div>
 <Safety item={{...item,title}}/></>}
 </>
}
