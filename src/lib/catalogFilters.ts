import {ranks,type Listing} from "./catalog";

export function filters(q:URLSearchParams){
 const values:Record<string,string>={};
 for(const k of ["min","max","skins_count","level","agents_owned"]){
  const n=Number(q.get(k));
  if(Number.isSafeInteger(n)&&n>=0&&(n>0||k==="max"&&q.get(k)==="0"))values[k]=String(n);
 }
 for(const k of ["from","to"])if(ranks.includes(q.get(k)??""))values[k]=q.get(k)!;
 for(const k of ["email_access_included","hide"])if(q.get(k)==="1")values[k]="1";
 for(const k of ["region","name"])if(q.get(k)?.trim())values[k]=q.get(k)!.slice(0,100);
 return values;
}
export function catalogResults(items:Listing[],q:URLSearchParams){
 const f=filters(q);
 return items.filter(a=>{
  const rank=ranks.indexOf(a.rank?.split(" ")[0]);
  return (a.status==="available"||a.status==="reserved"||a.status==="sold"&&!f.hide)
    &&(!f.from||rank>=ranks.indexOf(f.from))&&(!f.to||rank>=0&&rank<=ranks.indexOf(f.to))
    &&(!f.region||a.region===f.region)&&(!f.email_access_included||a.email_access_included)
    &&(!f.min||a.price_cents>=Number(f.min))&&(!f.max||a.price_cents<=Number(f.max))
    &&(["level","skins_count","agents_owned"] as const).every(k=>!f[k]||(a[k]??0)>=Number(f[k]))
    &&(!f.name||a.skins.some(s=>s.name.toLowerCase().includes(f.name.trim().toLowerCase())));
 }).sort((a,b)=>{
  const sold=Number(a.status==="sold")-Number(b.status==="sold");
  if(sold)return sold;
  switch(q.get("sort")){
   case "low":return a.price_cents-b.price_cents;
   case "high":return b.price_cents-a.price_cents;
   case "most":return (b.skins_count??0)-(a.skins_count??0);
   default:return b.created_at.localeCompare(a.created_at);
  }
 });
}
