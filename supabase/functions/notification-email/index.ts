import {protect} from "../_shared/httpPolicy.ts";
import {destination,discordNotice} from "../_shared/boosterAlerts.ts";
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

// Only fixed labels go to providers. Never include chat text, payment data or exception details.
const captions: Record<string,string> = {
  "siteDown": "The website failed two consecutive checks.",
  "siteUp": "The website is responding again.",
  "backendDown": "The backend delivery check failed twice.",
  "backendUp": "The backend is responding again.",
  "deliveryDown": "Notifications are delayed or failing.",
  "deliveryUp": "The notification backlog has cleared.",
  "checkoutDown": "Checkout encountered a server error.",
  "checkoutUp": "Checkout is processing requests again.",
  "webhookDown": "A Stripe event could not be processed.",
  "webhookUp": "Stripe event processing resumed.",
  "paymentFailed": "Stripe reported a failed payment.",
  "boosterApplied": "A booster application needs review.",
  "orderOverdue": "An order passed its estimated completion time.",
  "orderPaid": "A new order has been paid.",
  "orderClaimed": "A booster claimed an order.",
  "orderFinished": "An order was completed.",
  "tipPaid": "A new tip was received.",
  "reviewPosted": "A customer left a review.",
  "noticeTest": "Your phone test notification has arrived.",
  "emailTest": "ClutchVela email notification test.",
  "chatAlert": "A chat needs moderator review.",
  "refundAlert": "A refund needs review.",
  "disputeAlert": "A payment dispute needs review.",
  "lossAlert": "A payment dispute was lost.",
  "unmatchedAlert": "A payment needs reconciliation."
};
const caption = (kind:string) => Object.prototype.hasOwnProperty.call(captions,kind) ? captions[kind] : "";
type PushJob = { kind:string; endpoint:string; p256dh:string; auth_key:string; token:string; notice:string; path:string };
const adminPath = (path:string) =>
  ["/admin","/admin#moderation","/admin#payments","/admin#tips","/admin#notifications","/admin#boosters"].includes(path) ||
  /^\/orders\/[0-9a-f-]{36}$/.test(path) || /^\/orders\/[0-9a-f-]{36}#order-chat$/.test(path) ||
  /^\/admin\/support\?ticket=[0-9a-f-]{36}$/.test(path);

async function sendPush(db: SupabaseClient, vapidDetails: {publicKey:string; privateKey:string; subject:string}) {
  // Load the Web Push implementation only for installations with VAPID configured.
  const {default:webpush} = await import("npm:web-push@3.6.7");
  const {data, error} = await db.rpc("claim_admin_push");
  if (error) throw error;
  const results = await Promise.all((data || []).map(async (job:PushJob)=>{
    try {
      if (!adminPath(job.path) || !/^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)\//.test(job.endpoint)) return false;
      const request = webpush.generateRequestDetails(
        {endpoint:job.endpoint,keys:{auth:job.auth_key,p256dh:job.p256dh}},
        JSON.stringify({id:job.notice,path:job.path,...(caption(job.kind)?{kind:job.kind}:{})}),
        {vapidDetails, TTL:3600, urgency:"high"},
      );
      const result = await fetch(job.endpoint, {
        method:"POST", headers:request.headers, body:request.body,
        redirect:"error", signal:AbortSignal.timeout(8000),
      });
      const expired = result.status===404 || result.status===410;
      await result.body?.cancel();
      if (!result.ok && !expired) return false;
      const finished = await db.rpc("finish_admin_push",{_token:job.token,_expired:expired});
      return !finished.error && result.ok;
    } catch { return false; } // Leave transient failures leased for retry, without logging device details.
  }));
  return {sent:results.filter(Boolean).length,failed:results.filter(ok=>!ok).length};
}

async function boosterDelivery(db:SupabaseClient, vapidDetails:{publicKey:string; privateKey:string; subject:string}|null, site?:string) {
  const bot=Deno.env.get("BOOSTER_DISCORD_BOT_TOKEN");
  const origin=site ? new URL(site).origin : "";
  const {data,error}=await db.rpc("claim_booster_alerts",{
    _phone:!!vapidDetails,_discord:!!bot && origin.startsWith("https://"),
  });
  if (error) throw error;
  const jobs:Parameters<typeof destination>[0][]=data || [];
  const results=await Promise.all(jobs.map(async job=>{
    try {
      const path=destination(job);
      if (!path) return false;
      let expired=false;
      if (job.discord_id && bot) {
        const status=await discordNotice(job,bot,origin,fetch);
        if (status==="retry" || status==="invalid") return false;
        expired=status==="expired";
      } else {
        if (!vapidDetails || !job.endpoint || !/^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)\//.test(job.endpoint)) return false;
        const {default:webpush}=await import("npm:web-push@3.6.7");
        const request=webpush.generateRequestDetails(
          {endpoint:job.endpoint,keys:{auth:job.auth_key,p256dh:job.p256dh}},
          JSON.stringify({id:job.job,path,kind:job.kind}),
          {vapidDetails,TTL:job.kind==="boostAvailable"?120:900,urgency:"high"},
        );
        const result=await fetch(job.endpoint,{method:"POST",headers:request.headers,body:request.body,
          redirect:"error",signal:AbortSignal.timeout(8000)});
        await result.body?.cancel();
        expired=result.status===404 || result.status===410;
        if (!result.ok && !expired) return false;
      }
      const done=await db.rpc("finish_booster_alert",{_token:job.token,_expired:expired});
      return !done.error && !expired;
    } catch { return false; }
  }));
  return {sent:results.filter(Boolean).length,failed:results.filter(ok=>!ok).length};
}

Deno.serve(protect(async (req) => {
  if (req.method !== "POST")
    return new Response("Method not allowed", { status: 405 });
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  // The Supabase gateway verifies the signature: keep verify_jwt=true.
  // Valid service JWTs may be reissued and differ from the runtime's default key.
  let role = "";
  try {
    const token = (req.headers.get("authorization") || "").replace(/^Bearer /i, "");
    role = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).role;
  } catch { /* Missing or malformed credentials remain forbidden. */ }
  if (!service || role !== "service_role")
    return new Response("Worker access required", { status: 403 });
  const key = Deno.env.get("RESEND_API_KEY"),
    from = Deno.env.get("EMAIL_FROM"),
    site = Deno.env.get("SITE_URL");
  const db = createClient(Deno.env.get("SUPABASE_URL")!, service);
  const publicKey = Deno.env.get("VAPID_PUBLIC_KEY"), privateKey = Deno.env.get("VAPID_PRIVATE_KEY"),
    subject = Deno.env.get("VAPID_SUBJECT");
  const vapid = publicKey && privateKey && subject ? {publicKey,privateKey,subject} : null;
  const [push,boosters]=await Promise.all([
    vapid ? sendPush(db,vapid).catch(()=>({unavailable:true})) : null,
    boosterDelivery(db,vapid,site).catch(()=>({unavailable:true})),
  ]);
  if (!key || !from || !site)
    return push ? Response.json({push,boosters, email:"disabled"}, {status:"unavailable" in push ? 503 : 200})
      : new Response("Delivery is not configured", { status: 503 });
  const origin = new URL(site).origin;
  if (!origin.startsWith("https://"))
    return new Response("HTTPS site URL required", { status: 503 });
  const { data: jobs, error } = await db.rpc("claim_notification_emails", {
    _limit: 20,
  });
  if (error) return new Response("Queue unavailable", { status: 500 });
  let sent = 0,
    failed = 0;
  for (const job of jobs || []) {
    let provider: string | null = null;
    try {
      const label = caption(job.kind);
      const admin = ["adminSupport","adminContact","adminOrder"].includes(job.kind);
      const path =
        ((admin || label) && adminPath(job.path)) ||
        /^\/orders\/[0-9a-f-]{36}$/.test(job.path) ||
        [
          "/dashboard#support-tickets",
          "/coaching-studio#coaching-calendar",
        ].includes(job.path)
          ? job.path
          : "/dashboard";
      const kind = admin ? (job.kind==="adminOrder" ? "order chat" : "support request") :
        job.kind === "supportReply"
          ? "support ticket"
          : job.kind === "sessionUpdate"
            ? "coaching session"
            : "order";
      const result = await fetch("https://api.resend.com/emails", {
        method: "POST",
        signal: AbortSignal.timeout(10000),
        headers: {
          authorization: "Bearer " + key,
          "content-type": "application/json",
          "idempotency-key": "cv-notification-" + job.notification_id,
        },
        body: JSON.stringify({
          from,
          to: [job.recipient],
          subject: "ClutchVela · " + (label || (kind + (admin ? " needs a reply" : " update"))),
          text: label ? label+"\n\n"+origin+path : admin ? `A ClutchVela ${kind} needs your reply.\n\nOpen the conversation securely:\n${origin}${path}` : `There is an update to your ClutchVela ${kind}.\n\nView it securely in your account:\n${origin}${path}\n\nClutchVela team`,
        }),
      });
      if (result.ok) provider = (await result.json()).id || null;
    } catch {
      /* Retry without logging recipient addresses or secrets. */
    }
    const finished = await db.rpc("finish_notification_email", {
      _id: job.notification_id,
      _lease: job.lease,
      _provider: provider,
    });
    if (provider && !finished.error) sent++;
    else failed++;
  }
  return Response.json({ sent, failed, push, boosters },{status:push && 'unavailable' in push ? 503 : 200});
}, "server", key => Deno.env.get(key)));
