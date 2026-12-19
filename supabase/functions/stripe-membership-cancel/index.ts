import {protect} from "../_shared/httpPolicy.ts";
import {takeActionSlot} from "../_shared/actionLimit.ts";
// Cancels the signed-in user's membership subscription IMMEDIATELY and strips
// all membership benefits right away. The user can re-subscribe instantly.
import Stripe from "npm:stripe@14.21.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(protect(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({error:"Method not allowed"}, 405);

  try {
    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) return json({ error: "Service unavailable" }, 500);

    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader.startsWith("Bearer ")) return json({ error: "Sign in required" }, 401);

    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const userClient = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) return json({ error: "Sign in required" }, 401);
    const user = userData.user;

    const admin = createClient(url, service);
    if (!await takeActionSlot(admin,user.id,"membership-cancel")) return json({error:"Too many requests. Please wait before trying again."},429);
    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("stripe_subscription_id, stripe_customer_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (profileError || !profile) throw Error("Membership lookup failed");
    const stripe = new Stripe(stripeKey, { apiVersion: "2023-10-16" });

    const subIds = new Set<string>();
    if (profile?.stripe_subscription_id) {
      const current = await stripe.subscriptions.retrieve(profile.stripe_subscription_id);
      if (current.metadata.user_id !== user.id || current.metadata.kind !== "membership") throw Error("Subscription mismatch");
      if (current.status !== "canceled") await stripe.subscriptions.cancel(current.id);
      subIds.add(current.id);
    }
    if (profile.stripe_subscription_id) {
      await admin.rpc("apply_membership_event",{eid:"cancel:"+profile.stripe_subscription_id,kind:"cancel",
        customer:user.id,sub:profile.stripe_subscription_id,stripe_customer:profile.stripe_customer_id,
        tier:1,state:"canceled",period_end:null,ending:false,amount:0}).throwOnError();
    }
    return json({ ok: true, immediate: true, cancelled: [...subIds] });
  } catch (e) {
    return json({ error: "Request could not be completed" }, 500);
  }
}, "browser", key => Deno.env.get(key)));

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
