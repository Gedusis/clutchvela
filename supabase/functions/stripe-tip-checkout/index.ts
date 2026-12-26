import Stripe from "npm:stripe@23.4.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { z } from "https://esm.sh/zod@4.6.7";
import { protect } from "../_shared/httpPolicy.ts";
import { takeActionSlot } from "../_shared/actionLimit.ts";
import { checkoutOrigin } from "../_shared/checkoutOrigin.ts";
import { readJsonBody, RequestBodyError } from "../_shared/requestBody.ts";
import { checkoutKey, checkoutSettings, tipLimits } from "../_shared/payments.ts";

const request = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("start"), orderId: z.string().uuid(),
    recipient: z.enum(["booster", "team"]),
    cents: z.number().int().min(tipLimits.min).max(tipLimits.max),
    currency: z.enum(["eur", "usd", "cad"]),
  }).strict(),
  z.object({
    action: z.enum(["resume", "cancel"]), orderId: z.string().uuid(), tipId: z.string().uuid(),
  }).strict(),
]);

const reply = (status: number, data: object = {}) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

Deno.serve(protect(async req => {
  if (req.method === "OPTIONS") return reply(200);
  if (req.method !== "POST") return reply(405);
  const token = req.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return reply(401);
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const {data: {user}, error} = await db.auth.getUser(token);
  if (error || !user) return reply(401);
  try {
    const parsed = request.safeParse(await readJsonBody(req, 1024));
    if (!parsed.success) return reply(400);
    const input = parsed.data;
    if (!await takeActionSlot(db, user.id, "checkout")) return reply(429);
    const key = checkoutKey(name => Deno.env.get(name));
    if (!key) return reply(503);
    const args = {oid: input.orderId, buyer: user.id};
    const {data: order} = await db.rpc("tip_checkout_context", args).throwOnError();
    if (!order || (order.active && order.state !== "open")) return reply(409);
    const stripe = new Stripe(key);

    if (input.action !== "start") {
      if (order.active !== input.tipId) return reply(409);
      let session = await stripe.checkout.sessions.retrieve(order.session);
      if (input.action === "cancel" && session.status === "open")
        session = await stripe.checkout.sessions.expire(order.session);
      // A redirect or cancel click alone never unlocks a second payment.
      if (session.status === "expired" && session.payment_status === "unpaid") {
        await db.rpc("settle_tip_checkout", {
          ...args, tid: order.active, sid: session.id, cents: session.amount_total,
          currency_code: session.currency, intent: null, outcome: "failed",
        }).throwOnError();
        return reply(200, {expired: true});
      }
      if (input.action !== "resume" || session.status !== "open" || !session.url ||
          session.amount_total !== order.cents || session.currency !== order.currency ||
          session.client_reference_id !== order.active) return reply(409);
      return reply(200, {url: session.url});
    }

    if (order.active || input.currency !== order.currency || (input.recipient === "booster" && !order.booster))
      return reply(409);
    const tid = crypto.randomUUID();
    const origin = checkoutOrigin(req.headers.get("origin"), Deno.env.get("SITE_URL"), Deno.env.get("CHECKOUT_ALLOWED_ORIGINS"));
    const back = origin + "/orders/" + args.oid;
    const metadata = {kind: "clutchvela_tip", tip_id: tid, order_id: args.oid, user_id: user.id, recipient: input.recipient};
    // A platform charge only. Recipient is a preference, never a Stripe destination.
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      ...checkoutSettings,
      integration_identifier: "cv_tips_" + Array.from(crypto.getRandomValues(new Uint8Array(8)), n => String.fromCharCode(97 + n % 26)).join(""),
      client_reference_id: tid,
      metadata,
      payment_intent_data: {metadata},
      line_items: [{
        quantity: 1,
        price_data: {
          currency: order.currency, unit_amount: input.cents,
          product_data: {name: "ClutchVela · " + order.number + " · Tip"},
        },
      }],
      success_url: back + "?tip=return#order-tip",
      cancel_url: back + "?tip=cancel#order-tip",
    }, {idempotencyKey: "cv-tip-" + tid});
    if (!session.url || session.currency !== order.currency || session.amount_total !== input.cents)
      return reply(409);
    await db.rpc("bind_tip_checkout", {
      ...args, tid, booster: order.booster, preference: input.recipient,
      cents: input.cents, currency_code: order.currency, sid: session.id,
    }).throwOnError();
    return reply(200, {url: session.url});
  } catch (error) {
    return reply(error instanceof RequestBodyError ? error.status : 503);
  }
}, "browser", key => Deno.env.get(key)));
