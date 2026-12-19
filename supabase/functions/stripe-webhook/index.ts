import {protect} from "../_shared/httpPolicy.ts";
// Stripe webhook handler. Verifies signature and marks the matching order
// as paid when a Checkout Session completes.
// Configure the webhook in Stripe Dashboard pointing at this function's URL,
// then add the signing secret as STRIPE_WEBHOOK_SECRET.
import Stripe from "npm:stripe@14.21.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

Deno.serve(protect(async (req) => {
  if (req.method !== "POST")
    return new Response("Method not allowed", { status: 405 });

  const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
  const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  if (!stripeKey || !webhookSecret) {
    return new Response("Stripe not configured", { status: 500 });
  }

  const stripe = new Stripe(stripeKey, { apiVersion: "2023-10-16" });
  const signature = req.headers.get("stripe-signature");
  if (!signature) return new Response("Missing signature", { status: 400 });

  const rawBody = await req.text();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      rawBody,
      signature,
      webhookSecret,
    );
  } catch {
    return new Response(
      "Invalid request",
      { status: 400 },
    );
  }

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  // Forward signed payment facts only. Matching and deduplication are atomic in SQL.
  if (event.type === "charge.refunded" || event.type === "charge.dispute.created" ||
      event.type === "charge.dispute.updated" || event.type === "charge.dispute.closed") {
    const obj = event.data.object as Stripe.Charge | Stripe.Dispute;
    const id = (value: string | {id: string} | null) =>
      typeof value === "string" ? value : value?.id;
    const mode = stripeKey.match(/^(?:sk|rk)_(live|test)_/)?.[1];
    const refund = obj.object === "charge";
    await admin.rpc("record_payment_issue", {p: {
      live: event.livemode, event: event.id, type: event.type, created: event.created,
      eligible: mode === (event.livemode ? "live" : "test") &&
        obj.livemode === event.livemode && !event.account &&
        (refund ? !obj.invoice : typeof obj.charge === "string" || !obj.charge.invoice),
      object: obj.id, intent: id(obj.payment_intent),
      charge: refund ? obj.id : id(obj.charge),
      amount: refund ? obj.amount_refunded : obj.amount,
      captured: refund ? obj.amount_captured : undefined,
      currency: obj.currency, status: obj.status,
      due: refund ? undefined : obj.evidence_details?.due_by,
    }}).throwOnError();
  }

  if (
    [
      "checkout.session.completed",
      "checkout.session.async_payment_succeeded",
      "checkout.session.expired",
    ].includes(event.type)
  ) {
    const session = event.data.object as Stripe.Checkout.Session;
    const kind = session.metadata?.kind;
    const amountEur = (session.amount_total ?? 0) / 100;

    if (
      event.type !== "checkout.session.expired" &&
      session.payment_status !== "paid"
    )
      return new Response("Awaiting payment");
    if (kind === "membership" && event.type === "checkout.session.expired")
      return new Response("Expired");
    if (kind === "membership") {
      const subId =
        typeof session.subscription === "string"
          ? session.subscription
          : session.subscription?.id;
      if (!subId) throw Error("Missing membership subscription");
      await syncMembership(subId, "checkout.session.completed", amountEur);
    } else {
      const orderId = session.metadata?.order_id ?? session.client_reference_id;
      const uid = session.metadata?.user_id ?? null;
      if (orderId && kind === "clutchvela_order") {
        await admin
          .rpc("settle_checkout", {
            oid: orderId,
            sid: session.id,
            buyer: uid,
            cents: session.amount_total,
            currency: session.currency,
            intent:
              typeof session.payment_intent === "string"
                ? session.payment_intent
                : (session.payment_intent?.id ?? null),
            expired: event.type === "checkout.session.expired",
          })
          .throwOnError();
      } else if (orderId) {
        // Legacy sessions were never bound to an order before redirect. Reconcile through Stripe before cutover.
        return new Response("Legacy checkout requires reconciliation", {
          status: 409,
        });
      }
    }
  }

  // Recurring subscription lifecycle (memberships only; boost payments are one-time).
  if (
    event.type === "invoice.paid" ||
    event.type === "invoice.payment_failed" ||
    event.type === "customer.subscription.updated" ||
    event.type === "customer.subscription.deleted"
  ) {
    const obj = event.data.object as Stripe.Invoice | Stripe.Subscription;
    const invoiceSub = (obj as Stripe.Invoice).subscription;
    const subId = event.type.startsWith("invoice")
      ? typeof invoiceSub === "string"
        ? invoiceSub
        : (invoiceSub?.id ?? null)
      : (obj as Stripe.Subscription).id;

    if (subId) await syncMembership(subId, event.type, 0);
  }

  async function syncMembership(id: string, kind: string, amount: number) {
    const sub = await stripe.subscriptions.retrieve(id);
    if (sub.metadata.kind !== "membership") return;
    await admin
      .rpc("apply_membership_event", {
        eid: event.id,
        kind,
        customer: sub.metadata.user_id,
        sub: id,
        stripe_customer:
          typeof sub.customer === "string" ? sub.customer : sub.customer.id,
        tier: Number(sub.metadata.tier),
        state: sub.status,
        period_end: new Date(sub.current_period_end * 1000).toISOString(),
        ending: sub.cancel_at_period_end,
        amount,
      })
      .throwOnError();
  }

  return new Response(JSON.stringify({ received: true }), {
    headers: { "Content-Type": "application/json" },
  });
}, "server", key => Deno.env.get(key)));
