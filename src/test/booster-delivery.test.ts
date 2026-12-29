import { readFileSync } from "node:fs";
import { expect,it,vi } from "vitest";
import { edgeHandler } from "../../supabase/tests/edge-handler.mjs";
import { discordNotice,exchangeDiscord } from "../../supabase/functions/_shared/boosterAlerts";
import { safePath } from "@/hooks/useAdminAlerts";

const id="11111111-2222-3333-4444-555555555555";
const path="/boosters#offer-"+id;
const endpoint="https://web.push.apple.com/test";
const job={job:id,order_id:id,token:"lease",kind:"boostAvailable",game:"cs2",region:"EU",endpoint:null,
  auth_key:"auth",p256dh:"key",discord_id:"123456789012345678",message:"private",email:"private"};
const request=()=>new Request("https://example.invalid",{
  method:"POST",headers:{authorization:"Bearer test."+btoa(JSON.stringify({role:"service_role"}))+".test"},
});

function selfTest(target:string) {
  const rpc=vi.fn(async()=>({data:target}));
  const discord=vi.fn<typeof fetch>().mockImplementation(async url=>{
    if(String(url).endsWith("/token"))return Response.json({access_token:"temporary"});
    if(String(url).endsWith("/users/@me"))return Response.json({id:job.discord_id});
    return Response.json({id:"234567890123456789"});
  });
  const db={auth:{getUser:async()=>({data:{user:{id:"actor"}}})},rpc};
  const handler=edgeHandler("booster-discord",null,db,{},discord);
  const call=(body:unknown)=>handler(new Request("https://example.invalid",{
    method:"POST",headers:{authorization:"Bearer session"},body:JSON.stringify(body),
  }));
  return {call,discord,rpc};
}

it("sends a fixed private admin test to the identity returned by Discord without linking or creating orders",async()=>{
  const {call,discord,rpc}=selfTest("admin");
  const result=await call({action:"adminTest",code:"one-time",verifier:"s".repeat(64)});
  expect(await result.json()).toEqual({status:"sent"});
  expect(rpc).toHaveBeenCalledExactlyOnceWith("discord_test_target",{_actor:"actor",_action:"adminTest"});
  expect(discord).toHaveBeenCalledTimes(4);
  expect(JSON.parse(String(discord.mock.calls[2][1]?.body))).toEqual({recipient_id:job.discord_id});
  const message=JSON.parse(String(discord.mock.calls[3][1]?.body));
  expect(message.content).toContain("Test notification");
  expect(message.components).toBeUndefined();
  expect(message.allowed_mentions.parse).toEqual([]);
});

it("uses the stored booster recipient and reports a closed DM without posting to a server",async()=>{
  const {call,discord}=selfTest(job.discord_id);
  discord.mockResolvedValueOnce(Response.json({id:"234567890123456789"})).mockResolvedValueOnce(new Response(null,{status:403}));
  expect(await (await call({action:"boosterTest"})).json()).toEqual({status:"expired"});
  expect(JSON.parse(String(discord.mock.calls[0][1]?.body))).toEqual({recipient_id:job.discord_id});
  expect(discord).toHaveBeenCalledTimes(2);
});

it("rejects supplied Discord recipients, missing access, unlinked accounts and repeats without sending",async()=>{
  for(const mode of ["denied","unlinked","limited"]) {
    const {call,discord}=selfTest(mode);
    expect((await call({action:"boosterTest",discord_id:job.discord_id})).status).toBe(400);
    expect((await call({action:"adminTest",message:"other"})).status).toBe(400);
    const result=await call({action:"boosterTest"});
    if(mode==="denied") expect(result.status).toBe(403);
    else expect(await result.json()).toEqual({status:mode});
    expect(discord).not.toHaveBeenCalled();
  }
});
it("routes a private Discord DM with a safe link, without order contents or mentions",async()=>{
  const send=vi.fn<typeof fetch>().mockImplementation(async()=>Response.json({id:"234567890123456789"}));
  expect(await discordNotice(job,"bot","https://example.invalid",send)).toBe("sent");
  const calls=send.mock.calls;
  expect(calls[0][0]).toBe("https://discord.com/api/v10/users/@me/channels");
  expect(JSON.parse(String(calls[0][1].body))).toEqual({recipient_id:job.discord_id});
  const body=JSON.parse(String(calls[1][1].body));
  expect(body.allowed_mentions.parse).toEqual([]);
  expect(body.components[0].components[0].url).toBe("https://example.invalid"+path);
  expect(body.content).toContain("CS2 · EU");
  expect(JSON.stringify(body)).not.toContain("private");
  expect(body.enforce_nonce).toBe(true);
  expect(await discordNotice({...job,order_id:"//external.invalid"},"bot","https://example.invalid",send)).toBe("invalid");
  expect(send).toHaveBeenCalledTimes(2);
  expect(await discordNotice(job,"bot","https://example.invalid",async()=>new Response(null,{status:429}))).toBe("retry");
});

it("resolves Discord identity from the OAuth grant and never accepts a caller's ID",async()=>{
  const verifier="a".repeat(64);
  const api=vi.fn<typeof fetch>().mockImplementation(async url=>String(url).endsWith("/token")
    ?Response.json({access_token:"short-lived"}):Response.json({id:job.discord_id}));
  await expect(exchangeDiscord("grant",verifier,"app","https://example.invalid/boosters",api)).resolves.toEqual(job.discord_id);
  expect(String(api.mock.calls[0][1].body)).toContain("code_verifier="+verifier);
  expect(api.mock.calls[1][1].headers).toEqual({Authorization:"Bearer short-lived"});
  await expect(exchangeDiscord("grant","bad","app","https://example.invalid/boosters",api)).rejects.toThrow();
  expect(api).toHaveBeenCalledTimes(2);
});

it("sends a private overdue reminder linked to the order without customer details",async()=>{
  const send=vi.fn<typeof fetch>().mockImplementation(async()=>Response.json({id:job.discord_id}));
  expect(await discordNotice({...job,kind:"boostOverdue"},"test","https://example.invalid",send)).toBe("sent");
  const body=JSON.parse(String(send.mock.calls[1][1]?.body));
  expect(body.content).toContain("Order overdue");
  expect(JSON.stringify(body)).not.toContain("private");
  expect(body.components[0].components[0].url).toBe("https://example.invalid/orders/"+id);
});

it("keeps phone previews private and removes expired devices without touching admin jobs",async()=>{
  const rpc=vi.fn(async(name:string)=>({data:name==="claim_booster_alerts"?[{...job,endpoint,discord_id:null}]:[]}));
  const generateRequestDetails=vi.fn(()=>({body:"encrypted",headers:{}}));
  const send=vi.fn(async()=>new Response(null,{status:410}));
  const handle=edgeHandler("notification-email",null,{rpc},{"npm:web-push@3.6.7":{default:{generateRequestDetails}}},send);
  expect((await handle(request())).status).toBe(200);
  expect(generateRequestDetails).toHaveBeenCalledWith({endpoint,keys:{auth:"auth",p256dh:"key"}},
    JSON.stringify({id,path,kind:"boostAvailable"}),expect.objectContaining({TTL:120}));
  expect(rpc).toHaveBeenCalledWith("finish_booster_alert",{_token:"lease",_expired:true});
  expect(safePath(path)).toBe(path);
  const showNotification=vi.fn(),openWindow=vi.fn();
  const handlers:Record<string,(event:unknown)=>void>={};
  new Function("self",readFileSync("public/notifications-sw.js","utf8"))({
    registration:{showNotification},clients:{openWindow},navigator:{language:"en"},
    location:{origin:"https://example.invalid"},addEventListener:(key:string,fn:()=>void)=>{handlers[key]=fn;},
  });
  handlers.push({data:{json:()=>({id,path,kind:"boostAvailable",message:"private"})},waitUntil:vi.fn()});
  expect(showNotification).toHaveBeenCalledWith("ClutchVela",expect.objectContaining({body:"A new order is available.",data:{path}}));
  handlers.push({data:{json:()=>({id,path:"/orders/"+id,kind:"boostOverdue"})},waitUntil:vi.fn()});
  expect(showNotification).toHaveBeenLastCalledWith("ClutchVela",expect.objectContaining({body:expect.stringMatching(/Order overdue/),data:{path:"/orders/"+id}}));
  handlers.notificationclick({notification:{close:vi.fn(),data:{path}},waitUntil:vi.fn()});
  expect(openWindow).toHaveBeenCalledWith("https://example.invalid"+path);
  expect(safePath(path+"?leak=true")).toBe("/dashboard");
});
