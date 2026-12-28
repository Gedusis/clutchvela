import {paymentAlert} from "../_shared/paymentAlerts.ts";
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

  const mode = stripeKey.match(/^(?:sk|rk|rkcs)_(live|test)_/)?.[1];
  const ownAccount = mode === (event.livemode ? "live" : "test") && !event.account;
  // Signal only verified events for this Stripe account. The event ID deduplicates retries.
  if (ownAccount && ["payment_intent.payment_failed","invoice.payment_failed","checkout.session.async_payment_failed"].includes(event.type)) {
    paymentAlert(admin,"failed",false,event.id);
  }
  try {
    return await processEvent();
  } catch (error) {
    if (ownAccount) paymentAlert(admin,"webhook",false);
    throw error;
  }

  async function processEvent() {
    // Forward signed payment facts only. Matching and deduplication are atomic in SQL.
    if (event.type === "charge.refunded" || event.type === "charge.dispute.created" ||
        event.type === "charge.dispute.updated" || event.type === "charge.dispute.closed") {
      const obj = event.data.object as Stripe.Charge | Stripe.Dispute;
      const id = (value: string | {id: string} | null) =>
        typeof value === "string" ? value : value?.id;
      const refund = obj.object === "charge";
      await admin.rpc("record_payment_issue", {p: {
        live: event.livemode, event: event.id, type: event.type, created: event.created,
        eligible: ownAccount && obj.livemode === event.livemode &&
          (refund ? !obj.invoice : typeof obj.charge === "string" || !obj.charge.invoice),
        object: obj.id, intent: id(obj.payment_intent),
        charge: refund ? obj.id : id(obj.charge),
        amount: refund ? obj.amount_refunded : obj.amount,
        captured: refund ? obj.amount_captured : undefined,
        currency: obj.currency, status: obj.status,
        due: refund ? undefined : obj.evidence_details?.due_by,
      }}).throwOnError();
      if (ownAccount) paymentAlert(admin,"webhook",true);
    } else if (!ownAccount) {
      return new Response("Unexpected payment source", { status: 400 });
    }

    if (
      [
        "checkout.session.completed",
        "checkout.session.async_payment_succeeded",
        "checkout.session.async_payment_failed",
        "checkout.session.expired",
      ].includes(event.type)
    ) {
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.livemode !== event.livemode) return new Response("Invalid session", { status: 400 });
      const kind = session.metadata?.kind;
      // Both terminal failures release the reservation. An unpaid completion
      // can still succeed asynchronously and must keep its credits reserved.
      const release = event.type === "checkout.session.expired" ||
        event.type === "checkout.session.async_payment_failed";
      if (kind === "clutchvela_tip") {
        const meta = session.metadata!;
        if (session.mode !== "payment" || !meta.tip_id || meta.tip_id !== session.client_reference_id ||
            !meta.order_id || !meta.user_id) return new Response("Invalid tip", {status: 400});
        if (release && session.payment_status !== "unpaid") return new Response("No release");
        const paid = session.payment_status === "paid";
        if (!release && !paid && (event.type !== "checkout.session.completed" || session.payment_status !== "unpaid"))
          return new Response("Awaiting payment");
        await admin.rpc("settle_tip_checkout", {
          tid: meta.tip_id, oid: meta.order_id, buyer: meta.user_id, sid: session.id,
          cents: session.amount_total, currency_code: session.currency,
          intent: typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id ?? null,
          outcome: release ? "failed" : paid ? "paid" : "processing",
        }).throwOnError();
        paymentAlert(admin,"webhook",true);
        return Response.json({received: true});
      }
      if (release && session.payment_status !== "unpaid") return new Response("No release");
      if (!release && session.payment_status !== "paid") return new Response("Awaiting payment");
      if (kind === "membership") {
        if (release) return new Response("Membership not paid");
        const meta = session.metadata!;
        // Older subscriptions only used EUR. Never treat foreign cents as EUR.
        const baseCents = Number(meta.base_cents ?? session.amount_total);
        if (session.mode !== "subscription" || session.currency !== (meta.currency ?? "eur") ||
            !Number.isSafeInteger(baseCents) || baseCents <= 0 ||
            (session.currency !== "eur" && !meta.base_cents) ||
            session.amount_total !== Number(meta.payment_cents ?? baseCents))
          throw Error("Membership payment mismatch");
        const subId =
          typeof session.subscription === "string"
            ? session.subscription
            : session.subscription?.id;
        if (!subId) throw Error("Missing membership subscription");
        await syncMembership(subId, "checkout.session.completed", baseCents / 100, meta);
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
              expired: release,
            })
            .throwOnError();
          paymentAlert(admin,"webhook",true);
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
      // Stripe moved the invoice subscription under parent in 2025-03-31.basil.
      // The pinned SDK still types the original field. Support both snapshots.
      const invoice = obj as Stripe.Invoice & {
        parent?: {type: string; subscription_details?: {subscription?: Stripe.Invoice["subscription"]}};
      };
      const invoiceSub = invoice.parent?.type === "subscription_details"
        ? invoice.parent.subscription_details?.subscription
        : invoice.subscription;
      const subId = event.type.startsWith("invoice")
        ? typeof invoiceSub === "string"
          ? invoiceSub
          : (invoiceSub?.id ?? null)
        : (obj as Stripe.Subscription).id;

      if (subId) await syncMembership(subId, event.type, 0);
    }

    async function syncMembership(id: string, kind: string, amount: number, checkout?: Stripe.Metadata) {
      const sub = await stripe.subscriptions.retrieve(id);
      if (sub.metadata.kind !== "membership") return;
      if (checkout && (checkout.user_id !== sub.metadata.user_id || checkout.tier !== sub.metadata.tier ||
          sub.currency !== (checkout.currency ?? "eur"))) throw Error("Membership subscription mismatch");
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
      paymentAlert(admin,"webhook",true);
    }

    return new Response(JSON.stringify({ received: true }), {
      headers: { "Content-Type": "application/json" },
    });
  }
}, "server", key => Deno.env.get(key)));
