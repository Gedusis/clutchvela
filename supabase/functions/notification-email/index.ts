import {protect} from "../_shared/httpPolicy.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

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
  if (!key || !from || !site)
    return new Response("Email delivery is not configured", { status: 503 });
  const origin = new URL(site).origin;
  if (!origin.startsWith("https://"))
    return new Response("HTTPS site URL required", { status: 503 });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, service);
  const { data: jobs, error } = await db.rpc("claim_notification_emails", {
    _limit: 20,
  });
  if (error) return new Response("Queue unavailable", { status: 500 });
  let sent = 0,
    failed = 0;
  for (const job of jobs || []) {
    let provider: string | null = null;
    try {
      const path =
        /^\/orders\/[0-9a-f-]{36}$/.test(job.path) ||
        [
          "/dashboard#support-tickets",
          "/coaching-studio#coaching-calendar",
        ].includes(job.path)
          ? job.path
          : "/dashboard";
      const kind =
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
          subject: "ClutchVela · " + kind + " update",
          text: `There is an update to your ClutchVela ${kind}.\n\nView it securely in your account:\n${origin}${path}\n\nClutchVela team`,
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
  return Response.json({ sent, failed });
}, "server", key => Deno.env.get(key)));
