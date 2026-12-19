import {generatedTitle,linkPhoto,publishable} from "@/lib/accountFacts";
import {useEffect,useRef,useState} from "react";
import {supabase} from "@/integrations/supabase/client";
import {blank,numeric,parseSkins,priceCents,states,tiers,type Listing,type Photo} from "@/lib/catalog";
import {Card,Choice,Details,Picture,useMarket} from "./AccountListing";
import {Button} from "@/components/ui/button";

async function encode(file:File):Promise<Photo>{
 const img=await createImageBitmap(file);
 const canvas=document.createElement("canvas");
 canvas.width=Math.min(1600,img.width);
 canvas.height=Math.round(img.height*canvas.width/img.width);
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
 const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/webp",.9));
 if(!blob||blob.type!=="image/webp"||blob.size>5242880)throw Error();
 return {file:blob,storage_path:crypto.randomUUID()+".webp",local:URL.createObjectURL(blob),sort_order:0,is_cover:false,alt:""};
}

export function AccountAdmin(){
 const m=useMarket();
 const [rows,setRows]=useState<Listing[]>([]);
 const [item,set]=useState<Listing|null>(null);
 const [preview,toggle]=useState(false),[busy,wait]=useState(false),[error,fail]=useState(false);
 const [paste,text]=useState(""),[confirmed,confirm]=useState<string[]>([]);
 const drag=useRef(-1),urls=useRef<string[]>([]);
 async function load(){
  const {data,error}=await supabase.from("account_listings").select("*,images:account_listing_images(*),skins:account_listing_skins(*)").order("updated_at",{ascending:false});
  fail(!!error);setRows((data??[]) as unknown as Listing[]);
 }
 useEffect(()=>{void load();const list=urls.current;return ()=>list.forEach(url=>URL.revokeObjectURL(url))},[]);
 function open(row:Listing|null){
  urls.current.splice(0).forEach(url=>URL.revokeObjectURL(url));
  set(row?{...row,title:row.title===generatedTitle(row,"Level")?"":row.title,images:[...row.images].sort((a,b)=>a.sort_order-b.sort_order)}:null);
  toggle(false);text("");confirm([]);fail(false);
 }
 if(!item)return <section className="market mk-panel">
 <div className="mk-line"><h2>{m("heading")}</h2><Button onClick={()=>open(blank())}>{m("add")}</Button></div>
 {error&&<Button onClick={load}>{m("retry")}</Button>}
 {rows.map(x=><div className="mk-line" key={x.id}>{x.title} · {m(x.status)}<Button variant="outline" onClick={()=>open(x)}>{m("edit")}</Button></div>)}</section>;
 const a=item;
 const patch=(part:Partial<Listing>)=>set({...a,...part});
 const move=(i:number,j:number)=>{
  if(i<0||j<0||j>=a.images.length)return;
  const images=[...a.images];images.splice(j,0,...images.splice(i,1));patch({images});
 };
 async function files(list:File[]){
  wait(true);fail(false);confirm([]);
  try{
   const images=[...a.images];
   const manifest=list.find(f=>f.name==="listing.json");
   let draft:Partial<Listing>={};
   if(manifest&&!a.updated_at){
    const data=JSON.parse(await manifest.text());
    draft={title:"",slug:String(data.slug),price_cents:Number(data.price_cents),level:Number(data.level),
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
  }catch{fail(true)}finally{wait(false)}
 }
 async function save(){
  wait(true);fail(false);
  try{
   for(const photo of a.images)if(photo.file){
    const {error}=await supabase.storage.from("account-photos").upload(photo.storage_path,photo.file,{contentType:"image/webp",upsert:true});
    if(error)throw error;
   }
   const payload={...a,title:a.title.trim()||generatedTitle(a,"Level")||a.slug,game:"valorant",currency:"eur",images:a.images.map(({storage_path,alt,is_cover},sort_order)=>({storage_path,alt,is_cover,sort_order}))};
   const {error}=await supabase.rpc("save_account_listing",{payload});
   if(error)throw error;
   open(null);await load();
  }catch{fail(true)}finally{wait(false)}
 }
 const publishing=["available","reserved"].includes(a.status);
 return <section className="market mk-panel">
 <div className="mk-line"><h2>{m("heading")}</h2><Button disabled={busy} onClick={()=>toggle(!preview)}>{m(preview?"edit":"preview")}</Button><Button disabled={busy} variant="outline" onClick={()=>open(null)}>{m("close")}</Button></div>
 {preview?<><div className="max-w-sm"><Card item={a} preview/></div><Details item={a} preview/></>:<form onSubmit={e=>{e.preventDefault();void save()}}>
 <fieldset disabled={busy} className="mk-col">
 <div className="mk-grid">
 {(["title","slug","region","rank","peak_rank","last_act_rank"] as const).map(k=><label key={k}>{m(k==="title"?"override":k)}<input placeholder={k==="title"?generatedTitle(a,m("level")):undefined} required={k==="slug"||(publishing&&(k==="region"||k==="rank"))} pattern={k==="slug"?"[a-z0-9]+(-[a-z0-9]+)*":undefined} value={a[k]??""} onChange={e=>patch({[k]:e.target.value})}/></label>)}
 {numeric.map(k=><label key={k}>{m(k)}<input type="number" min={["level","warranty_days"].includes(k)?1:0} required={publishing&&k==="level"} value={a[k]??""} onChange={e=>patch({[k]:e.target.value===""?null:Number(e.target.value)})}/></label>)}
 <label>{m("price")} EUR<input type="number" required min=".01" step=".01" key={a.slug} defaultValue={a.price_cents/100||""} onChange={e=>patch({price_cents:priceCents(e.target.value)})}/></label>
 <Choice title={m("status")} value={a.status} options={states} change={v=>patch({status:v as Listing["status"]})}/>
 </div>
 <label><input type="checkbox" checked={a.email_access_included} onChange={e=>patch({email_access_included:e.target.checked})}/> {m("email_access_included")}</label>
 <label>{m("description")}<textarea value={a.description} onChange={e=>patch({description:e.target.value})}/></label>
 <label>{m("highlights")}<textarea value={a.highlights.join("\n")} onChange={e=>patch({highlights:e.target.value.split("\n")})}/></label>
 <h3>{m("photos")}</h3><p>{m("warning")}</p>
 <input aria-label={m("photos")} type="file" accept="image/png,image/webp,image/jpeg,.json" multiple onChange={e=>{void files(Array.from(e.target.files??[]));e.target.value=""}}/>
 {a.images.map((p,i)=><div className="mk-line" key={p.storage_path} draggable onDragStart={()=>drag.current=i} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();move(drag.current,i);drag.current=-1}}>
 <div className="w-28"><Picture photo={p}/></div>
 <input placeholder={m("alt")} aria-label={m("alt")} required value={p.alt} onChange={e=>patch({images:a.images.map(x=>x===p?{...x,alt:e.target.value}:x)})}/>
 <label><input type="checkbox" required={publishing||!!p.file} checked={confirmed.includes(p.storage_path)} onChange={e=>confirm(e.target.checked?[...confirmed,p.storage_path]:confirmed.filter(x=>x!==p.storage_path))}/> {m("confirm")}</label>
 <label><input type="radio" name="cover" checked={p.is_cover} onChange={()=>patch({images:a.images.map(x=>({...x,is_cover:x===p}))})}/>{m("cover")}</label>
 {[-1,1].map(n=><Button type="button" key={n} variant="outline" aria-label={m(n<0?"up":"down")} onClick={()=>move(i,i+n)}>{n<0?"↑":"↓"}</Button>)}
 <Button type="button" variant="outline" onClick={()=>patch({images:a.images.filter(x=>x!==p)})}>{m("remove")}</Button></div>)}
 <label>{m("paste")}<textarea value={paste} onChange={e=>text(e.target.value)}/></label>
 <Button type="button" variant="outline" onClick={()=>{patch({skins:[...a.skins,...(paste.trim()?parseSkins(paste):[{name:"",weapon:"",tier:null,collection:"",is_featured:false}])]});text("")}}>{m("import")}</Button>
 {a.skins.map((s,i)=>{
 const change=(k:string,v:string|boolean|null)=>patch({...(k==="name"?{images:linkPhoto(linkPhoto(a.images,s.name,""),String(v),a.images.find(p=>p.alt.split(" · ").slice(1).includes(s.name))?.storage_path??"")}:{}),skins:a.skins.map(x=>x===s?{...s,[k]:v}:x)});
 return <div className="mk-grid" key={i}>
 {(["name","weapon","collection"] as const).map(k=><input key={k} required={k==="name"} aria-label={m(k)} placeholder={m(k)} value={s[k]??""} onChange={e=>change(k,e.target.value)}/>)}
 <label>{m("photo")}<select className="bg-background w-full min-h-11" disabled={!s.name.trim()} value={a.images.find(p=>p.alt.split(" · ").slice(1).includes(s.name))?.storage_path??""} onChange={e=>patch({images:linkPhoto(a.images,s.name,e.target.value)})}><option value="">{m("auto")}</option>{a.images.map((p,j)=><option key={p.storage_path} value={p.storage_path}>{j+1} {p.alt}</option>)}</select></label>
 <Choice title={m("tier")} options={["any",...tiers]} raw value={s.tier??"any"} change={v=>change("tier",v==="any"?null:v)}/>
 <label><input type="checkbox" checked={s.is_featured} onChange={e=>change("is_featured",e.target.checked)}/>{m("featured")}</label>
 <Button type="button" variant="outline" onClick={()=>patch({skins:a.skins.filter(x=>x!==s),images:linkPhoto(a.images,s.name,"")})}>{m("remove")}</Button></div>})}
 {publishing&&<p>{m("required")}</p>}
 {error&&<p role="alert">{m("error")}</p>}
 <Button disabled={publishing&&!publishable(a,confirmed)}>{m("save")}</Button>
 </fieldset></form>}</section>
}
