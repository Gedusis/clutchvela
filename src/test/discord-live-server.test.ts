import {describe,it,expect,vi} from "vitest";
import {makePreview,publicChannel} from "../../supabase/functions/discord-preview/model";
import type {Role,Channel,Member,RawMessage} from "../../supabase/functions/discord-preview/model";
import {createPreviewHandler} from "../../supabase/functions/discord-preview/handler";
import {isDiscordPreview} from "../../supabase/functions/discord-preview/schema";
import {mirrorChannels,mirrorSource,previewConfig} from "../../supabase/functions/discord-preview/config";
const guild="100", origin="https://clutchvela.com";
const roles: Role[]=[{id:guild,name:"@everyone",permissions:"66560",position:0,hoist:false,color:0},{id:"200",name:"Support Staff",permissions:"0",position:3,hoist:true,color:0xff5555},{id:"201",name:"Boosters",permissions:"0",position:2,hoist:true,color:0x55ff55},{id:"202",name:"Verified Customers",permissions:"0",position:1,hoist:true,color:0}];
const channel: Channel={id:"300",name:"welcome",type:0,position:0,nsfw:false,permission_overwrites:[]};
const member=(id: string,name: string,groups: string[]): Member=>({user:{id,username:name},roles:groups});
const members=[member("400","Staff",["200","201"]),member("401","Customer",["202"]),member("402","Other",[]),member("403","Mixed",["200","202"])];
const message=(id: string,content="Welcome"): RawMessage=>({author:members.find(m=>m.user.id===id)!.user,content,timestamp:"2026-12-01T10:00:00.000Z"});
const req=(method="GET",requestOrigin=origin,path="")=>new Request("https://example.supabase.co/functions/v1/discord-preview"+path,{method,headers:{Origin:requestOrigin}});
function mockDiscord(){return vi.fn(async (url: string|URL|Request)=>{const path=String(url);return Response.json(path.includes("/roles")?roles:path.includes("/channels")&&!path.includes("/messages")?[channel]:path.includes("/members?")?members:path.includes("/messages")?[message("400")]:{guild:{id:guild},approximate_member_count:197,approximate_presence_count:22});});}
describe("Discord preview permission and privacy boundary",()=>{
 it("requires known everyone permissions, public names and readable channel types",()=>{
  expect(publicChannel(channel,[channel],roles,guild)).toBe(true);
  for(const patch of [{nsfw:true},{nsfw:undefined},{name:"support-ticket"},{name:"coach-chat"},{type:1},{permission_overwrites:undefined},{parent_id:"missing"}])expect(publicChannel({...channel,...patch},[channel],roles,guild)).toBe(false);
  expect(publicChannel(channel,[channel],[],guild)).toBe(false);
  expect(publicChannel(channel,[channel],[{...roles[0],permissions:"invalid"}],guild)).toBe(false);
 });
 it("applies base, category and child overwrites conservatively without role escalation",()=>{
  const category:Channel={...channel,id:"301",type:4,name:"Public",permission_overwrites:[{id:guild,type:0,deny:"1024",allow:"0"}]};
  const child={...channel,parent_id:"301",permission_overwrites:[{id:guild,type:0,deny:"0",allow:"1024"}]};
  expect(publicChannel(child,[category,child],roles,guild)).toBe(false);
  expect(publicChannel({...channel,permission_overwrites:[{id:guild,type:0,deny:"65536",allow:"0"}]},[channel],roles,guild)).toBe(false);
  expect(publicChannel({...channel,permission_overwrites:[{id:"200",type:0,deny:"0",allow:"66560"}]},[channel],[{...roles[0],permissions:"0"}],guild)).toBe(false);
  expect(publicChannel({...channel,permission_overwrites:[{id:guild,type:0,deny:"0",allow:"66560"}]},[channel],[{...roles[0],permissions:"0"}],guild)).toBe(true);
 });
 it("never allows include overrides to bypass privacy",()=>{
  previewConfig.includeChannelIds.push(channel.id);
  try{expect(publicChannel({...channel,name:"private-admin"},[channel],roles,guild)).toBe(false);}finally{previewConfig.includeChannelIds.length=0;}
 });
 it("groups only highest staff role, anonymizes customers and filters messages/mentions",()=>{
  const raw=message("400","Hi <@401> <@400> <@&202> <#300> <#999> test@example.com 192.168.1.1");
  raw.attachments=[{url:"https://evil.example/file.html",content_type:"text/html"}];
  const result=makePreview(roles,[channel],members,new Map([[channel.id,[raw,message("401"),message("402"),message("403")]]]),{members:197,online:22},guild,Date.now());
  expect(result.groups.map(g=>[g.name,g.count])).toEqual([["Support Staff",1]]);
  expect(result.customersCount).toBe(2);
  expect(result.categories[0].channels[0].messages).toHaveLength(1);
  expect(result.categories[0].channels[0].messages[0].content).toBe("Hi @member @Staff @community #welcome #channel [email] [address]");
  expect(result.categories[0].channels[0].messages[0].image).toBeNull();
  expect(JSON.stringify(result)).not.toMatch(/Customer|Mixed|Other/);
  expect(isDiscordPreview(result)).toBe(true);
  expect(isDiscordPreview({...result,token:"unexpected"})).toBe(false);
  expect(isDiscordPreview({...result,groups:[{...result.groups[0],members:[{name:"Someone",avatar:null,bot:false,id:"400"}]}]})).toBe(false);
 });
 it("allows bots/webhooks only from included channels and retains safe embed/reaction data",()=>{
  const bot={...message("402"),author:{id:"450",username:"ClutchVela Services",bot:true},embeds:[{title:"Hello",description:"Public",color:0xff0000,fields:[{name:"Info",value:"Details"}]}],attachments:[{url:"https://cdn.discordapp.com/attachments/300/450/preview.png",content_type:"image/png"}],reactions:[{emoji:{name:"✅"},count:420}]};
  const result=makePreview(roles,[channel],members,new Map([[channel.id,[bot]]]),{members:197,online:22},guild,Date.now());
  expect(result.categories[0].channels[0].messages[0]).toMatchObject({author:{bot:true},reactions:[{emoji:"✅",count:420}],embeds:[{title:"Hello"}],image:expect.stringContaining("cdn.discordapp.com")});
 });
});
describe("Discord preview HTTP/cache",()=>{
 it("deduplicates requests, caches for 60s, uses stale data on 5xx and bounds stale age",async()=>{
  let now=Date.now();const upstream=mockDiscord();const handler=createPreviewHandler({token:crypto.randomUUID(),guild,invite:"invite",origins:[origin]},upstream,()=>now);
  const [a,b]=await Promise.all([handler(req()),handler(req())]);expect(a.status).toBe(200);expect(await a.json()).toEqual(await b.json());expect(upstream).toHaveBeenCalledTimes(5);
  expect((await handler(req())).headers.get("Cache-Control")).toContain("s-maxage=60");expect(upstream).toHaveBeenCalledTimes(5);
  now+=61000;upstream.mockImplementation(async()=>new Response(null,{status:500}));
  const stale=await handler(req());expect(stale.status).toBe(200);expect(stale.headers.get("Cache-Control")).toBe("no-store");
  now+=400000;expect((await handler(req())).status).toBe(503);
 });
 it("honors 429 cooldown without retry loops and never exposes a secret or logs",async()=>{
  const token=crypto.randomUUID(),upstream=vi.fn(async()=>Response.json({retry_after:120,details:token},{status:429,headers:{"Retry-After":"120"}}));
  const log=vi.spyOn(console,"log"),error=vi.spyOn(console,"error");
  try{const handler=createPreviewHandler({token,guild,invite:"invite",origins:[origin]},upstream);const response=await handler(req());expect(response.status).toBe(503);expect(Number(response.headers.get("Retry-After"))).toBeGreaterThanOrEqual(119);expect(await response.text()).not.toContain(token);await handler(req());expect(upstream).toHaveBeenCalledTimes(1);expect(log).not.toHaveBeenCalled();expect(error).not.toHaveBeenCalled();}finally{log.mockRestore();error.mockRestore();}
 });
 it("rejects unknown origins, input and methods without contacting Discord",async()=>{
  const upstream=mockDiscord(),handler=createPreviewHandler({origins:[origin]},upstream);
  expect((await handler(req("GET","https://evil.example"))).status).toBe(403);
  expect((await handler(req("POST"))).status).toBe(405);
  expect((await handler(req("GET",origin,"?channel=private"))).status).toBe(400);
  expect((await handler(req("OPTIONS"))).status).toBe(204);
  expect(upstream).not.toHaveBeenCalled();
 });
 it("redacts the configured credential from upstream content",async()=>{
  const value=crypto.randomUUID();const result=makePreview(roles,[channel],members,new Map([[channel.id,[message("400",value)]]]),{members:197,online:22},guild,Date.now(),[value]);
  expect(JSON.stringify(result)).not.toContain(value);
 });
});

it("counts the server's mixed roles without publishing identities or unlocking posts",()=>{
 const team=["Owner","Co-Owner","EloKing","Support Staff"].map((name,i)=>({...roles[1],name,id:String(i+500),hoist:false}));
 const mixed=member("403","Hidden",["202",...team.map(r=>r.id)]);
 const result=makePreview([roles[0],roles[3],...team],[channel],[mixed],new Map([[channel.id,[message("403","Hidden")]]]),{members:1,online:1},guild,Date.now());
 expect(result.groups.map(g=>[g.name,g.count,g.members])).toEqual(team.map(r=>[r.name,1,[]]));
 expect(JSON.stringify(result)).not.toContain("Hidden");
 expect(result.categories[0].channels[0].messages).toEqual([]);
 expect(isDiscordPreview(result)).toBe(true);
});

it("shows consenting members in the directory only, without giving them post access",()=>{
 const opt={...roles[1],id:"888",name:"Website Preview",hoist:false};
 const opted=member("403","Visible",["888","202","200"]);
 const build=(list:Role[])=>makePreview(list,[channel],[opted,member("401","Hidden",["202"]),member("402","Guest",["888","202"])],new Map([[channel.id,[message("403","private text")]]]),{members:3,online:1},guild,Date.now());
 const result=build([...roles,opt]);
 expect(isDiscordPreview(result)).toBe(true);
 expect(result.groups.map(g=>[g.name,g.count,g.members[0].name])).toEqual([["Support Staff",1,"Visible"],["Community members",1,"Guest"]]);
 expect(JSON.stringify(result)).not.toMatch(/Hidden|private text/);
 expect(JSON.stringify(build(roles))).not.toMatch(/Visible|Guest/);
 expect(JSON.stringify(build([...roles,opt,{...opt,id:"889"}]))).not.toMatch(/Visible|Guest/);
});

it("lists the exact guild's Customer roster once without publishing unapproved channels",async()=>{
 const server="1300551510991700118";
 const localRoles=[{...roles[0],id:server},roles[1],{...roles[3],name:"Customer",hoist:true}];
 const people=Array.from({length:160},(_,i)=>member(String(500+i),"Player"+i,["202"]));
 people[0].roles.push("200");
 const users=[...people,member("777","Unrelated",[])];
 const build=(id:string,list:Role[])=>makePreview(list,[],users,new Map(),{members:161,online:3},id,Date.now());
 const r=build(server,localRoles);
 expect(r.groups.map(g=>[g.name,g.members.length])).toEqual([["Support Staff",1],["Customer",159]]);
 expect(isDiscordPreview(r)).toBe(true);
 expect(JSON.stringify(r)).not.toContain("Unrelated");
 expect(JSON.stringify(build(guild,localRoles))).not.toContain("Player");
 expect(JSON.stringify(build(server,[...localRoles,{...localRoles[2],id:"999"}]))).not.toContain("Player");
 const request=async(url:string|URL|Request)=>{
  const path=String(url);
  return Response.json(path.includes("/roles")?localRoles:path.endsWith("/channels")?[channel]:path.includes("/members?")?users:path.includes("/messages")?[{...message("401"),author:people[0].user}]:{guild:{id:server},approximate_member_count:161,approximate_presence_count:3});
 };
 const handler=createPreviewHandler({token:crypto.randomUUID(),guild:server,invite:"invite",origins:[origin]},request);
 const legacy=await (await handler(req())).json();
 expect(legacy.groups[1].members).toHaveLength(24);
 const current=req();
 current.headers.set("Accept","application/vnd.clutchvela.roster+json");
 const full=await (await handler(current)).json();
 expect(full.groups[1].members).toHaveLength(159);
 expect(full.categories).toEqual([]);
});

it("mirrors only approved channel/category pairs, including feedback from customers",async()=>{
 const server="1300551510991700118";
 const parent={...channel,type:4,id:"310",name:"🛒 Valorant Order"};
 const feedback={...channel,id:"1300553827514060820",parent_id:parent.id,name:"🔥 ┋ feedback"};
 const info={...parent,id:"311",name:"📢 Server Information"};
 const faq={...channel,id:mirrorChannels.faq[1],name:"🔺 ┋ faq",parent_id:info.id};
 const directory=[parent,feedback,info,faq];
 const allowed=(c:Channel,all=directory)=>publicChannel(c,all,roles,server);
 expect(allowed(feedback)).toBe(true);
 expect(allowed(faq)).toBe(true);
 expect(allowed({...faq,id:"312"})).toBe(false);
 expect(allowed({...feedback,id:"600"})).toBe(false);
 expect(allowed({...feedback,parent_id:info.id})).toBe(false);
 expect(allowed({...faq,nsfw:true})).toBe(false);
 expect(allowed({...faq,type:11})).toBe(false);
 expect(allowed({...faq,name:"ticket-for-order"})).toBe(false);
 expect(allowed(faq,[...directory,{...faq,id:"999"}])).toBe(false);
 const hidden={...faq,id:"322",name:"staff"};
 const calls:string[]=[];
 const request=async(url:string|URL|Request)=>{
  const path=String(url);calls.push(path);
  if(path.includes("/"+faq.id+"/messages"))return new Response(null,{status:403});
  return Response.json(path.endsWith("/roles")?roles:path.endsWith("/channels")?[...directory,hidden]:path.includes("/members?")?members:path.includes("/messages")?[message("401","Thanks! info@example.com")]:{guild:{id:server},approximate_member_count:161,approximate_presence_count:3});
 };
 const handler=createPreviewHandler({token:crypto.randomUUID(),guild:server,invite:"invite",origins:[origin]},request);
 const result=await (await handler(req())).json();
 expect(result.categories[0].channels[0].messages[0].content).toBe("Thanks! [email]");
 expect(result.categories[1].channels[0].messages).toEqual([]);
 expect(calls.some(p=>p.includes("/322/messages"))).toBe(false);
});

it("uses the highest colored role independently from the displayed group",()=>{
 const team=[{...roles[1],name:"Support Staff"},{...roles[2],name:"Co-Owner",position:5,hoist:false,color:0xff9900}];
 const data=makePreview(team,[],[member("400","Staff",["200","201"])],new Map(),{members:1,online:1},"1300551510991700118",Date.now());
 expect(data.groups[0].name).toBe("Support Staff");
 expect(data.groups[0].members[0].color).toBe("#ff9900");
});
it("paginates only approved channels and leaves the latest snapshot intact",async()=>{
 const server="1300551510991700118";
 const info={...channel,id:"310",type:4,name:"Server Information"};
 const faq={...channel,id:mirrorChannels.faq[1],parent_id:"310",name:"faq"};
 const request=vi.fn(async(url:string|URL|Request)=>{
  const path=String(url);
  if(path.includes("/messages"))return Response.json([{...message("401"),id:path.includes("before=500")?"499":"500"}]);
  return Response.json(path.endsWith("/roles")?roles:path.endsWith("/channels")?[info,faq]:path.includes("/members?")?members:{guild:{id:server},approximate_member_count:4,approximate_presence_count:2});
 });
 const handler=createPreviewHandler({token:crypto.randomUUID(),guild:server,invite:"invite",origins:[origin]},request);
 const page=(id:string)=>handler(req("GET",origin,"?channel="+id+"&before=500"));
 expect((await page("321")).status).toBe(400);
 expect((await (await page(faq.id)).json())[0].id).toBe("499");
 const current=req();current.headers.set("Accept","application/vnd.clutchvela.history+json");
 expect((await (await handler(current)).json()).categories[0].channels[0].messages[0].id).toBe("500");
 expect((await (await handler(req())).json()).categories[0].channels[0].messages[0].id).toBeUndefined();
 expect(request.mock.calls.some(([url])=>String(url).includes("/321/messages"))).toBe(false);
});

it("only relays public names and avatar images in directory mode",async()=>{
 const data=makePreview(roles,[channel],members,new Map([["300",[message("400","Do not relay")]]]),{members:200,online:20},guild,Date.now());
 data.groups[0].members[0].avatar="https://cdn.discordapp.com/attachments/1/2/photo.png";
 const request=vi.fn(async()=>Response.json(data));
 const source="https://abcdefghijklmnopqrst.supabase.co";
 const handle=createPreviewHandler({directorySource:source,origins:[origin]},request);
 const response=await handle(req("GET",origin,"?directory=1"));
 expect(response.status).toBe(200);
 const directory=await response.json();
 expect(isDiscordPreview(directory)).toBe(true);
 expect(directory.categories).toEqual([]);
 expect(directory.groups[0].members[0].avatar).toBeNull();
 expect(directory.groups[0].members).toHaveLength(data.groups[0].members.length);
 expect(JSON.stringify(directory)).not.toMatch(/Do not relay|attachments/);
 expect((await handle(req("GET",origin,"?channel=300&before=999"))).status).toBe(400);
 expect((await handle(req("GET",origin+".invalid"))).status).toBe(403);
 expect(request).toHaveBeenCalledTimes(1);
});
it("rejects untrusted directory sources and malformed upstream content",async()=>{
 const request=vi.fn(async()=>Response.json({groups:[],secret:"never relay"}));
 for(const directorySource of ["https://example.invalid","https://abcdefghijklmnopqrst.supabase.co"]){
  const handle=createPreviewHandler({directorySource,origins:[origin]},request);
  const response=await handle(req());
  expect(response.status).toBe(503);
  expect(await response.text()).not.toContain("never relay");
 }
 expect(request).toHaveBeenCalledTimes(1);
});

it("relays original posts and older messages only for approved channels in the current snapshot",async()=>{
 const data=makePreview(roles,[channel],members,new Map([["300",[message("400","EloKings welcome")]]]),{members:200,online:20},guild,Date.now());
 const post={...data.categories[0].channels[0].messages[0],id:"500"};
 const feedback={id:mirrorChannels.feedback[1],name:"🔥┋feedback",kind:"text" as const,messages:[post]};
 data.categories=[
  {name:"🛒 Valorant Order",channels:[feedback,{...feedback,id:"123",name:"staff-ticket"}]},
  {name:"Server Information",channels:[{...feedback,id:"124",name:"faq"},{...feedback,id:mirrorChannels.verify[1],name:"verify"}]}
 ];
 const older={...post,id:"499"};
 const request=vi.fn(async(url:string|URL|Request,init?:RequestInit)=>{
  expect(new Headers(init?.headers).get("authorization")).toBeNull();
  return Response.json(String(url).includes("before=")?[older]:data);
 });
 const handle=createPreviewHandler({directorySource:mirrorSource,origins:[origin]},request);
 const current=req();
 current.headers.set("Accept","application/vnd.clutchvela.history+json");
 current.headers.set("Authorization","Bearer ignored");
 expect((await (await handle(current)).json()).categories).toEqual([{name:"🛒 Valorant Order",channels:[feedback]}]);
 expect((await (await handle(req("GET",origin,"?directory=1"))).json()).categories).toEqual([]);
 const page=(id:string)=>handle(req("GET",origin,"?channel="+id+"&before=500"));
 for(const id of ["123","124",mirrorChannels.verify[1],mirrorChannels.welcome[1],feedback.id+"&directory=1"])expect((await page(id)).status).toBe(400);
 expect(await (await page(feedback.id)).json()).toEqual([older]);
 expect(await (await page(feedback.id)).json()).toEqual([older]);
 expect(request.mock.calls.map(([url])=>String(url))).toEqual([mirrorSource+"/functions/v1/discord-preview",mirrorSource+"/functions/v1/discord-preview?channel="+feedback.id+"&before=500"]);
 const other=createPreviewHandler({directorySource:"https://abcdefghijklmnopqrst.supabase.co",origins:[origin]},request);
 expect((await (await other(current)).json()).categories).toEqual([]);
});

it("rejects ambiguous channels, invalid history and previously cached pages after a channel disappears",async()=>{
 let time=Date.now();
 const data=makePreview(roles,[channel],members,new Map([["300",[message("400")]]]),{members:3,online:1},guild,time);
 const post={...data.categories[0].channels[0].messages[0],id:"499"};
 const faq={id:mirrorChannels.faq[1],name:"faq",kind:"text" as const,messages:[post]};
 data.categories=[{name:"Server Information",channels:[faq]}];
 let page:unknown=[];
 const request=vi.fn(async(url:string|URL|Request)=>Response.json(String(url).includes("before=")?page:data));
 const handle=createPreviewHandler({directorySource:mirrorSource,origins:[origin]},request,()=>time);
 const history=()=>handle(req("GET",origin,"?channel="+faq.id+"&before=500"));
 for(const invalid of [[{...post,id:"500"}],[{...post,extra:"unexpected"}],Array(26).fill(post),{error:"upstream"}]){
  page=invalid;
  expect((await history()).status).toBe(503);
 }
 page=[post];
 expect(await (await history()).json()).toEqual([post]);
 time+=61000;
 data.categories[0].channels.push({...faq,id:"321"});
 expect((await history()).status).toBe(400);
 expect((await (await handle(req())).json()).categories).toEqual([]);
});
