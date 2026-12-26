import {generatedTitle,linkPhoto,photoIndex,publishable} from "@/lib/accountFacts";
import {useEffect,useRef,useState} from "react";
import {supabase} from "@/integrations/supabase/client";
import {isDemo,packMedia,unpackMedia,blank,numeric,parseSkins,priceCents,states,tiers,type Listing,type Photo} from "@/lib/catalog";
import {Card,Choice,Details,Picture,useMarket} from "./AccountListing";
import {Button} from "@/components/ui/button";
import {AlertCircle,ArrowDown,ArrowRight,ArrowUp,Check,CheckCircle2,ChevronRight,Eye,Image as ImageIcon,Loader2,Pencil,Plus,RefreshCw,Save,Tag,X} from "lucide-react";
import {useUnsavedChanges} from "@/hooks/useUnsavedChanges";
import {useLocale} from "@/i18n/LocaleContext";
import {boundedRead} from "@/lib/boundedRead";
import "@/styles/dashboard.css";

async function encode(file:File,thumb=false):Promise<Photo>{
 const img=await createImageBitmap(file);
 const canvas=document.createElement("canvas");
 canvas.width=Math.max(1,Math.round(img.width*Math.min(1,thumb?400/Math.max(img.width,img.height):1600/img.width)));
 canvas.height=Math.max(1,Math.min(thumb?400:Infinity,Math.round(img.height*canvas.width/img.width)));
 const ctx=canvas.getContext("2d")!;
 ctx.drawImage(img,0,0,canvas.width,canvas.height);
 img.close();
 // Standard lobby name band. Permanently suppress the pixels before encoding.
 const lobbyBand=[.41,.45,.48,.52,.55].every(x=>{
  const [r,g,b]=ctx.getImageData(Math.floor(canvas.width*x),Math.floor(canvas.height*.5755),1,1).data;
  return r<100&&g>140&&b>100;
 });
 if(lobbyBand&&Math.abs(canvas.width/canvas.height-4/3)<0.02){
  ctx.fillStyle="#10151c";
  ctx.fillRect(canvas.width*.396,canvas.height*.58,canvas.width*.17,canvas.height*.047);
 }
 const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/webp",thumb ? .8 : .9));
 if(!blob||blob.type!=="image/webp"||blob.size>(thumb?200000:5242880))throw Error();
 return {file:blob,storage_path:crypto.randomUUID()+".webp",local:URL.createObjectURL(blob),sort_order:0,is_cover:false,alt:""};
}

type SaveState = "idle" | "saving" | "checking" | "unverified" | "saved" | "failed" | "conflict" | "processing" | "fileFailed";

async function readListings(){
 const {data,error}=await boundedRead(signal=>supabase.from("account_listings")
  .select("*,images:account_listing_images(*),skins:account_listing_skins(*)")
  .order("updated_at",{ascending:false}).abortSignal(signal));
 if(error||!data)throw Error();
 return (data as unknown as Listing[]).map(unpackMedia);
}

function editable(row:Listing){
 return {...row,demo:isDemo(row),title:row.title===generatedTitle(row,"Level")?"":row.title,
  images:[...row.images].sort((a,b)=>a.sort_order-b.sort_order)};
}

export function AccountAdmin(){
 const m=useMarket();
 const {t,language}=useLocale();
 // The editor always writes EUR, independent of the storefront display currency.
 const euros=new Intl.NumberFormat(language,{style:"currency",currency:"EUR"});
 const money=(cents:number)=>euros.format(cents/100);
 const [rows,setRows]=useState<Listing[]>([]);
 const [item,set]=useState<Listing|null>(null);
 const [original,setOriginal]=useState<Listing|null>(null);
 const [lastPrice,setLastPrice]=useState<number|null>(null);
 const [preview,toggle]=useState(false);
 const [loadState,setLoadState]=useState<"loading"|"ready"|"failed">("loading");
 const [phase,setPhase]=useState<SaveState>("idle");
 const busy=phase==="saving"||phase==="checking"||phase==="processing";
 const [paste,text]=useState(""),[confirmed,confirm]=useState<string[]>([]);
 const drag=useRef(-1),urls=useRef<string[]>([]);
 const form=useRef<HTMLFormElement>(null);
 const section=useRef<HTMLElement>(null);
 const lock=useRef(false);
 const readVersion=useRef(0);
 async function load(){
  const version=++readVersion.current;
  setLoadState("loading");
  try{
   const next=await readListings();
   if(version===readVersion.current){setRows(next);setLoadState("ready")}
  }catch{if(version===readVersion.current)setLoadState("failed")}
 }
 useEffect(()=>{void load();const list=urls.current;const version=readVersion;return ()=>{
  version.current++;list.forEach(url=>URL.revokeObjectURL(url));
 }},[]);
 function open(row:Listing|null){
  urls.current.splice(0).forEach(url=>URL.revokeObjectURL(url));
  const next=row?editable(row):null;
  set(next);setOriginal(next);setLastPrice(null);
  toggle(false);text("");confirm([]);setPhase("idle");
 }
 function navigateEditor(row:Listing|null){
  const previousId=item?.id;
  open(row);
  requestAnimationFrame(()=>{
   const focus=section.current?.querySelector<HTMLElement>(row?"#listing-price":'[data-edit="'+previousId+'"]')??section.current?.querySelector("h2");
   focus?.focus({preventScroll:true});
   focus?.scrollIntoView?.({block:"nearest"});
  });
 }
 const dirty=!!item&&(!original?.updated_at||JSON.stringify(item)!==JSON.stringify(original));
 const discard=t("workspace.discard");
 useUnsavedChanges(dirty,discard);
 if(!item)return <section ref={section} id="account-listings" aria-labelledby="listings-title" className="market mk-panel cv-listings">
  <div className="mk-line"><h2 id="listings-title" tabIndex={-1}>{m("heading")}</h2>
   <Button disabled={loadState==="loading"} onClick={()=>navigateEditor(blank())}><Plus aria-hidden/>{m("add")}</Button>
  </div>
  {loadState==="loading"?<div role="status" aria-label={t("common.loading")} className="h-16 rounded-lg bg-muted motion-safe:animate-pulse"/>:
   loadState==="failed"?<div className="mk-line"><p role="alert">{m("listingsUnavailable")}</p><Button variant="outline" onClick={load}>{m("retry")}</Button></div>:
   !rows.length?<p>{m("noListings")}</p>:
   <ul>{rows.map(row=>{
    const cover=row.images.find(p=>p.is_cover);
    return <li className="cv-listing-row" key={row.id}>
     <span className="cv-listing-cover">{cover?<Picture photo={cover}/>:<ImageIcon aria-hidden/>}</span>
     <div className="cv-listing-name"><strong>{row.title||row.slug}</strong>
      <span data-state={row.status}>{m(row.status)}</span>
     </div>
     <strong className="cv-listing-price">{money(row.price_cents)}</strong>
     <Button variant="outline" data-edit={row.id} onClick={()=>navigateEditor(row)}><Pencil aria-hidden/>{m("edit")}<span className="sr-only"> {row.title||row.slug}</span></Button>
    </li>;
   })}</ul>}
 </section>;
 const a=item;
 const saved=phase==="saved"&&!dirty;
 const checkOnly=phase==="unverified"||phase==="conflict";
 const patch=(part:Partial<Listing>)=>{
  if(phase==="failed"||phase==="fileFailed")setPhase("idle");
  set({...a,...part});
 };
 const move=(i:number,j:number)=>{
  if(busy||checkOnly||i<0||j<0||j>=a.images.length)return;
  const images=[...a.images];images.splice(j,0,...images.splice(i,1));patch({images});
 };
 async function files(list:File[]){
  setPhase("processing");confirm([]);
  try{
   const images=[...a.images];
   const manifest=list.find(f=>f.name==="listing.json");
   let draft:Partial<Listing>={};
   if(manifest&&a.updated_at)throw Error();
   if(manifest){
    const data=JSON.parse(await manifest.text());
    const demo=isDemo(a)||isDemo(data)||data.is_demo===true||data.isDemo===true;
    draft={title:"",demo,slug:(demo&&!/^demo-/i.test(data.slug)?"demo-":"")+String(data.slug),price_cents:Number(data.price_cents),level:Number(data.level),
      vp_balance:Number(data.vp_balance),rp_balance:Number(data.rp_balance),last_act_rank:String(data.last_act_rank),
      highlights:data.highlights.map(String),skins:parseSkins(data.skins.join("\n")),status:"draft"};
   }
   const photos=list.filter(x=>x!==manifest);
   if(manifest)photos.sort((a,b)=>a.name.localeCompare(b.name));
   for(const f of photos){
    const p=await encode(f);urls.current.push(p.local!);
    images.push({...p,alt:manifest?f.name.replace(/^\d+-|\.webp$/g,"").replace(/-/g," "):"",storage_path:a.id+"/"+p.storage_path,is_cover:!images.length});
   }
   patch({...draft,images});
   setPhase("idle");
  }catch{setPhase("fileFailed")}
 }
 const publishing=["available","reserved"].includes(a.status);
 const thumbs=a.skins.flatMap(s=>s.thumbnail?[s.thumbnail]:[]);
 const blocked=isDemo(a)&&!["draft","hidden"].includes(a.status);
 const needsReview=[...a.images,...thumbs].filter(p=>(publishing||p.file)&&!confirmed.includes(p.storage_path));
 const missing=[
  !a.price_cents&&["price","#listing-price"],
  !a.slug.trim()&&["slug","#listing-slug"],
  publishing&&!a.region?.trim()&&["region","#listing-region"],
  publishing&&!a.rank?.trim()&&["rank","#listing-rank"],
  publishing&&!a.level&&["level","#listing-level"],
  publishing&&!a.images.some(p=>p.is_cover)&&["cover",a.images.length?'input[name="cover"]':'#listing-photos'],
  a.images.some(p=>!p.alt.trim())&&["alt",'[data-missing-alt]'],
  a.skins.some(s=>!s.name.trim())&&["name",'[data-missing-skin]'],
 ].find((entry):entry is string[]=>Array.isArray(entry));
 const issue=missing?t("market.required",{field:m(missing[0])}):needsReview.length?t("market.reviewPhotos",{count:needsReview.length}):"";
 const canSave=dirty&&!busy&&!checkOnly&&!blocked&&!issue&&(!publishing||publishable(a,confirmed));
 function showIssue(){
  const input=form.current?.querySelector<HTMLElement>(missing?.[1]??'input[data-review]:required:not(:checked)');
  const reveal=()=>{input?.focus({preventScroll:true});input?.scrollIntoView?.({block:"center"});};
  if(preview){toggle(false);requestAnimationFrame(reveal);}else reveal();
 }
 async function verify(reload=false){
  setPhase("checking");
  try{
   const next=await readListings();
   const row=next.find(x=>x.id===a.id);
   if(!row)throw Error();
   setRows(next);
   if(reload){open(row);return}
   if(!row.updated_at||row.updated_at===a.updated_at||row.price_cents!==a.price_cents||row.status!==a.status||row.slug!==a.slug){
    setPhase("conflict");return;
   }
   const current=editable(row);
   setLastPrice(original?.updated_at?original.price_cents:null);
   setOriginal(current);set(current);
   urls.current.splice(0).forEach(url=>URL.revokeObjectURL(url));
   setPhase("saved");
  }catch{setPhase(reload?"conflict":"unverified")}
 }
 async function save(){
  if(!canSave||lock.current)return;
  lock.current=true;
  setPhase("saving");
  try{
   const {images,skins}=packMedia(a);
   for(const photo of images)if(photo.file){
    const {error}=await supabase.storage.from("account-photos").upload(photo.storage_path,photo.file,{contentType:"image/webp",upsert:true});
    if(error)throw error;
   }
   const payload={...a,title:a.title.trim()||generatedTitle(a,"Level")||a.slug,game:"valorant",currency:"eur",skins,images:images.map(({storage_path,alt,is_cover},sort_order)=>({storage_path,alt,is_cover,sort_order}))};
   const {error}=await supabase.rpc("save_account_listing",{payload});
   if(error?.message==="Refresh listing"){setPhase("conflict");return}
   if(error)throw error;
   await verify();
  }catch{setPhase("failed")}finally{lock.current=false}
 }
 const before=saved?lastPrice:original?.updated_at?original.price_cents:null;
 const trouble=checkOnly||phase==="failed"||phase==="fileFailed";
 const notice=busy||trouble?m(phase):saved?m("saved"):dirty?m("unsaved"):m("current");
 const StateIcon=busy?Loader2:trouble?AlertCircle:saved?CheckCircle2:dirty?Pencil:Tag;
 const close=()=>{
  if(dirty&&!window.confirm(discard))return;
  if(checkOnly)void load();
  navigateEditor(null);
 };
 return <section ref={section} id="account-listings" aria-labelledby="listings-title" className="market mk-panel cv-listings">
 <div className="mk-line"><h2 id="listings-title" tabIndex={-1}>{original?.updated_at?original.title||generatedTitle(original,m("level"))||original.slug:m("add")}</h2>
  <div className="flex flex-wrap gap-2">
   <Button variant="outline" disabled={busy||checkOnly} onClick={()=>toggle(!preview)}>{preview?<Pencil aria-hidden/>:<Eye aria-hidden/>}{m(preview?"edit":"preview")}</Button>
   <Button disabled={busy} variant="ghost" onClick={close}><X aria-hidden/>{m("close")}</Button>
  </div>
 </div>
 {preview&&<><div className="max-w-sm"><Card item={a} preview/></div><Details item={a} preview/></>}
 <form ref={form} onSubmit={e=>{e.preventDefault();void save()}}>
 <fieldset hidden={preview} aria-busy={busy} disabled={busy||checkOnly} className="mk-col">
 <div className="mk-grid cv-listing-primary">
 <label>{m("price")} (EUR)<input id="listing-price" type="number" inputMode="decimal" required min=".01" step=".01" key={a.slug+":"+a.updated_at} defaultValue={a.price_cents/100||""} onChange={e=>patch({price_cents:priceCents(e.target.value)})}/></label>
 <Choice title={m("status")} value={a.status} options={isDemo(a)?states.filter(x=>x==='draft'||x==='hidden'):states} change={v=>patch({status:v as Listing["status"]})}/>
 </div>
 <div className="mk-grid">
 {(["title","slug","region","rank","peak_rank","last_act_rank"] as const).map(k=><label key={k}>{m(k==="title"?"override":k)}<input id={"listing-"+k} placeholder={k==="title"?generatedTitle(a,m("level")):undefined} required={k==="slug"||(publishing&&(k==="region"||k==="rank"))} readOnly={k==="slug"&&a.demo} pattern={k==="slug"?"[a-z0-9]+(-[a-z0-9]+)*":undefined} value={a[k]??""} onChange={e=>patch({[k]:e.target.value})}/></label>)}
 {numeric.map(k=><label key={k}>{m(k)}<input id={"listing-"+k} type="number" min={["level","warranty_days"].includes(k)?1:0} required={publishing&&k==="level"} value={a[k]??""} onChange={e=>patch({[k]:e.target.value===""?null:Number(e.target.value)})}/></label>)}
 </div>
 <label><input type="checkbox" checked={a.email_access_included} onChange={e=>patch({email_access_included:e.target.checked})}/> {m("email_access_included")}</label>
 <label>{m("description")}<textarea value={a.description} onChange={e=>patch({description:e.target.value})}/></label>
 <label>{m("highlights")}<textarea value={a.highlights.join("\n")} onChange={e=>patch({highlights:e.target.value.split("\n")})}/></label>
 <h3>{m("photos")}</h3><p>{m("warning")}</p>
 <input id="listing-photos" aria-label={m("photos")} type="file" accept="image/png,image/webp,image/jpeg,.json" multiple onChange={e=>{void files(Array.from(e.target.files??[]));e.target.value=""}}/>
 {a.images.map((p,i)=><div className="mk-line cv-photo-fields" key={p.storage_path} draggable={!busy&&!checkOnly} onDragStart={()=>drag.current=i} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();move(drag.current,i);drag.current=-1}}>
 <div className="w-28"><Picture photo={p}/></div>
 <input data-missing-alt={!p.alt.trim()||undefined} placeholder={m("alt")} aria-label={m("alt")} required value={p.alt} onChange={e=>patch({images:a.images.map(x=>x===p?{...x,alt:e.target.value}:x)})}/>
 <label><input type="checkbox" data-review required={publishing||!!p.file} checked={confirmed.includes(p.storage_path)} onChange={e=>confirm(e.target.checked?[...confirmed,p.storage_path]:confirmed.filter(x=>x!==p.storage_path))}/> {m("confirm")}</label>
 <label><input type="radio" name="cover" checked={p.is_cover} onChange={()=>patch({images:a.images.map(x=>({...x,is_cover:x===p}))})}/>{m("cover")}</label>
 {[-1,1].map(n=><Button type="button" key={n} disabled={i+n<0||i+n>=a.images.length} variant="outline" aria-label={m(n<0?"up":"down")} onClick={()=>move(i,i+n)}>{n<0?<ArrowUp aria-hidden/>:<ArrowDown aria-hidden/>}</Button>)}
 <Button type="button" variant="outline" onClick={()=>patch({images:a.images.filter(x=>x!==p)})}>{m("remove")}</Button></div>)}
 <h3>{m("skins_count")}</h3>
 <label>{m("paste")}<textarea value={paste} onChange={e=>text(e.target.value)}/></label>
 <Button type="button" variant="outline" onClick={()=>{patch({skins:[...a.skins,...(paste.trim()?parseSkins(paste):[{name:"",weapon:"",tier:null,collection:"",is_featured:false}])]});text("")}}>{m("import")}</Button>
 {a.skins.map((s,i)=>{
 const photo=a.images[photoIndex(s,a.images)];
 const media=(fields:Partial<typeof s>)=>set(prev=>prev&&({...prev,skins:prev.skins.map((x,j)=>j===i?{...x,...fields}:x)}));
 const change=(k:string,v:string|boolean|null)=>patch({...(k==="name"?{images:linkPhoto(linkPhoto(a.images,s.name,""),String(v),a.images.find(p=>p.alt.split(" · ").slice(1).includes(s.name))?.storage_path??"")}:{}),skins:a.skins.map(x=>x===s?{...s,[k]:v}:x)});
 return <div className="mk-grid cv-skin-fields" key={i}>
 {(["name","weapon","collection"] as const).map(k=><input key={k} data-missing-skin={k==="name"&&!s.name.trim()||undefined} required={k==="name"} aria-label={m(k)} placeholder={m(k)} value={s[k]??""} onChange={e=>change(k,e.target.value)}/>)}
 <label>{m("photo")}<select className="bg-background w-full min-h-11" disabled={!s.name.trim()} value={a.images.find(p=>p.alt.split(" · ").slice(1).includes(s.name))?.storage_path??""} onChange={e=>patch({images:linkPhoto(a.images,s.name,e.target.value),skins:a.skins.map(x=>x===s?{...x,focus:undefined}:x)})}><option value="">{m("auto")}</option>{a.images.map((p,j)=><option key={p.storage_path} value={p.storage_path}>{j+1} {p.alt}</option>)}</select></label>
 <div className="mk-editor">
 {photo&&!s.thumbnail&&<label>{m("focusPhoto")}
 <button type="button" className="mk-focus" disabled={busy} aria-label={m("focusPhoto")} onClick={e=>{
  const rect=e.currentTarget.getBoundingClientRect();
  const coord=(d:number)=>Math.max(0,Math.min(100,Math.round(d*100)));
  media({focus:{path:photo.storage_path,x:e.detail?coord((e.clientX-rect.left)/rect.width):50,y:e.detail?coord((e.clientY-rect.top)/rect.height):50}});
 }} onKeyDown={e=>{
  if(!e.key.startsWith("Arrow"))return;
  e.preventDefault();
  const adjust=(v:number,neg:string,pos:string)=>Math.min(100,Math.max(0,v+(e.key===neg?-5:e.key===pos?5:0)));
  media({focus:{path:photo.storage_path,x:adjust(s.focus?.x??50,"ArrowLeft","ArrowRight"),y:adjust(s.focus?.y??50,"ArrowUp","ArrowDown")}});
 }}>
 <Picture photo={photo}/>{s.focus?.path===photo.storage_path&&<span style={{left:s.focus.x+"%",top:s.focus.y+"%"}}/>}</button></label>}
 <label>{m("thumb")}<input type="file" disabled={busy} accept="image/png,image/webp,image/jpeg" onChange={async e=>{
  const file=e.target.files?.[0];e.target.value="";if(!file)return;
  setPhase("processing");
  try{
   const p=await encode(file,true);urls.current.push(p.local!);
   media({thumbnail:{...p,storage_path:a.id+"/"+p.storage_path,alt:s.name}});
   setPhase("idle");
  }catch{setPhase("fileFailed")}
 }}/></label>
 {s.thumbnail&&<><Picture photo={s.thumbnail}/><label><input type="checkbox" data-review required={publishing||!!s.thumbnail.file} checked={confirmed.includes(s.thumbnail.storage_path)} onChange={e=>confirm(e.target.checked?[...confirmed,s.thumbnail!.storage_path]:confirmed.filter(x=>x!==s.thumbnail!.storage_path))}/>{m("confirm")}</label></>}
 {(s.thumbnail||s.focus)&&<Button type="button" variant="outline" onClick={()=>media(s.thumbnail?{thumbnail:undefined}:{focus:undefined})}>{m("remove")}</Button>}
 </div>
 <Choice title={m("tier")} options={["any",...tiers]} raw value={s.tier??"any"} change={v=>change("tier",v==="any"?null:v)}/>
 <label><input type="checkbox" checked={s.is_featured} onChange={e=>change("is_featured",e.target.checked)}/>{m("featured")}</label>
 <Button type="button" variant="outline" onClick={()=>patch({skins:a.skins.filter(x=>x!==s),images:linkPhoto(a.images,s.name,"")})}>{m("remove")}</Button></div>})}
 {isDemo(a)&&<p id="demo-rule" role="status">{m("demoBlock")}</p>}
 </fieldset>
 <div className="cv-save-bar" data-tone={busy?"busy":trouble?"error":saved?"saved":dirty?"edited":"idle"}>
  <div className="cv-save-copy" role="status" aria-atomic="true" id="listing-feedback">
   <StateIcon key={phase} aria-hidden className={busy?"motion-safe:animate-spin":""}/>
   <div><strong>{notice}</strong>
    <div className="cv-price-difference"><span className="sr-only">{m("price")}</span>
     {before!==null&&before!==a.price_cents&&<><del>{money(before)}</del><ArrowRight aria-hidden/><span className="sr-only">, </span></>}
     <b>{a.price_cents?money(a.price_cents):"—"}</b>
     <span>{m(a.status)}</span>
    </div>
   </div>
  </div>
  {dirty&&!busy&&!checkOnly&&issue&&<button type="button" className="cv-review-field" onClick={showIssue}>{issue}<ChevronRight aria-hidden/></button>}
  {checkOnly?<Button type="button" onClick={()=>void verify(phase==="conflict")}><RefreshCw aria-hidden/>{m(phase==="conflict"?"reload":"checkAgain")}</Button>:
   saved?<Button type="button" variant="outline" onClick={close}><Check aria-hidden/>{m("done")}</Button>:
   <Button className="cv-save-action" type="submit" aria-describedby={isDemo(a)?"listing-feedback demo-rule":"listing-feedback"} disabled={!canSave}>
    {!busy&&<Save aria-hidden/>}{m(busy?phase:phase==="failed"?"retry":"save")}
   </Button>}
 </div>
 </form></section>
}
