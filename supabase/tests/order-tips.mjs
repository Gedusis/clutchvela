// Run with node --experimental-transform-types supabase/tests/order-tips.mjs
import assert from "node:assert/strict";
import { paymentDatabase, stageProof } from "./payment-db.mjs";
import { edgeHandler } from "./edge-handler.mjs";
import * as body from "../functions/_shared/requestBody.ts";
import * as limit from "../functions/_shared/actionLimit.ts";
import * as origin from "../functions/_shared/checkoutOrigin.ts";

const db = await paymentDatabase();
const [buyer, booster, admin, stranger] = Array.from({length: 4}, () => crypto.randomUUID());
const query = async (sql, args) => (await db.query(sql, args)).rows;
const login = actor => query("select set_config('request.jwt.claim.sub',$1,false)", [actor]);
const asUser = async (actor, sql, args) => {
  await login(actor);
  await db.exec("set role authenticated");
  try { return await query(sql, args); }
  finally { await db.exec("reset role"); await login(""); }
};
const reviews = actor => asUser(actor, "select * from admin_order_tips()");
const review = (actor, tid, action, ref = null) =>
  asUser(actor, "select review_order_tip($1,$2,$3)", [tid, action, ref]);
const mine = actor => asUser(actor, "select * from my_order_tips");
const calls = [];
const sessions = new Map();
const api = {
  auth: {getUser: async token => ({data: {user: token === "buyer" ? {id: buyer} : {id: stranger}}})},
  rpc(name, args) {
    assert.ok(["take_edge_action_slot", "tip_checkout_context", "bind_tip_checkout",
      "settle_tip_checkout", "record_payment_issue"].includes(name));
    const params = Object.keys(args).map((key,i) => key + " => $" + (i+1));
    return {throwOnError: async () => {
      await db.exec("set role service_role");
      try {
        const [row] = await query("select " + name + "(" + params.join(",") + ") as data", Object.values(args));
        return row;
      } finally { await db.exec("reset role"); }
    }};
  },
};
const checkout = edgeHandler("stripe-tip-checkout", class {
  checkout = {sessions: {
    create: async params => {
      calls.push(params);
      const id = "cs_" + crypto.randomUUID();
      const {unit_amount, currency} = params.line_items[0].price_data;
      const session = {...params, id, amount_total: unit_amount, currency, livemode: false,
        status: "open", payment_status: "unpaid", url: "https://checkout.stripe.com/" + id};
      sessions.set(id,session);
      return session;
    },
    retrieve: async id => sessions.get(id),
    expire: async id => Object.assign(sessions.get(id), {status: "expired"}),
  }};
}, api, {"../_shared/requestBody.ts":body, "../_shared/actionLimit.ts":limit, "../_shared/checkoutOrigin.ts":origin});
const webhook = edgeHandler("stripe-webhook", class {
  webhooks = {constructEventAsync(raw, signature) {
    if (signature !== "ok") throw Error("Bad signature");
    return JSON.parse(raw);
  }};
}, api);
const site = "https://example.invalid";
async function start(input, expected = 200, token = "buyer") {
  const response = await checkout(new Request(site, {method: "POST",
    headers: {origin: site, ...(token ? {authorization: "Bearer " + token} : {})}, body: JSON.stringify(input)}));
  assert.equal(response.status, expected, JSON.stringify(input));
  return response.json();
}
async function send(session, type = "checkout.session.completed", status = 200, signature = "ok") {
  const response = await webhook(new Request(site, {method:"POST", headers:{"stripe-signature":signature},
    body: JSON.stringify({id:crypto.randomUUID(), created:1800000000, livemode:false, type, data:{object:session}})}));
  assert.equal(response.status, status, type);
}
async function order() {
  const id = crypto.randomUUID();
  await query("select reserve_checkout($1,$2)", [buyer, JSON.stringify({
    id, session:id, game:"cs2", from_rank:"A", to_rank:"B", from_index:0, to_index:1, region:"EU",
    mode:"solo", addons:[], priority:false, base:10, total:10, tier:0, member_discount:0, friend_discount:0,
    credits:0, waived:false, selection:"fixture", country:"LT", contact_email:"test@example.invalid",
    payment_currency:"cad", payment_cents:1480,
  })]);
  await query("select settle_checkout($1,$2,$3,1480,'cad',$4,false)", [id,id,buyer,"pi_order_"+id]);
  await login(booster);
  await query("select claim_order($1)",[id]);
  await login("");
  return id;
}
const complete = async id => {
  await login(booster);
  assert.equal((await query("select booster_complete_order($1,'Order complete',$2) result", [id,await stageProof(db,id,booster)]))[0].result,"completed");
  await login("");
};
const lastSession = () => [...sessions.values()].at(-1);
const paid = session => ({...session, status:"complete", payment_status:"paid", payment_intent:"pi_"+session.id});
const refund = session => send({object:"charge",id:"ch_"+session.id,livemode:false,amount_captured:session.amount_total,
  amount_refunded:100, currency:session.currency, payment_intent:session.payment_intent, status:"succeeded"}, "charge.refunded");

try {
  await db.exec("grant usage on schema auth to authenticated");
  await query("insert into auth.users(id) values($1),($2),($3),($4)", [buyer,booster,admin,stranger]);
  await query("insert into user_roles(user_id,role) values($1,'booster'),($2,'admin')", [booster,admin]);
  await query("insert into booster_profiles(user_id,display_name,is_verified) values($1,'Fixture',true)", [booster]);
  await query("insert into booster_regions(user_id,region) values($1,'EU')",[booster]);
  const orderId = await order();
  const input = {orderId, action:"start", cents:1234, currency:"cad", recipient:"booster"};
  await start(input,401,"");
  await start(input,409);
  await complete(orderId);
  await start(input,409,"stranger");
  for (const patch of [{cents:99},{cents:1.2},{cents:50001},{recipient:"someone"},{transfer_data:{destination:"acct_fake"}},{boosterId:stranger}])
    await start({...input,...patch},400);
  await start({...input,currency:"usd"},409);
  assert.equal(calls.length,0);
  await start(input);
  const first = lastSession();
  assert.deepEqual(first.payment_intent_data,{metadata:first.metadata});
  assert.equal(first.transfer_data,undefined);
  assert.equal(first.success_url,site+"/orders/"+orderId+"?tip=return#order-tip");
  assert.equal((await mine(buyer))[0].state,"open");
  assert.deepEqual(await mine(booster),[]);
  assert.deepEqual(await mine(stranger),[]);
  assert.deepEqual(await reviews(admin),[]);
  const pending = {orderId, tipId:first.client_reference_id};
  await start(input,409);
  assert.equal((await start({...pending,action:"resume"})).url,first.url);
  await start({...pending,action:"cancel"});
  assert.equal(first.status,"expired");
  assert.deepEqual(await mine(buyer),[]);
  await start(input);
  const second = paid(lastSession());
  const tid = second.client_reference_id;
  await send(first,"checkout.session.expired");
  await send(second,undefined,400,"bad");
  await send({...second,currency:"usd"},undefined,500);
  await send({...second,amount_total:9},undefined,500);
  await send({...second,id:"cs_other"},undefined,500);
  await send({...second,metadata:{...second.metadata,user_id:stranger}},undefined,500);
  await send({...second,payment_status:"unpaid"});
  assert.equal((await mine(buyer))[0].state,"processing");
  await assert.rejects(review(admin,tid,"approved"),/unavailable/);
  await send(second,"checkout.session.async_payment_succeeded");
  await send(second);
  await send({...second,payment_status:"unpaid"},"checkout.session.async_payment_failed");
  await start(input,409);
  assert.equal((await mine(buyer))[0].state,"paid");
  assert.equal((await query("select id from user_notifications where user_id=$1 and kind='tipPaid'",[admin])).length,1);
  const [tip] = await reviews(admin);
  assert.equal(tip.recipient,"booster");
  assert.equal(tip.intent_id,second.payment_intent);
  assert.equal("intent_id" in (await mine(buyer))[0],false);
  assert.equal(tip.booster_id,booster);
  assert.equal(tip.amount_cents,1234);
  assert.equal(tip.decision,null);
  for (const actor of [buyer,booster,stranger]) {
    assert.deepEqual(await reviews(actor),[]);
    await assert.rejects(review(actor,tid,"approved"),/Forbidden/);
    await assert.rejects(asUser(actor,"update order_tips set decision='kept'"),/permission denied/);
    await assert.rejects(asUser(actor,"select tip_checkout_context($1,$2)",[orderId,buyer]),/permission denied/);
    await assert.rejects(asUser(actor,"select settle_tip_checkout($1,$2,$3,'x',1234,'cad','pi_x','paid')",[tid,orderId,buyer]),/permission denied/);
    await assert.rejects(asUser(actor,"select bind_tip_checkout($1,$2,$3,$4,'team',1234,'cad','cs_y')",[tid,orderId,buyer,booster]),/permission denied/);
  }
  await assert.rejects(review(admin,tid,"sent","bad"),/Invalid tip/);
  const dispute = {object:"dispute",id:"dp_tip",charge:"ch_tip",livemode:false,amount:1234,currency:"cad",
    payment_intent:second.payment_intent,status:"needs_response",evidence_details:{}};
  await send(dispute,"charge.dispute.created");
  await assert.rejects(review(admin,tid,"approved"),/unavailable/);
  await send({...dispute,status:"won"},"charge.dispute.closed");
  await send(dispute,"charge.dispute.updated");
  await review(admin,tid,"approved");
  await assert.rejects(review(admin,tid,"kept"),/Invalid tip/);
  await assert.rejects(review(admin,tid,"sent"," "),/Invalid tip/);
  await review(admin,tid,"sent","manual-1");
  await assert.rejects(review(admin,tid,"sent","manual-2"),/unavailable/);
  await send(second);
  assert.deepEqual(await query("select reviewed_by,recorded_by,payout_reference from order_tips where id=$1",[tid]),
    [{reviewed_by:admin,recorded_by:admin,payout_reference:"manual-1"}]);
  assert.deepEqual(await query("select net_amount::int as amount,platform_fee::int as fee from booster_earnings where order_id=$1",[orderId]),[{amount:6,fee:4}]);

  for (const when of ["none","before","after"]) {
    await db.exec("truncate edge_action_usage");
    const id = await order();
    await complete(id);
    const team = {...input,orderId:id,recipient:"team"};
    await start(team);
    await send(lastSession(),"checkout.session.async_payment_failed");
    await start(team);
    const session = paid(lastSession());
    if (when === "before") await refund(session);
    await send(session);
    if (when === "after") await refund(session);
    const row = (await reviews(admin)).find(item => item.order_id === id);
    assert.equal(row.recipient,"team");
    assert.equal(row.on_hold,when !== "none");
    if (when === "none") {
      await review(admin,row.id,"kept");
      await assert.rejects(review(admin,row.id,"approved"),/Invalid tip/);
    } else await assert.rejects(review(admin,row.id,"approved"),/unavailable/);
  }
  assert.deepEqual(await query("select * from order_holds"),[]);
  assert.deepEqual(await query("select * from stripe_event_inbox where status='unmatched'"),[]);
  console.log("Tip checkout, webhook, risk holds, permissions and manual decisions passed.");
} finally { await db.close(); }
