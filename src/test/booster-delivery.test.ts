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
  handlers.notificationclick({notification:{close:vi.fn(),data:{path}},waitUntil:vi.fn()});
  expect(openWindow).toHaveBeenCalledWith("https://example.invalid"+path);
  expect(safePath(path+"?leak=true")).toBe("/dashboard");
});
