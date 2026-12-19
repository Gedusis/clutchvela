export const tiers = ["select","standard","deluxe","premium","ultra","exclusive"];
export const ranks = ["Iron","Bronze","Silver","Gold","Platinum","Diamond","Ascendant","Immortal","Radiant"];
export const states = ["draft","available","reserved","sold","hidden"] as const;
export type Skin = {thumbnail?:Photo;focus?:{x:number;y:number;path:string};name:string;weapon:string;collection:string;tier:string|null;is_featured:boolean};
export type Photo = {storage_path:string;alt:string;is_cover:boolean;sort_order:number;file?:Blob;local?:string};
export const numeric = ["level","agents_owned","skins_count","vp_balance","rp_balance","peak_rr","warranty_days"] as const;
export type Listing = Record<typeof numeric[number],number|null> & {
 demo?:boolean;agents?:string[];sold_at?:string|null;delivery_method?:string;full_access?:boolean;id:string;slug:string;title:string;region:string;rank:string;peak_rank:string;last_act_rank:string;
 price_cents:number;status:typeof states[number];highlights:string[];description:string;
 email_access_included:boolean;created_at:string;updated_at:string|null;images:Photo[];skins:Skin[];
};
export function blank():Listing {
 return {id:crypto.randomUUID(),slug:"",title:"",region:"",rank:"",peak_rank:"",last_act_rank:"",
 level:null,agents_owned:null,skins_count:null,vp_balance:null,rp_balance:null,peak_rr:null,warranty_days:null,
 price_cents:0,status:"draft",highlights:[],description:"",email_access_included:false,
 created_at:new Date().toISOString(),updated_at:null,images:[],skins:[]};
}
export function parseSkins(value:string) {
 const seen=new Set<string>();
 return value.split(/\r?\n/).map(x=>x.trim()).filter(name=>{
  const key=name.toLowerCase();
  if(!name||seen.has(key))return false;
  seen.add(key);return true;
 }).map(name=>({name,weapon:"",tier:null,collection:"",is_featured:false}));
}
export const label=(key:string)=>key==="vp_balance"?"VP":key==="rp_balance"?"RP":"";
export const request=(topic:string)=>"/contact?"+new URLSearchParams({source:"catalog",topic});
export const priceCents=(value:string)=>/^\d+([.,]\d{1,2})?$/.test(value)?Math.round(Number(value.replace(",","."))*100):0;
export function publicRow(row:Pick<Listing,"slug"|"price_cents"|"status"|"created_at">&{details:unknown}){
 const {slug,price_cents,status,created_at}=row;
 return unpackMedia({...blank(),...(status==="sold"?{}:row.details as Partial<Listing>),slug,price_cents,status,created_at});
}


export const isDemo=(a:Pick<Listing,"slug"|"demo">)=>!!a.demo||/^demo-/i.test(a.slug);

// Keep the existing RPC and storage policies. The optional collection envelope
// references only images belonging to this listing. Legacy names stay plain.
const mediaPrefix="cv:skin:v1:";
export function packMedia(a:Listing){
 const images=[...a.images];
 const skins=a.skins.map(({thumbnail,focus,...skin})=>{
  if(thumbnail)images.push({...thumbnail,alt:skin.name,is_cover:false});
  if(!thumbnail&&!focus)return skin;
  return {...skin,collection:mediaPrefix+JSON.stringify([skin.collection,thumbnail?.storage_path,focus])};
 });
 return {images,skins};
}
export function unpackMedia(a:Listing):Listing{
 const thumbs=new Set<Photo>();
 const skins=a.skins.map(s=>{
  if(!s.collection?.startsWith(mediaPrefix))return s;
  try{
   const [collection,path,point]=JSON.parse(s.collection.slice(mediaPrefix.length));
   if(typeof collection!=="string"&&collection!==null)return s;
   const thumbnail=a.images.find(p=>!p.is_cover&&p.storage_path===path);
   if(thumbnail)thumbs.add(thumbnail);
   const focus=point&&[point.x,point.y].every(n=>Number.isFinite(n)&&n>=0&&n<=100)
    &&a.images.some(p=>p.storage_path===point.path)?point:undefined;
   return {...s,collection:collection??"",thumbnail,focus};
  }catch{return s}
 });
 return {...a,skins,images:a.images.filter(p=>!thumbs.has(p))};
}
