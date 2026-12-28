import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { edgeHandler } from "../../supabase/tests/edge-handler.mjs";
import { paymentAlert } from "../../supabase/functions/_shared/paymentAlerts";
import { safePath } from "@/hooks/useAdminAlerts";

const id="11111111-2222-3333-4444-555555555555";
const ticket="/admin/support?ticket="+id;
const chat="/orders/"+id+"#order-chat";
const endpoint="https://web.push.apple.com/test";
const request=()=>new Request("https://example.invalid",{
  method:"POST",headers:{authorization:"Bearer test."+btoa(JSON.stringify({role:"service_role"}))+".test"},
});

it("sends a generic support email and push with a direct route and discards a revoked phone subscription",async()=>{
  const job={notice:id,token:"lease",endpoint,p256dh:"key",auth_key:"secret",path:ticket};
  const rpc=vi.fn(async(name:string)=>{
    if(name==="claim_admin_push")return {data:[job,{...job,endpoint:"https://example.invalid/private"}]};
    if(name==="claim_notification_emails")return {data:[{kind:"adminSupport",path:ticket,lease:"email",notification_id:id,recipient:"admin@example.invalid"}]};
    return {};
  });
  const generateRequestDetails=vi.fn(()=>({body:"encrypted",headers:{}}));
  const deliver=vi.fn(async(url:string,options:RequestInit)=>{
    if(url===endpoint)return new Response(null,{status:410});
    return Response.json({id:"sent"});
  });
  const handler=edgeHandler("notification-email",null,{rpc},{"npm:web-push@3.6.7":{default:{generateRequestDetails}}},deliver);
  const response=await handler(request());
  expect(response.status).toBe(200);
  expect(generateRequestDetails).toHaveBeenCalledExactlyOnceWith(
    {endpoint,keys:{auth:"secret",p256dh:"key"}},JSON.stringify({id,path:ticket}),expect.anything());
  expect(deliver).toHaveBeenCalledTimes(2);
  expect(deliver).toHaveBeenCalledWith(endpoint,expect.objectContaining({body:"encrypted",redirect:"error"}));
  const mail=JSON.parse(String(deliver.mock.calls[1][1].body));
  expect(mail.text).toContain("https://example.invalid"+ticket);
  expect(mail.subject).toMatch(/support request needs a reply/);
  expect(rpc).toHaveBeenCalledWith("finish_admin_push",{_token:"lease",_expired:true});
  expect(rpc).toHaveBeenCalledWith("finish_notification_email",{_id:id,_lease:"email",_provider:"sent"});
});

it("keeps phone previews private and restricts inbox and push links to recognized routes",async()=>{
  const showNotification=vi.fn(),openWindow=vi.fn();
  const handlers:Record<string,(event:unknown)=>void>={};
  new Function("self",readFileSync("public/notifications-sw.js","utf8"))({
    registration:{showNotification},clients:{openWindow},navigator:{language:"en"},
    location:{origin:"https://example.invalid"},addEventListener:(key:string,fn:()=>void)=>{handlers[key]=fn;},
  });
  for (const path of [ticket,chat,"//example.org","/admin/support?ticket="+id+"&next=bad"]) {
    const valid=path===ticket || path===chat;
    handlers.push({data:{json:()=>({id,path,message:"private text"})},waitUntil:vi.fn()});
    handlers.notificationclick({notification:{close:vi.fn(),data:{path}},waitUntil:vi.fn()});
    expect(safePath(path)).toBe(valid?path:"/dashboard");
    expect(openWindow).toHaveBeenLastCalledWith("https://example.invalid"+safePath(path));
  }
  const path="/admin#notifications";
  handlers.push({data:{json:()=>({id,path,kind:"siteUp",message:"private text"})},waitUntil:vi.fn()});
  expect(showNotification).toHaveBeenLastCalledWith("ClutchVela",expect.objectContaining({body:"The website is responding again.",data:{path}}));
  expect(showNotification).toHaveBeenCalledTimes(3);
  expect(JSON.stringify(showNotification.mock.calls)).not.toContain("private text");
});

it("only reports failed payments from authenticated events for this Stripe account",async()=>{
  const rpc=vi.fn().mockResolvedValue({});
  const webhook=edgeHandler("stripe-webhook",class {
    webhooks={constructEventAsync:(raw:string,signature:string)=>{
      if(signature!=="verified")throw Error();
      return JSON.parse(raw);
    }};
  },{rpc},{"../_shared/paymentAlerts.ts":{paymentAlert}});
  const send=(sig:string,livemode=false)=>webhook(new Request("https://example.invalid",{
    method:"POST",headers:{"stripe-signature":sig},
    body:JSON.stringify({id:"evt_fixture",livemode,type:"payment_intent.payment_failed",data:{object:{}}}),
  }));
  expect((await send("bad")).status).toBe(400);
  expect((await send("verified",true)).status).toBe(400);
  expect(rpc).not.toHaveBeenCalled();
  expect((await send("verified")).status).toBe(200);
  expect(rpc).toHaveBeenCalledExactlyOnceWith("admin_payment_signal",{_service:"failed",_event:"evt_fixture",_ok:false});
});

it("a failed reporting request never changes the Stripe response",async()=>{
  const rpc=vi.fn((name:string)=>{
    if(name==="admin_payment_signal")throw Error("offline");
    return {throwOnError:async()=>{throw Error("settlement failed");}};
  });
  const webhook=edgeHandler("stripe-webhook",class {
    webhooks={constructEventAsync:(raw:string)=>JSON.parse(raw)};
  },{rpc},{"../_shared/paymentAlerts.ts":{paymentAlert}});
  const res=await webhook(new Request("https://example.invalid",{
    method:"POST",headers:{"stripe-signature":"fixture"},
    body:JSON.stringify({id:"evt_fixture",livemode:false,type:"checkout.session.completed",
      data:{object:{id:"session",payment_status:"paid",livemode:false,metadata:{kind:"clutchvela_order",order_id:id}}}}),
  }));
  expect(res.status).toBe(500);
  expect(rpc).toHaveBeenCalledWith("admin_payment_signal",{_service:"webhook",_event:null,_ok:false});
});
