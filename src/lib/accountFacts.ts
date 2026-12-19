import {isDemo} from "./catalog";
import type {Listing,Photo,Skin} from "./catalog";

export function generatedTitle(a:Listing,level:string){
 return [a.rank?.trim(),a.level?level+" "+a.level:"",a.region?.trim()].filter(Boolean).join(" – ");
}
export function titleFor(a:Listing,level:string){
 const fallback=generatedTitle(a,level);
 const custom=a.title?.trim();
 return !custom||custom===generatedTitle(a,"Level")||/^(demo\s*\/\s*)?level \d+\s*\//i.test(custom)
  ? fallback||custom||"Valorant":custom;
}
export function withCounts(a:Listing){
 if(a.status==="sold")return a;
 // Gallery entries are a selection. Only the admin can supply the inventory total.
 return {...a,
  agents_owned:a.agents_owned??(new Set(a.agents?.filter(Boolean)).size||null)};
}
export function publishable(a:Listing,checked:string[]){
 return Boolean(!isDemo(a)&&a.rank?.trim()&&a.region?.trim()&&a.level&&a.price_cents>0&&a.images.some(p=>p.is_cover)
  &&a.images.every(p=>p.alt.trim()&&checked.includes(p.storage_path)));
}
const normalize=(s:string)=>s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,"");
export function photoIndex(s:Skin,photos:Photo[]){
 const key=normalize(s.name);
 if(!key)return -1;
 const exact=photos.findIndex(p=>p.alt.split(" · ").slice(1).some(x=>normalize(x)===key));
 if(exact>=0)return exact;
 return photos.findIndex(p=>normalize(p.alt.split(" · ")[0]).includes(key));
}
// The existing public caption doubles as a human-readable list of pictured skins.
export function linkPhoto(photos:Photo[],name:string,path:string){
 return photos.map(p=>{
  const [caption,...tags]=p.alt.split(" · ");
  const rest=tags.filter(x=>x!==name);
  if(p.storage_path===path&&name.trim())rest.push(name);
  return {...p,alt:[caption,...rest].join(" · ")};
 });
}
export const matching=(skins:Skin[],q:string)=>skins.filter(s=>
 [s.name,s.weapon,s.collection,s.tier].some(x=>(x||"").toLowerCase().includes(q.trim().toLowerCase())));
