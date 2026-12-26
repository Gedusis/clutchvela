import {RotateCcw,SlidersHorizontal} from "lucide-react";
import * as Slider from "@radix-ui/react-slider";
import {useMarketEffects,rankAccent} from "@/lib/marketMotion";
import {useId,useRef,type CSSProperties} from "react";
import {titleFor,withCounts} from "@/lib/accountFacts";
import {useEffect,useState} from "react";
import {Link,useParams,useSearchParams} from "react-router-dom";
import {Header} from "@/components/sections/Header";
import {Footer} from "@/components/sections/Footer";
import {Button} from "@/components/ui/button";
import {Sheet,SheetClose,SheetContent,SheetTitle,SheetTrigger} from "@/components/ui/sheet";
import {FinalOffer,Card,Choice,Details,useMarket} from "@/components/AccountListing";

import {useLocale} from "@/i18n/LocaleContext";
import {Count} from "@/components/MarketCount";
import {isDemo,ranks,publicRow,request,type Listing} from "@/lib/catalog";
import {filters,catalogResults,catalogRegions,setPriceRange} from "@/lib/catalogFilters";
import {supabase} from "@/integrations/supabase/client";

export function Catalog({items=[],loading=false}:{items?:Listing[];loading?:boolean}){
 const m=useMarket(),{formatPrice,t}=useLocale();
 const [q,set]=useSearchParams();
 const f=filters(q),results=catalogResults(items,q);
 const active=Object.keys(f).length;
 const available=results.filter(a=>a.status==="available").length;
 const count=Math.max(1,Math.floor(Number(q.get("page")))||1)*24;
 const regions=catalogRegions(items);
 const groupId=useId();
 const max=Math.max(100,...items.map(x=>x.price_cents),Number(f.min||0),Number(f.max||0));
 const prices=[Number(f.min||0),Number(f.max??max)];
 const sort=q.get("sort")??"newest";
 const change=(k:string,v:string)=>{
  const next=new URLSearchParams(q);
  if(!v||v==="any"||v==="newest")next.delete(k);else next.set(k,v);
  if(k==="from"&&f.to&&ranks.indexOf(v)>ranks.indexOf(f.to))next.set("to",v);
  if(k==="to"&&f.from&&v!=="any"&&ranks.indexOf(v)<ranks.indexOf(f.from))next.set("from",v);
  if(k!=="page")next.delete("page");
  set(next,{preventScrollReset:true});
 };
 const reset=<Button type="button" className="mk-reset" variant="outline" disabled={!active} onClick={()=>{
  const next=new URLSearchParams(q);
  for(const key of [...Object.keys(f),"page"])next.delete(key);
  set(next,{preventScrollReset:true});
 }}><RotateCcw size={15} aria-hidden="true"/>{m("reset")}</Button>;
 const controls=(radioName:string)=><div className="mk-controls">
 <fieldset><legend>{m("region")}</legend>
 <div className="mk-regions">{regions.map(r=><label key={r}>
  <input type="radio" name={radioName} value={r} checked={(f.region||"any")===r} onChange={()=>change("region",r)}/>
  <span>{r==="any"?m("any"):r}</span>
 </label>)}</div></fieldset>
 <fieldset><legend>{m("rank")}</legend><div className="mk-rank-range">{["from","to"].map((k,i)=>
  <Choice key={k} raw showRank title={m(i?"max":"min")} value={f[k]} options={["any",...ranks]} change={v=>change(k,v)}/>
 )}</div></fieldset>
 <fieldset className="mk-price-filter"><legend>{m("price")}</legend>
 <div className="mk-bounds">{prices.map((v,i)=><span key={i}>{m(i?"max":"min")}<b>{formatPrice(v/100)}</b></span>)}</div>
 <Slider.Root className="mk-range" min={0} max={max} step={1} value={prices}
  onValueChange={([low,high])=>set(setPriceRange(q,low,high,max),{replace:true,preventScrollReset:true})}>
  <Slider.Track className="mk-range-track"><Slider.Range/></Slider.Track>
  {prices.map((v,i)=><Slider.Thumb key={i} className="mk-handle" aria-label={m("price")+" · "+m(i?"max":"min")} aria-valuetext={formatPrice(v/100)}/>)}
 </Slider.Root></fieldset>
 {reset}</div>;
 return <>
 <header className="mk-hero"><div>
 <h1>{m("heading")}<em>.</em></h1><p>{import.meta.env.MODE === "public-preview" ? t("experience.previewInfo") : m("intro")}</p></div>
 {import.meta.env.MODE !== "public-preview" && <Link to={request(m("sell"))}>{m("sell")}</Link>}
 <div className="mk-line mk-strip">
 <div className="mk-count" role="status" data-stock={available>0}>{loading?<span aria-label={t("common.loading")}>…</span>:<Count value={available}/>} {m("available")}{import.meta.env.MODE !== "public-preview" && <span className="mk-source">{m("stock")}</span>}</div>
 <Sheet><SheetTrigger asChild><Button disabled={loading} className="mk-mobile" variant="outline"><SlidersHorizontal size={16} aria-hidden="true"/>{m("filters")}{active>0&&" ("+active+")"}</Button></SheetTrigger>
 <SheetContent side="bottom" aria-describedby={undefined} className="market mk-panel mk-drawer"><SheetTitle>{m("filters")}</SheetTitle>{controls(groupId+"-drawer")}<SheetClose asChild><Button>{m("apply")} ({results.length})</Button></SheetClose></SheetContent></Sheet>
 {items.length>1&&<Choice title={m("sort")} options={["newest","low","high","most"]} value={["low","high","most"].includes(sort)?sort:"newest"} change={v=>change("sort",v)}/>}
 </div></header>
 <div className="mk-browse" data-no-reveal="" aria-busy={loading}>
 <aside className="mk-panel mk-filter"><h2><SlidersHorizontal size={18} aria-hidden="true"/>{m("filters")}</h2>{loading?<div className="mk-skeleton"/>:controls(groupId)}</aside>
 <section className="mk-col">
 <div className="mk-cards">{loading?<div className="mk-skeleton"/>:results.slice(0,count).map(x=><Card key={x.slug} item={x}/>)}</div>
 {!loading&&!results.length&&<div className="mk-panel"><h2>{m("empty")}</h2>{active>0&&reset}<Button asChild><a href="https://discord.gg/N4J4NG8EW">Discord</a></Button></div>}
 {results.length>count&&<Button onClick={()=>change("page",String(count/24+1))}>{m("more")}</Button>}
 </section></div></>
}

function ListingMeta({item}:{item?:Listing}){
 const m=useMarket();
 const level=m("level"),heading=m("heading"),intro=m("intro"),sold=m("sold");
 useEffect(()=>{
  if(!item)return;
  const title=[item.status==="sold"?sold:titleFor(item,level),item.slug,heading,"ClutchVela"].join(" · ");
  const description=[item.title||sold,item.region,item.rank,item.description||intro].filter(Boolean).join(" · ").slice(0,160);
  const url=location.origin+"/accounts/"+item.slug;
  document.title=title;
  document.querySelector('meta[name="robots"]')?.setAttribute("content","index, follow");
  document.querySelector('link[rel="canonical"]')?.setAttribute("href",url);
  for(const name of ["description","twitter:description","og:description","twitter:title","og:title"]){
   document.querySelector('meta[name="'+name+'"],meta[property="'+name+'"]')?.setAttribute("content",name.endsWith("title")?title:description);
  }
  const ld=document.createElement("script");
  ld.type="application/ld+json";
  ld.textContent=JSON.stringify({"@context":"https://schema.org","@type":"Product",name:item.title||heading,
   description,sku:item.slug,offers:{"@type":"Offer",url,priceCurrency:"EUR",price:(item.price_cents/100).toFixed(2),
   availability:"https://schema.org/"+(item.status==="available"?"InStock":"OutOfStock")}});
  document.head.append(ld);
  return ()=>ld.remove();
 },[item,heading,intro,sold,level]);
 return null;
}

export default function Accounts(){
 const {slug}=useParams(),m=useMarket(),{t}=useLocale();
 const [items,set]=useState<Listing[]|null>(null),[error,fail]=useState(false),[retry,reload]=useState(0);
 useEffect(()=>{
  let active=true;
  const controller=new AbortController();
  fail(false);
  async function fetchRows(){
   if (import.meta.env.MODE === "public-preview") {
    const catalog: Parameters<typeof publicRow>[0][] = import.meta.env.VITE_PREVIEW_LISTINGS;
    set(catalog.map(row=>withCounts(publicRow(row))));
    return;
   }
   const rows:Listing[]=[];
   for(;;){
    const {data,error}=await supabase.from("account_listings_public").select("*").order("slug")
      .range(rows.length,rows.length+99).abortSignal(controller.signal);
    if(!active)return;
    if(error){fail(true);return}
    rows.push(...data.map(row=>withCounts(publicRow(row))));
    if(data.length<100)break;
   }
   set(rows.filter(row=>!isDemo(row)));
  }
  void fetchRows().catch(()=>{if(active)fail(true)});
  return ()=>{active=false;controller.abort()};
 },[retry,slug]);
 const root=useRef<HTMLElement>(null);
 useMarketEffects(root,slug,!!items);
 const item=items?.find(a=>a.slug===slug);
 const similar=item&&item.status!=="sold"?items?.filter(x=>x.slug!==slug&&x.status==="available"&&((item.rank&&x.rank===item.rank)||(item.region&&x.region===item.region))).slice(0,4):[];
 return <><Header variant="product" game="valorant"/><main id="main-content" ref={root} data-no-reveal={slug?"":undefined} className="market mk-page" style={item?{"--tier":rankAccent(item.rank)} as CSSProperties:undefined}>
 {item&&<span className="mk-progress" aria-hidden="true"/>}
 {slug&&<ListingMeta item={item}/>}
 {slug&&!item&&(error||items)&&<Link className="mk-back" to="/accounts">‹ {m("heading")}</Link>}
 {error && <header className="mk-hero"><div>
   <h1>{m("heading")}<em>.</em></h1><p>{import.meta.env.MODE === "public-preview" ? t("experience.previewInfo") : m("intro")}</p>
 </div></header>}
 {error?<div className="max-w-2xl border-y border-border py-6" role="alert">
    <p className="mb-4 max-w-prose leading-relaxed">{m("listingsUnavailable")}</p>
    <div className="flex flex-wrap items-center gap-5">
    <Button onClick={()=>reload(retry+1)}>{m("retry")}</Button>
    <Link className="context-link inline-flex min-h-11 items-center" to="/contact">{t("journey.help")}</Link>
    </div>
  </div>
 :!slug?<Catalog items={items??undefined} loading={!items}/>
 :!items?<div className="mk-layout" role="status" aria-label={t("common.loading")} aria-busy="true"><div className="mk-skeleton"/><div className="mk-skeleton"/></div>
 :item?<><Details key={slug} item={item}/>
 {!!similar?.length&&<><h2>{m("similar")}</h2><div className="mk-cards">{similar.map(x=><Card key={x.slug} item={x}/>)}</div></>}
 {item.status!=="sold"&&<FinalOffer item={item}/>}</>:<h1>{m("missing")}</h1>}
 </main><Footer/></>
}
