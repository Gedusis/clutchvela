import {Search,SlidersHorizontal} from "lucide-react";
import {useMarketEffects,rankAccent} from "@/lib/marketMotion";
import {useRef,type CSSProperties} from "react";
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
import {filters,catalogResults} from "@/lib/catalogFilters";
import {supabase} from "@/integrations/supabase/client";

function Catalog({items}:{items:Listing[]}){
 const m=useMarket(),{formatPrice}=useLocale();
 const [q,set]=useSearchParams();
 const f=filters(q),results=catalogResults(items,q);
 const active=Object.keys(f).length;
 const count=Math.max(1,Math.floor(Number(q.get("page")))||1)*24;
 const max=Math.max(100,...items.map(x=>x.price_cents));
 const change=(k:string,v:string,replace=false)=>{
  const next=new URLSearchParams(q);
  if(!v||v==="any"||v==="newest")next.delete(k);else next.set(k,v);
  if(k!=="page")next.delete("page");
  set(next,{replace,preventScrollReset:true});
 };
 const reset=<Button variant="outline" onClick={()=>set({})}>{m("reset")}</Button>;
 const controls=<div className="mk-controls">
 <label>{m("name")}<span className="mk-search"><Search aria-hidden="true" size={16}/><input type="search" value={q.get("name")??""} maxLength={100} onChange={e=>change("name",e.target.value,true)}/></span></label>
 <Choice raw title={m("region")} value={f.region} options={["any",...new Set(items.map(a=>a.region).filter(Boolean))]} change={v=>change("region",v)}/>
 <fieldset><legend>{m("rank")}</legend><div className="mk-pair">{["from","to"].map((k,i)=><Choice key={k} raw title={m(i?"max":"min")} value={f[k]} options={["any",...ranks]} change={v=>change(k,v)}/>)}</div></fieldset>
 <fieldset className="mk-price-filter"><legend>{m("price")}</legend>
 {["min","max"].map((k,i)=>{
  const v=Number(f[k]??(i?max:0));
  return <label key={k}><span>{m(k)}<b>{formatPrice(v/100)}</b></span><input type="range" style={{"--fill":Math.min(100,100*v/max)+"%"} as CSSProperties} aria-valuetext={formatPrice(v/100)} min={0} step={1} max={max} value={v} onChange={e=>change(k,Number(e.target.value)===(i?max:0)?"":e.target.value,true)}/></label>
 })}</fieldset>
 <div className="mk-trio">{["level","skins_count","agents_owned"].map(k=><label key={k}>{m(k)} ≥<input type="number" min={0} value={f[k]??""} onChange={e=>change(k,e.target.value,true)}/></label>)}</div>
 <div className="mk-checks">{["email_access_included","hide"].map(k=><label key={k}><input type="checkbox" checked={!!f[k]} onChange={e=>change(k,e.target.checked?"1":"")}/>{m(k)}</label>)}
 </div>{reset}</div>;
 const sort=q.get("sort")??"newest";
 return <>
 <header className="mk-hero"><div><p className="mk-kicker">{m("stock")}</p>
 <h1>{m("heading")}<em>.</em></h1><p>{m("intro")}</p></div>
 <div className="mk-count"><Count value={results.filter(a=>a.status==="available").length}/>{m("available")}</div></header>
 <div className="mk-line mk-strip"><b>Valorant</b>
 <Link to={request(m("sell"))}>{m("sell")}</Link></div>
 <div className="mk-browse">
 <aside className="mk-panel mk-filter"><h2><SlidersHorizontal size={18} aria-hidden="true"/>{m("filters")}</h2>{controls}</aside>
 <section className="mk-col">
 <div className="mk-line"><Sheet><SheetTrigger asChild><Button className="mk-mobile" variant="outline">{m("filters")} ({active})</Button></SheetTrigger>
 <SheetContent side="bottom" aria-describedby={undefined} className="market mk-panel mk-drawer"><SheetTitle>{m("filters")}</SheetTitle>{controls}<SheetClose asChild><Button>{m("apply")} ({results.length})</Button></SheetClose></SheetContent></Sheet>
 <Choice title={m("sort")} options={["newest","low","high","most"]} value={["low","high","most"].includes(sort)?sort:"newest"} change={v=>change("sort",v)}/></div>
 <div className="mk-cards">{results.slice(0,count).map(x=><Card key={x.slug} item={x}/>)}</div>
 {!results.length&&<div className="mk-panel"><h2>{m("empty")}</h2>{reset}<Button asChild><a href="https://discord.gg/N4J4NG8EW">Discord</a></Button></div>}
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
 const {slug}=useParams(),m=useMarket();
 const [items,set]=useState<Listing[]|null>(null),[error,fail]=useState(false),[retry,reload]=useState(0);
 useEffect(()=>{
  let active=true;
  const controller=new AbortController();
  fail(false);
  async function fetchRows(){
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
 return <><Header/><main ref={root} className="market mk-page" style={item?{"--tier":rankAccent(item.rank)} as CSSProperties:undefined}>
 {item&&<span className="mk-progress" aria-hidden="true"/>}
 {slug&&<ListingMeta item={item}/>}
 {slug&&!item&&<Link className="mk-back" to="/accounts">‹ {m("heading")}</Link>}
 {error?<div role="alert">{m("error")} <Button onClick={()=>reload(retry+1)}>{m("retry")}</Button></div>
 :!items?<div className="mk-cards" aria-busy="true">{[1,2,3].map(i=><div key={i} className="mk-skeleton"/>)}</div>
 :!slug?<Catalog items={items}/>:item?<><Details key={slug} item={item}/>
 {!!similar?.length&&<><h2>{m("similar")}</h2><div className="mk-cards">{similar.map(x=><Card key={x.slug} item={x}/>)}</div></>}
 {item.status!=="sold"&&<FinalOffer item={item}/>}</>:<h1>{m("missing")}</h1>}
 </main><Footer/></>
}
