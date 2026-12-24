import assert from "node:assert/strict";
import fs from "node:fs";
import {paymentDatabase} from "./payment-db.mjs";
import {edgeHandler} from "./edge-handler.mjs";

const db = await paymentDatabase();
let fail = false;
const webhook = edgeHandler("stripe-webhook", class {
  webhooks = {constructEventAsync(raw, signature) {
    if (signature !== "ok") throw Error("sensitive fixture");
    return JSON.parse(raw);
  }};
}, {rpc(name,{p}) {
  assert.equal(name,"record_payment_issue");
  return {throwOnError: async () => {
    if (fail) throw Error("sensitive fixture");
    return db.query("select record_payment_issue($1)",[JSON.stringify(p)]);
  }};
}});
const scalar = async sql => Object.values((await db.query(sql)).rows[0])[0];
const charge = {object:"charge",id:"ch_a",amount_captured:1000,amount_refunded:300,
  currency:"eur",payment_intent:"pi_a",livemode:false,status:"succeeded"};
const dispute = {object:"dispute",id:"dp_a",charge:"ch_a",payment_intent:"pi_a",amount:1000,
  currency:"eur",livemode:false,status:"needs_response",evidence_details:{due_by:1900000000}};
async function send(id,obj=charge,type="charge.refunded",signature="ok",status=200) {
  const res = await webhook(new Request("https://example.invalid",{
    method:"POST",headers:{"stripe-signature":signature},
    body:JSON.stringify({id,type,created:1800000000,livemode:obj.livemode,data:{object:obj}}),
  }));
  assert.equal(res.status,status,id);
  assert.doesNotMatch(await res.text(),/sensitive|pi_a|ch_a|dp_a/);
}
const holds="select count(*)::int from order_holds where released_at is null";
try {
  await db.exec(fs.readFileSync("supabase/tests/payment-holds.sql","utf8"));
  await send("bad",charge,undefined,"invalid",400);
  fail=true;
  await send("retry",charge,undefined,"ok",500);
  fail=false;
  assert.equal(await scalar("select count(*)::int from stripe_event_inbox"),0);
  await send("retry");
  await send("retry");
  assert.equal(await scalar("select count(*)::int from stripe_event_inbox"),1);
  assert.equal(await scalar(holds),1);
  assert.equal(await scalar("select reason from order_holds"),"partial_refund");
  await send("duplicate");
  assert.equal(await scalar("select count(*)::int from notification_email_queue join user_notifications on notification_id=id where kind='refundAlert'"),1);
  await send("full",{...charge,amount_refunded:1000});
  await send("late");
  assert.equal(await scalar("select amount_cents::int from order_payment_events"),1000);
  assert.equal(await scalar(holds),1);
  for(const [idx,patch] of [{payment_intent:"pi_unknown"},{livemode:true},{invoice:"in_x"},{currency:"usd"},{amount_captured:999},{payment_intent:"pi_pending"}].entries())
    await send("unknown"+idx,{...charge,...patch});
  assert.equal(await scalar("select count(*)::int from stripe_event_inbox where status='unmatched'"),6);
  assert.equal(await scalar("select count(*)::int from user_notifications where kind='unmatchedAlert'"),6);
  await send("open",dispute,"charge.dispute.created");
  await send("change",dispute,"charge.dispute.updated");
  assert.equal(await scalar(holds),2);
  await send("win",{...dispute,status:"won"},"charge.dispute.closed");
  await send("old",dispute,"charge.dispute.created");
  assert.equal(await scalar(holds),1);
  await db.exec(fs.readFileSync("supabase/tests/payment-authority.sql","utf8"));
  assert.equal(await scalar(holds),0);
  const second={...dispute,id:"dp_b"};
  await send("again",second,"charge.dispute.created");
  await send("loss",{...second,status:"lost"},"charge.dispute.closed");
  assert.equal(await scalar(holds),1);
  assert.equal(await scalar("select action from order_payment_issues where hold_id is not null"),"lost");
  assert.equal(await scalar("select count(*)::int from user_notifications where kind='lossAlert'"),1);
  await db.exec("select review_payment_hold(id,'cancel','reviewed') from order_holds where released_at is null");
  assert.equal(await scalar("select status from orders where stripe_payment_intent_id='pi_a'"),"cancelled");
  assert.equal(await scalar(holds),1);
  assert.equal(await scalar("select count(*)::int from token_ledger"),0);
  // The pending fixture is €10 internally. A CAD refund must match the CAD
  // capture, and the admin view must report both amounts in the same units.
  await db.exec(`update orders set payment_currency='cad',payment_cents=1480 where status='pending';
    select settle_checkout(id,stripe_session_id,user_id,1480,'cad','pi_cad',false)
    from orders where status='pending';`);
  const cad={...charge,id:"ch_cad",payment_intent:"pi_cad",currency:"cad",amount_captured:1480,amount_refunded:1200};
  await send("wrong_currency",{...cad,currency:"usd"});
  assert.equal(await scalar("select status from stripe_event_inbox where event_id='wrong_currency'"),"unmatched");
  await send("cad_partial",cad);
  assert.equal(await scalar("select captured_cents::int from order_payment_issues where object_id='ch_cad' and reason='partial_refund'"),1480);
  await send("cad_full",{...cad,amount_refunded:1480});
  assert.equal(await scalar("select reason from order_payment_issues where object_id='ch_cad'"),"refund");
  await send("cad_dispute",{...dispute,id:"dp_cad",charge:cad.id,payment_intent:"pi_cad",amount:1480,currency:"cad"},"charge.dispute.created");
  assert.equal(await scalar("select amount_cents::int from order_payment_issues where object_id='dp_cad'"),1480);
} finally { await db.close(); }
