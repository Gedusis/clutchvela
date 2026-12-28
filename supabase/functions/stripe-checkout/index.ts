import {paymentAlert} from "../_shared/paymentAlerts.ts";
import {protect} from "../_shared/httpPolicy.ts";
import {takeActionSlot} from "../_shared/actionLimit.ts";
import {readJsonBody, RequestBodyError} from "../_shared/requestBody.ts";
import { checkoutOrigin } from "../_shared/checkoutOrigin.ts";
import { checkoutKey, checkoutSettings, isBillingCurrency, paymentQuote } from "../_shared/payments.ts";
import Stripe from "npm:stripe@14.21.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { readSelection, selectionPrice } from "../_shared/selection.ts";
import { applyMembershipDiscounts } from "../_shared/membership.ts";
import { MIN_BOOST_PRICE, priorityAmount } from "../_shared/pricing.ts";
import { z } from "https://esm.sh/zod@4.6.7";

const headers = {
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
};
const reply = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers });
const requestSchema = z.object({
  requestId: z.string().uuid(),
  selection: z.string().max(1800),
  acceptedTerms: z.literal(true),
  expectedCents: z.number().int().positive(),
  currency: z.string().default("EUR"),
  credits: z.number().finite().nonnegative(),
  priorityCredit: z.boolean(),
  friendCode: z.string().trim().max(64),
  details: z.object({
    contact_email: z.string().email().max(255),
    country: z.string().trim().min(2).max(64),
    discord_handle: z.string().max(50).optional(),
    notes: z.string().max(1000).optional(),
    account_username: z.string().max(100).optional(),
    account_password: z.string().max(200).optional(),
  }),
});
Deno.serve(protect(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return reply({}, 405);
  const url = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  try {
    const token = req.headers.get("Authorization")?.replace(/^Bearer /, "");
    if (!token) return reply({ error: "Session required" }, 401);
    const {
      data: { user },
      error,
    } = await admin.auth.getUser(token);
    if (error || !user) return reply({ error: "Session expired" }, 401);
    const body = requestSchema.safeParse(await readJsonBody(req, 16384));
    if (!body.success) return reply({ error: "Invalid checkout details" }, 400);
    const b = body.data;
    if (!isBillingCurrency(b.currency)) return reply({ error: "Unsupported currency" }, 400);
    let selected;
    try {
      selected = readSelection(b.selection);
      if(selected.input.coaching && (b.details.account_username || b.details.account_password))
        throw Error("Coaching never requires account access");
    } catch {
      return reply({ error: "Invalid boost selection" }, 400);
    }
    if (!await takeActionSlot(admin,user.id,"checkout")) return reply({error:"Too many requests. Please wait before trying again."},429);
    const key = checkoutKey(name => Deno.env.get(name));
    if (!key) {
      paymentAlert(admin,"checkout",false);
      return reply({ error: "Service unavailable" }, 503);
    }
    const stripe = new Stripe(key, {
      apiVersion: "2023-10-16",
    });
    const existing = await admin
      .from("orders")
      .select("user_id,status,stripe_session_id")
      .eq("id", b.requestId)
      .maybeSingle()
      .throwOnError();
    if (existing.data) {
      if (
        existing.data.user_id !== user.id ||
        existing.data.status !== "pending"
      )
        return reply({ error: "Checkout is closed" }, 409);
      const session = await stripe.checkout.sessions.retrieve(
        existing.data.stripe_session_id,
      );
      return session.status === "open" && session.currency === b.currency.toLowerCase() &&
        session.amount_total === b.expectedCents
        ? reply({ url: session.url, currency: session.currency, cents: session.amount_total })
        : reply({ error: "Checkout expired. Start a new order." }, 409);
    }
    const { data: p } = await admin
      .from("profiles")
      .select(
        "is_member,membership_tier,credit_balance,priority_boosts_remaining",
      )
      .eq("user_id", user.id)
      .single()
      .throwOnError();
    if (!p) return reply({ error: "Customer profile missing" }, 409);
    let pct = 0;
    let promotional = false;
    // Keep the existing single code field on the wire. Only the server
    // decides which kind of code it is and how much it takes off.
    const enteredCode = b.friendCode.toUpperCase();
    if (enteredCode) {
      const { data } = await admin
        .rpc("resolve_checkout_code", { _code: enteredCode, _customer: user.id })
        .throwOnError();
      const code = data?.[0];
      if (!code?.valid || !["promo", "friend"].includes(code.kind) ||
          !Number.isInteger(code.discount_percent) || code.discount_percent < 1 || code.discount_percent > 100)
        return reply({ error: "Discount code unavailable" }, 409);
      pct = code.discount_percent;
      promotional = code.kind === "promo";
    }
    const { input, from, to } = selected;
    const waived =
      b.priorityCredit &&
      input.priority &&
      p.is_member &&
      p.priority_boosts_remaining > 0;
    const chargedPriority = input.priority && !waived;
    const price = selectionPrice(selected, chargedPriority);
    const discount = applyMembershipDiscounts({
      subtotal: price.total,
      isMember: p.is_member,
      membershipTier: p.membership_tier,
      friendCodeDiscountPct: promotional ? 0 : pct,
      promoCodeDiscountPct: promotional ? pct : 0,
      creditBalance: p.credit_balance,
      creditsRequested: b.credits,
      flatFee: chargedPriority ? priorityAmount(input) : 0,
    });
    if (promotional && !discount.promoDiscount)
      return reply({ error: "Membership already covers this discount" }, 409);
    const { cents, currency } = paymentQuote(discount.total, b.currency);
    if (discount.total < MIN_BOOST_PRICE)
      return reply({ error: `Minimum order is €${MIN_BOOST_PRICE.toFixed(2)} after discounts and credits.` }, 400);
    if (b.expectedCents !== cents)
      return reply(
        { error: "Price changed. Refresh checkout and review the total." },
        409,
      );
    const origin = checkoutOrigin(req.headers.get("origin"), Deno.env.get("SITE_URL"), Deno.env.get("CHECKOUT_ALLOWED_ORIGINS"));
    const session = await stripe.checkout.sessions.create(
      {
        mode: "payment",
        ...checkoutSettings,
        customer_email: b.details.contact_email,
        client_reference_id: b.requestId,
        metadata: {
          order_id: b.requestId,
          user_id: user.id,
          kind: "clutchvela_order",
        },
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency,
              unit_amount: cents,
              product_data: {
                name: "ClutchVela · " + input.game.toUpperCase(),
                description: from + " → " + to,
              },
            },
          },
        ],
        success_url: origin + "/checkout/success/" + b.requestId,
        cancel_url: origin + "/checkout/cancel?order=" + b.requestId,
      },
      { idempotencyKey: "cv-" + user.id + "-" + b.requestId },
    );
    if (!session.url || session.currency !== currency || session.amount_total !== cents)
      return reply({error:"Checkout total mismatch"},409);
    await admin
      .rpc("reserve_checkout", {
        customer: user.id,
        details: {
          ...b.details,
          id: b.requestId,
          session: session.id,
          selection: b.selection,
          game: input.game,
          from_rank: from,
          to_rank: to,
          from_index: input.fromIndex ?? 0,
          to_index: input.toIndex ?? input.wins ?? 0,
          region: input.region,
          mode: input.mode,
          addons: input.addOns,
          priority: input.priority,
          base: price.base,
          total: discount.total,
          payment_currency: currency,
          payment_cents: cents,
          tier: p.is_member ? p.membership_tier : 0,
          member_discount: discount.memberDiscount,
          friend: promotional ? "" : enteredCode,
          promo: promotional ? enteredCode : "",
          promo_discount: discount.promoDiscount,
          pct,
          friend_discount: discount.friendDiscount,
          credits: discount.creditsApplied,
          waived,
        },
      })
      .throwOnError();
    paymentAlert(admin,"checkout",true);
    return reply({ url: session.url, currency, cents });
  } catch (error) {
    if (error instanceof RequestBodyError) return reply({error:"Invalid request"}, error.status);
    if (error && typeof error === "object" && "message" in error && error.message === "Promotion unavailable")
      return reply({error:"Discount code unavailable"}, 409);
    paymentAlert(admin,"checkout",false);
    return reply(
      {
        error:
          "Could not start checkout. Refresh your order details and try again.",
      },
      503,
    );
  }
}, "browser", key => Deno.env.get(key)));
