import {useEffect,useRef,useState,type CSSProperties} from "react";
import {Link} from "react-router-dom";
import {supabase} from "@/integrations/supabase/client";
import {useLocale} from "@/i18n/LocaleContext";
import {label,request,type Listing,type Photo} from "@/lib/catalog";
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

export function Picture({photo}:{photo:Photo}){
 const ref=useRef<HTMLSpanElement>(null);
 const [url,setUrl]=useState("");
 const path=photo.storage_path;
 useEffect(()=>{
  setUrl("");
  if(photo.local||!ref.current)return;
  let active=true,src="";
  const observer=new IntersectionObserver(entries=>{
   if(!entries.some(x=>x.isIntersecting))return;
   observer.disconnect();
   supabase.storage.from("account-photos").download(path).then(({data})=>{
    if(active&&data){src=URL.createObjectURL(data);setUrl(src)}
   });
  },{rootMargin:"240px"});
  observer.observe(ref.current);
  return ()=>{active=false;observer.disconnect();if(src)URL.revokeObjectURL(src)};
 },[path,photo.local]);
 const src=photo.local||url;
 return <span className="mk-photo" ref={ref}>{src&&<img loading="lazy" src={src} alt={photo.alt}/>}</span>;
}
export function Gallery({images}:{images:Photo[]}){
 const m=useMarket();
 const start=useRef(0);
 const [idx,select]=useState(Math.max(0,images.findIndex(x=>x.is_cover)));
 const step=(d:number)=>select(i=>(i+images.length+d)%images.length);
 if(!images.length)return null;
 const current=images[idx]??images[0];
 const nav=<div className="mk-nav"><Button variant="outline" aria-label={m("up")} onClick={()=>step(-1)}>‹</Button>
 <span aria-live="polite">{idx+1} / {images.length}</span><Button variant="outline" aria-label={m("down")} onClick={()=>step(1)}>›</Button></div>;
 const swipe={onTouchStart:(e:React.TouchEvent)=>{start.current=e.touches[0].clientX},onTouchEnd:(e:React.TouchEvent)=>{const dx=e.changedTouches[0].clientX-start.current;if(Math.abs(dx)>50)step(dx<0?1:-1)}};
 return <div className="mk-gallery" {...swipe}>
 <Dialog><DialogTrigger asChild><button className="mk-main" aria-label={m("preview")}><Picture key={current.storage_path} photo={current}/></button></DialogTrigger>
 <DialogContent aria-describedby={undefined} className="mk-light" onKeyDown={e=>{if(e.key==="ArrowLeft")step(-1);if(e.key==="ArrowRight")step(1)}}>
 <DialogTitle>{current.alt}</DialogTitle><Picture key={current.storage_path} photo={current}/>{nav}</DialogContent></Dialog>
 <div className="mk-line"><b>{current.alt}</b>{nav}</div>
 <div className="mk-thumbs">{images.map((p,i)=><button key={p.storage_path} aria-label={p.alt} aria-pressed={i===idx} onClick={()=>select(i)}><Picture photo={p}/></button>)}</div></div>;
}
function Stats({item,full=false}:{item:Listing;full?:boolean}){
 const m=useMarket();
 const keys:(keyof Listing)[]=full?["rank","peak_rank","peak_rr","last_act_rank","region","level","agents_owned","skins_count","vp_balance","rp_balance"]:["region","level","skins_count","agents_owned"];
 return <dl className="mk-stats">{keys.map(k=>item[k]!=null&&item[k]!==""?<div key={k}><dt>{m(k)}</dt><dd>{String(item[k])}</dd></div>:null)}</dl>
}
export function Card({item,preview=false}:{item:Listing;preview?:boolean}){
 const m=useMarket(),{formatPrice}=useLocale();
 const cover=item.images.find(i=>i.is_cover)??item.images[0];
 const tier=item.rank?.split(" ")[0].toLowerCase();
 const color=({iron:"#aaa",bronze:"#cd915d",silver:"#d0ebff",gold:"#ffc24e",platinum:"#49ded8",diamond:"#bc8cff",ascendant:"#49da95",immortal:"#ff375c",radiant:"#ffdd9b"} as Record<string,string>)[tier]||"var(--cv-accent)";
 const body=<article className="mk-card" style={{"--tier":color} as CSSProperties}>
 <div className="mk-cover">{cover&&<Picture photo={cover}/>}<span className="mk-status">{m(item.status)}</span>
 {item.rank&&<strong><ClutchIcon name="rank"/>{item.rank}</strong>}</div>
 <div className="mk-pad"><div className="mk-line"><h3>{item.title||m(item.status)}</h3><b>{formatPrice(item.price_cents/100)}</b></div>
 <Stats item={item}/><div className="mk-tags">{item.skins.filter(s=>s.is_featured).slice(0,4).map(s=><span key={s.name}>{s.name}</span>)}</div></div></article>;
 return preview?body:<Link to={"/accounts/"+item.slug}>{body}</Link>
}

export function Details({item,preview=false}:{item:Listing;preview?:boolean}){
 const m=useMarket(),{formatPrice}=useLocale();
 const [query,setQuery]=useState("");
 const Heading=preview?"h2":"h1";
 const contact=(key:string)=>request(m(key)+" · "+item.slug);
 if(item.status==="sold")return <Heading>{m("heading")} · {m("sold")}</Heading>;
 const skins=item.skins.filter(s=>[s.name,s.weapon,s.collection].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
 return <>
 <p className="mk-kicker">Valorant / {item.slug}</p><Heading>{item.title}</Heading>
 <div className="mk-layout">
 <div className="mk-col"><Gallery images={item.images}/><Stats item={item} full/>
 <p className="whitespace-pre-line">{item.description}</p>
 <div className="mk-tags">{item.highlights.map((x,i)=><span key={i}>{x}</span>)}</div>
 {item.skins.length>0&&<><div className="mk-line"><h2>{m("collection")}</h2><input aria-label={m("name")} placeholder={m("name")} value={query} onChange={e=>setQuery(e.target.value)}/></div>
 <div className="mk-grid">{skins.map(s=><div key={s.name} className="mk-skin" data-tier={s.tier}><small>{[s.weapon,s.tier].filter(Boolean).join(" · ")}</small><h3>{s.name}</h3>{s.collection}</div>)}</div></>}
 </div>
 <aside className="mk-panel">
 <div className="mk-line"><strong className="mk-price">{formatPrice(item.price_cents/100)}</strong><span>{m(item.status)}</span></div>
 <h2>{m("get")}</h2><p>Valorant · {item.region} · {item.rank}</p>
 {item.email_access_included&&<p>{m("email_access_included")}</p>}
 {item.warranty_days!=null&&<p>{m("warranty_days")} · {item.warranty_days}</p>}
 {/* TODO Confirm delivery timing and warranty terms before publishing any commitments. */}
 <div className={preview?"mk-actions":"mk-actions mk-fixed"}>
 {!preview&&<b className="mk-mobile">{formatPrice(item.price_cents/100)}</b>}
 {item.status==="available"&&!preview&&<Button asChild><Link to={contact("buy")}>{m("buy")} <ArrowRight/></Link></Button>}
 {preview?<Button disabled>{m("buy")}</Button>:<Button asChild variant="outline"><Link to={contact("ask")}>{m("ask")}</Link></Button>}</div>
 <small>{m("verify")}</small></aside></div>
 <h2>{m("how")}</h2><StepTimeline steps={["choose","pay","receive","secure"].map(k=>({title:m(k),body:m(k+"Body")}))}/>
 </>
}
