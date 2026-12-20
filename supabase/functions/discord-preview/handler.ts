import {makePreview, publicChannel} from "./model.ts";
import type {Role, Channel, Member, RawMessage} from "./model.ts";
import type {DiscordPreview} from "./schema.ts";
interface Settings { token?: string; guild?: string; invite?: string; origins: string[] }
const validId=(x: unknown): x is string=>typeof x==="string"&&/^\d{1,20}$/.test(x);
/** One cache/in-flight request per edge isolate. No credentials in DTOs or error responses. */
export function createPreviewHandler(settings: Settings, request: typeof fetch=fetch, clock: ()=>number=Date.now) {
 let last: DiscordPreview|null=null, saved=0, retryAt=0, pending: Promise<DiscordPreview>|null=null;
 async function discord(path: string, authorized=true): Promise<unknown> {
  const response=await request("https://discord.com/api/v10/"+path,{headers:authorized?{Authorization:"Bot "+settings.token}:{},redirect:"error",signal:AbortSignal.timeout(6000)});
  if(!response.ok){
   if((response.status===403||response.status===404)&&path.endsWith("/messages?limit=5"))return [];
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
 async function load(): Promise<DiscordPreview> {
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
    if(!Array.isArray(batch)||batch.some(m=>!m.author||!validId(m.author.id)||typeof m.author.username!=="string"))throw Error("Unavailable");
    messages.set(channel.id,batch);
   }));
  }
  const invite=await discord("invites/"+encodeURIComponent(settings.invite)+"?with_counts=true",false) as {guild?:{id?:string};approximate_member_count?:number;approximate_presence_count?:number};
  if(invite.guild?.id!==guild||!Number.isSafeInteger(invite.approximate_member_count)||!Number.isSafeInteger(invite.approximate_presence_count)||invite.approximate_member_count!<0||invite.approximate_presence_count!<0)throw Error("Unavailable");
  return makePreview(roles,channels,members,messages,{members:invite.approximate_member_count!,online:invite.approximate_presence_count!},guild,clock(),[settings.token]);
 }
 return async (req: Request): Promise<Response>=>{
  const origin=req.headers.get("origin")||"";
  // Already-published clients reject groups larger than 24.
  const snapshot=()=>{
   if(!last||req.headers.get("Accept")==="application/vnd.clutchvela.roster+json")return last;
   return {...last,groups:last.groups.map(g=>({...g,members:g.members.slice(0,24)}))};
  };
  const cors={"Vary":"Origin, Accept","Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"GET, OPTIONS","Access-Control-Allow-Headers":"authorization, apikey, x-client-info, content-type","X-Content-Type-Options":"nosniff"};
  if(!origin||!settings.origins.includes(origin))return new Response(null,{status:403,headers:{"Vary":"Origin","Cache-Control":"no-store"}});
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
  if(req.method!=="GET"||new URL(req.url).search)return new Response(null,{status:req.method!=="GET"?405:400,headers:{...cors,"Cache-Control":"no-store"}});
  try{
   if(!last||clock()-saved>=60000){
    if(clock()<retryAt)throw Error("Unavailable");
    if(!pending)pending=load().then(data=>{last=data;saved=clock();return data;}).catch(()=>{retryAt=Math.max(retryAt,clock()+30000);throw Error("Unavailable");}).finally(()=>{pending=null;});
    await pending;
   }
   return Response.json(snapshot(),{headers:{...cors,"Cache-Control":"public, max-age=0, s-maxage=60, stale-while-revalidate=300"}});
  }catch{
   if(last&&clock()-saved<=360000)return Response.json(snapshot(),{headers:{...cors,"Cache-Control":"no-store"}});
   return Response.json({error:"Preview unavailable"},{status:503,headers:{...cors,"Cache-Control":"no-store","Retry-After":String(Math.max(1,Math.ceil((retryAt-clock())/1000)))}});
  }
 };
}
