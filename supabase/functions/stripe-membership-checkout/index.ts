import {protect} from "../_shared/httpPolicy.ts";
import {takeActionSlot} from "../_shared/actionLimit.ts";
import {readJsonBody, RequestBodyError} from "../_shared/requestBody.ts";
import { checkoutOrigin } from "../_shared/checkoutOrigin.ts";
import { getTier } from "../_shared/membership.ts";
import { checkoutKey, checkoutSettings, isBillingCurrency, paymentQuote } from "../_shared/payments.ts";
// Creates a recurring Stripe Checkout Session (subscription mode) for a membership tier.
// Billing interval: every 30 days. Activation/renewal handled by stripe-webhook.
// Request body: { tier: 1 | 2 | 3, currency, expectedCents }
// Response: { url: string }
import Stripe from "npm:stripe@14.21.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(protect(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({error:"Method not allowed"}, 405);

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader.startsWith("Bearer ")) return json({ error: "Sign in required" }, 401);

    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const userClient = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) return json({ error: "Sign in required" }, 401);
    const user = userData.user;
    if (user.is_anonymous || !user.email_confirmed_at) return json({error:"Verify your account before subscribing"},403);

    const body = await readJsonBody(req, 2048);
    const tier = Number(body?.tier);
    const limiter = createClient(url, service);
    if (!await takeActionSlot(limiter,user.id,"membership-checkout")) return json({error:"Too many requests. Please wait before trying again."},429);
    const stripeKey = checkoutKey(name => Deno.env.get(name));
    if (!stripeKey) return json({error:"Service unavailable"},503);
    const cfg = getTier(tier);
    const code = body.currency === undefined ? "EUR" : body.currency;
    if (!cfg || !isBillingCurrency(code)) return json({ error: "Invalid tier or currency" }, 400);
    const {currency, cents, baseCents} = paymentQuote(cfg.monthlyPrice, code);
    // Older clients sent just the tier, always billed in EUR.
    if ((body.currency !== undefined || body.expectedCents !== undefined) && body.expectedCents !== cents)
      return json({error:"Price changed"},409);
    const stripe = new Stripe(stripeKey, { apiVersion: "2023-10-16" });
    const admin = createClient(url, service);
    const origin = checkoutOrigin(req.headers.get("origin"), Deno.env.get("SITE_URL"), Deno.env.get("CHECKOUT_ALLOWED_ORIGINS"));

    // Reuse or create a Stripe customer so renewals stay attached to this user.
    const { data: profile } = await admin
      .from("profiles")
      .select("stripe_customer_id, stripe_subscription_id, is_member")
      .eq("user_id", user.id)
      .single().throwOnError();

    let customerId = profile?.stripe_customer_id ?? null;
    if (customerId) {
      const existing = await stripe.customers.retrieve(customerId);
      if (!existing || (existing as Stripe.DeletedCustomer).deleted) customerId = null;
    }
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email ?? undefined,
        metadata: { user_id: user.id },
      }, {idempotencyKey:"cv-customer-" + user.id});
      customerId = customer.id;
    }
    await admin.rpc("link_membership_subscription", {
      _user_id: user.id,
      _customer_id: customerId,
      _subscription_id: null,
    }).throwOnError();

    // Block duplicate active subscriptions.
    const active = await stripe.subscriptions.list({ customer: customerId, status: "active", limit: 1 });
    if (active.data.length > 0) {
      return json({ error: "You already have an active membership subscription." }, 400);
    }

    const open = await stripe.checkout.sessions.list({customer:customerId,status:"open",limit:100});
    const pending = open.data.find(s => s.mode === "subscription" && s.metadata?.kind === "membership");
    if (pending) {
      if (pending.metadata?.tier === String(tier) && pending.currency === currency && pending.amount_total === cents)
        return json({url:pending.url,id:pending.id,currency,cents});
      return json({error:"An existing membership checkout is still open."},409);
    }
    const {data:reservationKey} = await admin.rpc("membership_checkout_key",{uid:user.id,selected:tier}).throwOnError();
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      ...checkoutSettings,
      customer: customerId,
      line_items: [{
        quantity: 1,
        price_data: {
          currency,
          unit_amount: cents,
          recurring: { interval: "day", interval_count: 30 },
          product_data: {
            name: `ClutchVela ${cfg.name} Membership`,
            description: `Membership Tier ${tier} · renews every 30 days`,
          },
        },
      }],
      metadata: { kind: "membership", user_id: user.id, tier: String(tier),
        currency, payment_cents: String(cents), base_cents: String(baseCents) },
      subscription_data: {
        metadata: { kind: "membership", user_id: user.id, tier: String(tier) },
      },
      success_url: `${origin}/dashboard?membership=success`,
      cancel_url: `${origin}/membership?cancelled=1`,
    },{idempotencyKey:"cv-membership-" + user.id + "-" + reservationKey});

    if (!session.url || session.currency !== currency || session.amount_total !== cents)
      return json({error:"Checkout total mismatch"},409);
    return json({ url: session.url, id: session.id, currency, cents });
  } catch (e) {
    if (e instanceof RequestBodyError) return json({error:"Invalid request"}, e.status);
    return json({ error: "Request could not be completed" }, 500);
  }
}, "browser", key => Deno.env.get(key)));

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
