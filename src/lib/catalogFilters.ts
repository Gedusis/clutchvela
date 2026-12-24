import {ranks,type Listing} from "./catalog";

export function catalogRegions(items:Listing[]){
 return ["any",...new Set(["EU","NA",...items.map(a=>a.region).filter(Boolean)])];
}

export function filters(q:URLSearchParams){
 const values:Record<string,string>={};
 for(const k of ["min","max"]){
  const n=Number(q.get(k));
  if(Number.isSafeInteger(n)&&n>=0&&(n>0||k==="max"&&q.get(k)==="0"))values[k]=String(n);
 }
 for(const k of ["from","to"])if(ranks.includes(q.get(k)??""))values[k]=q.get(k)!;
 const region=q.get("region");
 if(region?.trim())values.region=region.slice(0,100);
 return values;
}
// Move both price handles in one URL update so dragging never leaves a stale bound.
export function setPriceRange(q:URLSearchParams,low:number,high:number,limit:number){
 const next=new URLSearchParams(q);
 if(low>0)next.set("min",String(low));else next.delete("min");
 if(high<limit)next.set("max",String(high));else next.delete("max");
 next.delete("page");
 return next;
}

export function catalogResults(items:Listing[],q:URLSearchParams){
 const f=filters(q);
 return items.filter(a=>{
  const rank=ranks.indexOf(a.rank?.split(" ")[0]);
  return (a.status==="available"||a.status==="reserved"||a.status==="sold")
    &&(!f.from||rank>=ranks.indexOf(f.from))&&(!f.to||rank>=0&&rank<=ranks.indexOf(f.to))
    &&(!f.region||a.region===f.region)
    &&(!f.min||a.price_cents>=Number(f.min))&&(!f.max||a.price_cents<=Number(f.max));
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
