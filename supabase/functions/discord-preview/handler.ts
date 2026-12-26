import {mirrorGuild,mirrorSource} from "./config.ts";
import {approvedCategories, makePreview, publicChannel} from "./model.ts";
import type {Role, Channel, Member, RawMessage} from "./model.ts";
import {isDiscordPreview, isPreviewMessage, historyPageSize,type DiscordPreview,type PreviewMessage} from "./schema.ts";
interface Settings { directorySource?:string; token?: string; guild?: string; invite?: string; origins: string[] }
const validId=(x: unknown): x is string=>typeof x==="string"&&/^\d{1,20}$/.test(x);
/** One cache/in-flight request per edge isolate. No credentials in DTOs or error responses. */
export function createPreviewHandler(settings: Settings, request: typeof fetch=fetch, clock: ()=>number=Date.now) {
 let last: DiscordPreview|null=null, saved=0, retryAt=0, pending: Promise<DiscordPreview>|null=null;
 let history:((channel:string,before:string)=>Promise<PreviewMessage[]>)|undefined;
 const pages=new Map<string,Promise<PreviewMessage[]>>();
 let historyRetry=0;
 async function discord(path: string, authorized=true): Promise<unknown> {
  const response=await request("https://discord.com/api/v10/"+path,{headers:authorized?{Authorization:"Bot "+settings.token}:{},redirect:"error",signal:AbortSignal.timeout(6000)});
  if(!response.ok){
   if((response.status===403||response.status===404)&&path.endsWith("/messages?limit=5"))return [];
   if(path.includes("&before=")){
    if(response.status===429)historyRetry=clock()+Math.max(30,Number(response.headers.get("Retry-After"))||0)*1000;
    throw Error("History unavailable");
   }
   let delay=30;
   if(response.status===429){
    const header=Number(response.headers.get("Retry-After"));
    let body: {retry_after?: unknown}={};try{body=await response.json();}catch{/* generic backoff */}
    delay=Math.max(1,Number.isFinite(header)?header:0,typeof body.retry_after==="number"?body.retry_after:0);
   }
   retryAt=Math.max(retryAt,clock()+Math.max(30,delay)*1000);throw Error("Unavailable");
  }
  return response.json();
 }
 // Only call the configured public endpoint. Never forward browser headers or a raw query.
 async function relay(source:string,query=""):Promise<unknown>{
  if(!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(source))throw Error("Invalid directory source");
  const response=await request(source+"/functions/v1/discord-preview"+query,{
   headers:{Origin:"https://clutchvela.com",Accept:"application/vnd.clutchvela.history+json"},
   credentials:"omit",redirect:"error",signal:AbortSignal.timeout(6000)
  });
  if(!response.ok||Number(response.headers.get("content-length"))>500000)throw Error("Unavailable");
  return response.json();
 }
 async function directory(source:string):Promise<DiscordPreview>{
  const data=await relay(source);
  if(!isDiscordPreview(data))throw Error("Invalid directory");
  const age=clock()-Date.parse(data.generatedAt);
  if(age < -60000||age > 360000)throw Error("Stale directory");
  const groups=data.groups.map(group=>({...group,members:group.members.map(person=>({
   ...person,avatar:person.avatar&&/^https:\/\/(?:cdn\.discordapp\.com|media\.discordapp\.net)\/(?:avatars|embed\/avatars|guilds)\//.test(person.avatar)?person.avatar:null
  }))}));
  const categories=source===mirrorSource?approvedCategories(data.categories):[];
  pages.clear();
  history=categories.length?async(channel,before)=>{
   const page=await relay(source,"?channel="+channel+"&before="+before);
   if(!Array.isArray(page)||page.length>historyPageSize||!page.every(m=>isPreviewMessage(m)&&m.id&&BigInt(m.id)<BigInt(before)))throw Error("Invalid page");
   return page;
  }:undefined;
  return {...data,categories,groups};
 }
 async function load(): Promise<DiscordPreview> {
  if(settings.directorySource)return directory(settings.directorySource);
  if(!settings.token||!validId(settings.guild)||!settings.invite||!/^[-\w]+$/.test(settings.invite))throw Error("Unavailable");
  const guild=settings.guild;
  const roles=await discord("guilds/"+guild+"/roles") as Role[];
  const channels=await discord("guilds/"+guild+"/channels") as Channel[];
  if(!Array.isArray(roles)||!Array.isArray(channels)||roles.length>250||channels.length>500)throw Error("Unavailable");
  if(roles.some(r=>!validId(r.id)||typeof r.name!=="string"||typeof r.hoist!=="boolean"||!Number.isInteger(r.position)||!Number.isInteger(r.color)))throw Error("Unavailable");
  if(channels.some(c=>!validId(c.id)||typeof c.name!=="string"||!Number.isInteger(c.position)))throw Error("Unavailable");
  const members: Member[]=[];
  let after="";
  for(let page=0;page<20;page++){
   const batch=await discord("guilds/"+guild+"/members?limit=1000"+(after?"&after="+after:"")) as Member[];
   if(!Array.isArray(batch)||batch.length>1000||batch.some(m=>!m.user||!validId(m.user.id)||typeof m.user.username!=="string"||!Array.isArray(m.roles)||m.roles.some(id=>!validId(id))))throw Error("Unavailable");
   members.push(...batch);
   if(batch.length<1000)break;
   const next=batch[batch.length-1].user.id;
   if(next===after||page===19)throw Error("Unavailable");
   after=next;
  }
  const messages=new Map<string,RawMessage[]>();
  const eligible=channels.filter(c=>publicChannel(c,channels,roles,guild));
  // Bound upstream work; fail closed rather than publish an incomplete permission snapshot.
  if(eligible.length>40)throw Error("Unavailable");
  // Limit concurrent requests while keeping the preview within the client's timeout.
  const readable=eligible.filter(c=>c.type!==2);
  for(let i=0;i<readable.length;i+=3){
   await Promise.all(readable.slice(i,i+3).map(async channel=>{
    const batch=await discord("channels/"+channel.id+"/messages?limit=5") as RawMessage[];
    if(!Array.isArray(batch)||batch.length>5||batch.some(m=>!m.author||!validId(m.author.id)||typeof m.author.username!=="string"))throw Error("Unavailable");
    messages.set(channel.id,batch);
   }));
  }
  const invite=await discord("invites/"+encodeURIComponent(settings.invite)+"?with_counts=true",false) as {guild?:{id?:string};approximate_member_count?:number;approximate_presence_count?:number};
  if(invite.guild?.id!==guild||!Number.isSafeInteger(invite.approximate_member_count)||!Number.isSafeInteger(invite.approximate_presence_count)||invite.approximate_member_count!<0||invite.approximate_presence_count!<0)throw Error("Unavailable");
  const preview=makePreview(roles,channels,members,messages,{members:invite.approximate_member_count!,online:invite.approximate_presence_count!},guild,clock(),[settings.token]);
  const token=settings.token;
  pages.clear();
  history=async(channel,before)=>{
   const batch=await discord("channels/"+channel+"/messages?limit="+historyPageSize+"&before="+before) as RawMessage[];
   if(!Array.isArray(batch)||batch.length>historyPageSize||batch.some(m=>!validId(m.id)||BigInt(m.id)>=BigInt(before)||!validId(m.author?.id)))throw Error("Invalid page");
   const result=makePreview(roles,channels,members,new Map([[channel,batch]]),preview.guild,guild,clock(),[token]);
   return result.categories.flatMap(c=>c.channels).find(c=>c.id===channel)?.messages??[];
  };
  return preview;
 }
 return async (req: Request): Promise<Response>=>{
  const origin=req.headers.get("origin")||"";
  // Already-published clients reject groups larger than 24.
  const params=new URL(req.url).searchParams;
  const directoryOnly=params.get("directory")==="1"&&Array.from(params).length===1;
  const snapshot=()=>{
   if(directoryOnly&&last)return {...last,categories:[]};
   const accept=req.headers.get("Accept");
   if(!last||accept==="application/vnd.clutchvela.history+json")return last;
   const limit=accept==="application/vnd.clutchvela.roster+json"?1000:24;
   // Old clients validate exact keys, including on nested authors.
   const legacyPerson=({name,avatar,bot}:PreviewMessage["author"])=>({name,avatar,bot});
   return {...last,
    groups:last.groups.map(g=>({...g,members:g.members.slice(0,limit).map(legacyPerson)})),
    categories:last.categories.map(c=>({...c,channels:c.channels.map(ch=>({...ch,
     messages:ch.messages.map(m=>{
      const copy={...m,author:legacyPerson(m.author)};
      delete copy.id;
      return copy;
     })
    }))}))
   };
  };
  const cors={"Vary":"Origin, Accept","Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"GET, OPTIONS","Access-Control-Allow-Headers":"authorization, apikey, x-client-info, content-type","X-Content-Type-Options":"nosniff"};
  if(!origin||!settings.origins.includes(origin))return new Response(null,{status:403,headers:{"Vary":"Origin","Cache-Control":"no-store"}});
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
  const channel=params.get("channel"),before=params.get("before");
  const invalid=()=>new Response(null,{status:400,headers:{...cors,"Cache-Control":"no-store"}});
  const canReadHistory=settings.directorySource?settings.directorySource===mirrorSource:settings.guild===mirrorGuild;
  if(!directoryOnly&&params.toString()&&(!canReadHistory||Array.from(params).length!==2||!validId(channel)||!validId(before)))return invalid();
  if(req.method!=="GET")return new Response(null,{status:req.method!=="GET"?405:400,headers:{...cors,"Cache-Control":"no-store"}});
  try{
   if(!last||clock()-saved>=60000){
    if(clock()<retryAt)throw Error("Unavailable");
    if(!pending)pending=load().then(data=>{last=data;saved=clock();return data;}).catch(()=>{retryAt=Math.max(retryAt,clock()+30000);throw Error("Unavailable");}).finally(()=>{pending=null;});
    await pending;
   }
   if(channel&&before){
    // Only the latest approved snapshot can authorize upstream history reads.
    if(!history||!last?.categories.some(c=>c.channels.some(ch=>ch.id===channel)))return invalid();
    const key=channel+":"+before;
    if(!pages.has(key)){
     if(clock()<historyRetry||pages.size>=60)return Response.json({error:"Please retry later"},{status:429,headers:cors});
     pages.set(key,history(channel,before).catch(error=>{pages.delete(key);throw error;}));
    }
    return Response.json(await pages.get(key),{headers:{...cors,"Cache-Control":"no-store"}});
   }
   return Response.json(snapshot(),{headers:{...cors,"Cache-Control":"public, max-age=0, s-maxage=60, stale-while-revalidate=300"}});
  }catch{
   if(!channel&&last&&clock()-saved<=360000)return Response.json(snapshot(),{headers:{...cors,"Cache-Control":"no-store"}});
   return Response.json({error:"Preview unavailable"},{status:503,headers:{...cors,"Cache-Control":"no-store","Retry-After":String(Math.max(1,Math.ceil((retryAt-clock())/1000)))}});
  }
 };
}
