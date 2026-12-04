// Explicit test project + test keys only. Real signed Stripe events exercise the deployed functions.
import { createClient } from "@supabase/supabase-js";
import { createRequire } from "node:module";
import { createHmac } from "node:crypto";
import { mkdir } from "node:fs/promises";
import {
  readSelection,
  selectionPrice,
} from "../supabase/functions/_shared/selection.ts";
import { applyMembershipDiscounts } from "../supabase/functions/_shared/membership.ts";
const require = createRequire(import.meta.url),
  { chromium } = require(
    process.env.TEMP + "/cv-launch-qa/node_modules/playwright",
  );
const url = "https://vcpbytvylxklxhqbcgdq.supabase.co",
  origin = "http://127.0.0.1:8175";
const key = process.env.CLUTCHVELA_QA_STRIPE_KEY,
  hook = process.env.CLUTCHVELA_QA_WEBHOOK_SECRET;
const service = process.env.CLUTCHVELA_QA_SERVICE_KEY,
  pub = process.env.CLUTCHVELA_QA_PUBLISHABLE_KEY;
if (!/^(sk|rk|rkcs)_test_/.test(key || "") || !hook || !service || !pub)
  throw Error("Explicit Sandbox credentials required");
const opts = { auth: { persistSession: false, autoRefreshToken: false } },
  admin = createClient(url, service, opts),
  buyer = createClient(url, pub, opts);
const must = (r, label) => {
  if (r.error) throw Error(label + ": " + r.error.message);
  return r.data;
};
async function stripe(path, data, method = data ? "POST" : "GET") {
  const response = await fetch("https://api.stripe.com/v1/" + path, {
    method,
    headers: {
      authorization: "Bearer " + key,
      "Stripe-Version": "2023-10-16",
      ...(data ? { "content-type": "application/x-www-form-urlencoded" } : {}),
    },
    ...(data ? { body: new URLSearchParams(data) } : {}),
  });
  const result = await response.json();
  if (!response.ok)
    throw Error("Stripe " + path.split("/")[0] + ": " + result.error?.message);
  if (result.livemode === true) throw Error("LIVE object rejected");
  return result;
}
async function until(label, get, check, seconds = 40) {
  for (let i = 0; i < seconds; i++) {
    const item = await get();
    if (check(item)) return item;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw Error("Timed out: " + label);
}
async function invoke(name, body = {}) {
  const result = await buyer.functions.invoke(name, {
    body,
    headers: { Origin: origin },
  });
  if (result.error) {
    const details = await result.error.context?.json?.().catch(() => null);
    throw Error(
      name +
        ": " +
        String(details?.error || result.error.message).replaceAll(
          key,
          "[redacted]",
        ),
    );
  }
  return result.data;
}
async function profile() {
  return must(
    await admin.from("profiles").select("*").eq("user_id", uid).single(),
    "Profile",
  );
}
async function replay(event) {
  const body = JSON.stringify(event),
    timestamp = Math.floor(Date.now() / 1000),
    signature = createHmac("sha256", hook)
      .update(timestamp + "." + body)
      .digest("hex");
  const response = await fetch(url + "/functions/v1/stripe-webhook", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "stripe-signature": `t=${timestamp},v1=${signature}`,
    },
    body,
  });
  if (!response.ok) throw Error("Signed webhook replay failed");
}
let uid, clock, customerId, subscription, browser, page;
const orders = [],
  sessions = [];
async function pay(checkout) {
  await page.goto(checkout);
  await page.waitForLoadState("domcontentloaded");
  const numberSelector =
    'input[name="cardNumber"],#cardNumber,input[autocomplete="cc-number"]';
  let card;
  await until(
    "Stripe card form",
    async () => {
      for (const frame of page.frames()) {
        try {
          const field = frame.locator(numberSelector);
          if ((await field.count()) && (await field.first().isVisible()))
            return frame;
          const chooseCard = frame.getByText("Card", { exact: true });
          if (
            (await chooseCard.count()) &&
            (await chooseCard.first().isVisible())
          )
            await chooseCard.first().click();
        } catch {
          /* Stripe replaces its payment frames during initialization. */
        }
      }
      return null;
    },
    (value) => {
      card = value;
      return Boolean(value);
    },
    25,
  );
  await card.locator(numberSelector).first().fill("4242424242424242");
  await card
    .locator(
      'input[name="cardExpiry"],#cardExpiry,input[autocomplete="cc-exp"]',
    )
    .first()
    .fill("1230");
  await card
    .locator('input[name="cardCvc"],#cardCvc,input[autocomplete="cc-csc"]')
    .first()
    .fill("123");
  for (const frame of page.frames()) {
    for (const [selector, value] of [
      ['input[name="billingName"],input[autocomplete="cc-name"]', "QA Sandbox"],
      ['input[name="billingPostalCode"]', "01234"],
    ]) {
      const field = frame.locator(selector);
      if ((await field.count()) && (await field.first().isVisible()))
        await field.first().fill(value);
    }
  }
  let submit;
  await until(
    "Stripe payment button",
    async () => {
      for (const frame of page.frames()) {
        try {
          const button = frame.getByRole("button", {
            name: /^(Pay(?: and subscribe| €|$)|Subscribe)/i,
          });
          if ((await button.count()) && (await button.first().isVisible()))
            return button.first();
        } catch {}
      }
      return null;
    },
    (value) => {
      submit = value;
      return Boolean(value);
    },
    10,
  );
  await submit.click();
  await page.waitForURL((address) => address.origin === origin, {
    timeout: 60000,
  });
}
try {
  const email = `cv-qa-billing-${crypto.randomUUID()}@example.invalid`,
    password = `Cv!${crypto.randomUUID()}Z9`;
  uid = must(
    await admin.auth.admin.createUser({ email, password, email_confirm: true }),
    "QA account",
  ).user.id;
  const signed = must(
    await buyer.auth.signInWithPassword({ email, password }),
    "QA login",
  );
  try {
    clock = await stripe("test_helpers/test_clocks", {
      frozen_time: String(Math.floor(Date.now() / 1000)),
      name: "ClutchVela acceptance",
    });
  } catch (error) {
    if (!error.message.includes("claimable sandbox key")) throw error;
    console.log(
      "INFO Sandbox clock API is restricted; renewal will use a real test billing-cycle reset.",
    );
  }
  const customer = await stripe("customers", {
    email,
    ...(clock ? { test_clock: clock.id } : {}),
    "metadata[user_id]": uid,
  });
  customerId = customer.id;
  must(
    await admin.rpc("link_membership_subscription", {
      _user_id: uid,
      _customer_id: customer.id,
      _subscription_id: null,
    }),
    "Link test customer",
  );
  const checkout = await invoke("stripe-membership-checkout", { tier: 2 });
  sessions.push(checkout.id);
  const retried = await invoke("stripe-membership-checkout", { tier: 2 });
  if (checkout.id !== retried.id)
    throw Error("Membership retry created duplicate checkout");
  browser = await chromium.launch({
    executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
  });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  await context.addInitScript(
    ({ origin, session }) => {
      if (location.origin === origin)
        localStorage.setItem(
          "sb-vcpbytvylxklxhqbcgdq-auth-token",
          JSON.stringify(session),
        );
    },
    { origin, session: signed.session },
  );
  page = await context.newPage();
  await pay(checkout.url);
  const active = await until(
    "Membership activation webhook",
    profile,
    (p) => p.is_member && p.membership_tier === 2,
  );
  subscription = active.stripe_subscription_id;
  if (!subscription) throw Error("Subscription not linked");
  console.log(
    "PASS mobile Stripe subscription Checkout, retry reuse and hosted activation",
  );
  const events = await stripe(
    "events?type=checkout.session.completed&limit=100",
  );
  const paidEvent = events.data.find(
    (event) => event.data.object.id === checkout.id,
  );
  if (!paidEvent) throw Error("Actual membership completion event missing");
  await replay(paidEvent);
  if (Number((await profile()).token_balance) !== Number(active.token_balance))
    throw Error("Membership replay duplicated tokens");

  must(
    await admin
      .from("profiles")
      .update({ credit_balance: 5 })
      .eq("user_id", uid),
    "QA test credits",
  );
  const selection =
    "game=cs2&service=rank&fromRating=5000&toRating=7000&region=EU&mode=solo&priority=1";
  const quote = selectionPrice(readSelection(selection), false),
    expected = applyMembershipDiscounts({
      subtotal: quote.total,
      isMember: true,
      membershipTier: 2,
      creditsRequested: 2,
      creditBalance: 5,
    });
  const requestId = crypto.randomUUID();
  orders.push(requestId);
  const orderCheckout = await invoke("stripe-checkout", {
    requestId,
    selection,
    acceptedTerms: true,
    expectedCents: Math.round(expected.total * 100),
    credits: 2,
    priorityCredit: true,
    friendCode: "",
    details: { contact_email: email, country: "Lithuania" },
  });
  const orderSession = orderCheckout.url.match(/cs_test_[a-zA-Z0-9]+/)?.[0];
  sessions.push(orderSession);
  await pay(orderCheckout.url);
  const paidOrder = await until(
    "Member order payment webhook",
    async () =>
      must(
        await admin.from("orders").select("*").eq("id", requestId).single(),
        "Paid order",
      ),
    (order) => order.status === "paid",
  );
  if (
    Number(paidOrder.total_price) !== expected.total ||
    Number((await profile()).credit_balance) < 3
  )
    throw Error("Member quote/credit settlement mismatch");
  console.log(
    "PASS mobile member order payment with server-calculated discount, credits and free priority",
  );

  const sub = await stripe("subscriptions/" + subscription),
    oldPeriod = sub.current_period_end;
  if (clock) {
    await stripe("test_helpers/test_clocks/" + clock.id + "/advance", {
      frozen_time: String(oldPeriod + 3600),
    });
    await until(
      "Stripe test clock",
      () => stripe("test_helpers/test_clocks/" + clock.id),
      (item) => item.status === "ready",
      60,
    );
  } else {
    await stripe("subscriptions/" + subscription, {
      billing_cycle_anchor: "now",
      proration_behavior: "none",
    });
  }
  await until(
    "Hosted renewal webhook",
    profile,
    (p) => p.is_member && Date.parse(p.member_renews_at) > oldPeriod * 1000,
    60,
  );
  console.log(
    "PASS actual Stripe renewal invoice and hosted membership renewal" +
      (clock ? " (test clock)" : " (test billing-cycle reset)"),
  );
  await invoke("stripe-membership-cancel");
  await until(
    "Immediate cancellation",
    profile,
    (p) => !p.is_member && !p.stripe_subscription_id,
  );
  await replay(paidEvent);
  if ((await profile()).is_member)
    throw Error("Old paid webhook reactivated cancelled membership");
  console.log(
    "PASS immediate cancellation and protection from stale signed payment events",
  );
} catch (error) {
  if (page) {
    await mkdir(".openai/qa", { recursive: true });
    await page
      .screenshot({ path: ".openai/qa/stripe-error.png", fullPage: true })
      .catch(() => {});
  }
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await browser?.close();
  for (const id of sessions.filter(Boolean)) {
    try {
      const s = await stripe("checkout/sessions/" + id);
      if (s.status === "open")
        await stripe("checkout/sessions/" + id + "/expire", {});
    } catch {
      process.exitCode = 1;
    }
  }
  if (subscription) {
    try {
      const s = await stripe("subscriptions/" + subscription);
      if (s.status !== "canceled")
        await stripe("subscriptions/" + subscription, null, "DELETE");
    } catch {
      process.exitCode = 1;
    }
  }
  if (clock)
    await stripe("test_helpers/test_clocks/" + clock.id, null, "DELETE").catch(
      () => {
        process.exitCode = 1;
      },
    );
  else if (customerId)
    await stripe("customers/" + customerId, null, "DELETE").catch(() => {
      process.exitCode = 1;
    });
  if (uid) {
    for (const table of ["booster_earnings", "reviews"])
      if (orders.length)
        must(
          await admin.from(table).delete().in("order_id", orders),
          "Clean " + table,
        );
    for (const table of ["token_ledger", "credit_ledger"])
      must(
        await admin.from(table).delete().eq("user_id", uid),
        "Clean " + table,
      );
    if (orders.length)
      must(
        await admin.from("orders").delete().in("id", orders),
        "Clean QA orders",
      );
    must(await admin.auth.admin.deleteUser(uid), "Remove QA identity");
  }
}
