type Job = {
  job:string; token:string; kind:string; order_id:string|null;
  game:string; region:string; discord_id:string|null;
  endpoint:string|null; p256dh:string; auth_key:string;
};

export function destination(job:Job) {
  if (job.kind==="boostTest") return "/boosters#notifications";
  if (!job.order_id || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(job.order_id)) return null;
  switch (job.kind) {
    case "boostAvailable": return "/boosters#offer-"+job.order_id;
    case "boostOverdue":
    case "boostDeadline": return "/orders/"+job.order_id;
    case "boostMessage": return "/orders/"+job.order_id+"#order-chat";
    default: return null;
  }
}

// Only user-initiated, verified links receive private messages. No server-wide posts.
export async function discordNotice(job:Job, token:string, origin:string, request:typeof fetch = fetch) {
  const path=destination(job);
  if (!path || job.kind==="boostTest" || !job.discord_id || !/^\d{17,20}$/.test(job.discord_id)
    || !["valorant","cs2"].includes(job.game) || !["EU","NA"].includes(job.region)
    || !origin.startsWith("https://")) return "invalid";
  const title=job.kind==="boostAvailable"?"New order available":
    job.kind==="boostMessage"?"A customer sent a message":
    job.kind==="boostOverdue"?"Order overdue. Update the estimate or complete the order":"An order is due within 30 minutes";
  const label=job.kind==="boostAvailable"?"View & claim":job.kind==="boostMessage"?"Open chat":"View order";
  return sendDirect(job.discord_id,token,job.job,{
    content:"**ClutchVela · "+title+"**\n"+(job.game==="cs2"?"CS2":"Valorant")+" · "+job.region,
    components:[{type:1,components:[{type:2,style:5,label,url:origin+path}]}],
  },request);
}

export async function discordTest(recipient:string,token:string,request:typeof fetch=fetch) {
  if (!/^\d{17,20}$/.test(recipient)) return "invalid";
  return sendDirect(recipient,token,crypto.randomUUID(),{
    content:"**ClutchVela · Test notification**\nYour private Discord alerts are working. No order was created.",
  },request);
}

async function sendDirect(recipient:string,token:string,nonce:string,message:{content:string;components?:unknown[]},request:typeof fetch) {
  const post=(route:string,body:unknown)=>request("https://discord.com/api/v10"+route,{
    method:"POST",redirect:"error",signal:AbortSignal.timeout(5000),
    headers:{Authorization:"Bot "+token,"Content-Type":"application/json"},
    body:JSON.stringify(body),
  });
  const channel=await post("/users/@me/channels",{recipient_id:recipient});
  if (channel.status===401) return "invalid";
  if (!channel.ok) return channel.status===403 || channel.status===404 ? "expired" : "retry";
  const {id}=await channel.json();
  if (typeof id!=="string" || !/^\d{17,20}$/.test(id)) return "retry";
  const result=await post("/channels/"+id+"/messages",{
    ...message,allowed_mentions:{parse:[]},nonce:nonce.replace(/-/g,"").slice(0,24),enforce_nonce:true,
  });
  await result.body?.cancel();
  return result.ok?"sent":result.status===403?"expired":"retry";
}

export async function exchangeDiscord(code:string, verifier:string, clientId:string, redirect:string, request:typeof fetch=fetch) {
  if (!/^[\w.~-]{43,128}$/.test(verifier) || !code || code.length>512) throw Error("Invalid exchange");
  const response=await request("https://discord.com/api/oauth2/token",{
    method:"POST",redirect:"error",signal:AbortSignal.timeout(6500),
    body:new URLSearchParams({client_id:clientId,grant_type:"authorization_code",code,
      redirect_uri:redirect,code_verifier:verifier}),
  });
  if (!response.ok) throw Error("Discord exchange failed");
  const {access_token}=await response.json();
  if (!access_token) throw Error("Missing token");
  const me=await request("https://discord.com/api/v10/users/@me",{
    headers:{Authorization:"Bearer "+access_token},redirect:"error",signal:AbortSignal.timeout(6500),
  });
  if (!me.ok) throw Error("Discord identity unavailable");
  const {id,bot}=await me.json();
  if (bot || typeof id!=="string" || !/^\d{17,20}$/.test(id)) throw Error("Invalid identity");
  return id;
}
