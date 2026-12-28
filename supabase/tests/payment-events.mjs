import assert from "node:assert/strict";
import {paymentDatabase} from "./payment-db.mjs";
import {edgeHandler} from "./edge-handler.mjs";

const db = await paymentDatabase();
const buyer = crypto.randomUUID(), other = crypto.randomUUID();
const one = async (sql, args) => (await db.query(sql,args)).rows[0];
let calls = 0, expectedBody;
const webhook = edgeHandler("stripe-webhook", class {
  webhooks = {
    async constructEventAsync(raw,signature,secret) {
      assert.equal(raw,expectedBody);
      assert.equal(secret,"fixture");
      if(signature!=="accepted") throw Error("Rejected by mock");
      return JSON.parse(raw);
    },
  };
}, {
  rpc(name,args) {
    assert.equal(name,"settle_checkout");
    calls++;
    return {throwOnError:()=>db.query("select settle_checkout($1,$2,$3,$4,$5,$6,$7)",
      [args.oid,args.sid,args.buyer,args.cents,args.currency,args.intent,args.expired])};
  },
});

async function reserve(extra={}) {
  const id=crypto.randomUUID(), session="cs_"+id;
  const details={id,session,game:"cs2",from_rank:"Premier 5000",to_rank:"Premier 6000",
    from_index:0,to_index:1,region:"EU",mode:"solo",addons:[],priority:false,base:10,total:10,
    tier:0,member_discount:0,friend:"",pct:0,friend_discount:0,credits:0,waived:false,
    contact_email:"test@example.invalid",country:"LT",selection:"fixture",...extra};
  await db.query("select reserve_checkout($1,$2)",[buyer,JSON.stringify(details)]);
  return {id:session,metadata:{kind:"clutchvela_order",order_id:id,user_id:buyer},
    amount_total:details.payment_cents??1000,currency:details.payment_currency??"eur",
    livemode:false,payment_status:"paid",payment_intent:"pi_"+id};
}
async function deliver(session,type="completed",signature="accepted",expectedStatus=signature==="accepted"?200:400) {
  expectedBody=JSON.stringify({id:"evt_"+session.id+"_"+type,livemode:false,type:"checkout.session."+type,data:{object:session}},null,2)+"\n";
  const response=await webhook(new Request("https://example.invalid",{
    method:"POST",headers:signature?{"stripe-signature":signature}:{},body:expectedBody,
  }));
  assert.equal(response.status,expectedStatus);
  if(expectedStatus===500) assert.deepEqual(await response.json(),{error:"Service unavailable"});
}
async function state(session,status="pending") {
  const paid=status==="paid"?1:0;
  const row=await one(`select status,
    (select count(*)::int from transitions where oid=o.id) as changes,
    (select count(*)::int from order_status_events where order_id=o.id and status='paid') as history,
    (select count(*)::int from token_ledger where order_id=o.id and reason='boost_purchase') as awards
    from orders o where id=$1`,[session.metadata.order_id]);
  assert.deepEqual(row,{status,changes:status==="pending"?0:1,history:paid,awards:0});
}
try {
  await db.query("insert into auth.users(id) values($1),($2)",[buyer,other]);
  // Count actual updates independently of the application's audit entries.
  await db.exec(`create temp table transitions(oid uuid);
    create function pg_temp.record_change() returns trigger language plpgsql as $$
    begin insert into transitions values(new.id); return new; end $$;
    create trigger count_payment_updates after update on orders for each row
    when (old.status is distinct from new.status) execute function pg_temp.record_change();`);
  const order=await reserve();
  await deliver(order,"completed",null);
  await deliver(order,"completed","invalid");
  const unpaid={...order,payment_status:"unpaid"};
  await deliver(unpaid);
  await deliver({...order,livemode:true},"completed","accepted",400);
  await deliver(unpaid,"async_payment_succeeded");
  assert.equal(calls,0);
  await state(order);
  for(const patch of [{amount_total:999},{currency:"usd"},{id:"cs_other"},
    {metadata:{...order.metadata,user_id:other}}]){
    await deliver({...order,...patch},"completed","accepted",500);
    await state(order);
  }
  await deliver(order);
  await state(order,"paid");
  await deliver(order);
  await deliver({...unpaid,payment_intent:null},"expired");
  await state(order,"paid");
  const delayed=await reserve();
  await deliver({...delayed,payment_status:"unpaid"});
  await deliver(delayed,"async_payment_succeeded");
  await deliver(delayed,"async_payment_succeeded");
  await state(delayed,"paid");

  for (const [payment_currency,payment_cents] of [["usd",1080],["cad",1480]]) {
    const paid=await reserve({payment_currency,payment_cents});
    await deliver({...paid,currency:"eur"},"completed","accepted",500);
    await deliver({...paid,amount_total:1000},"completed","accepted",500);
    await state(paid);
    await deliver({...paid,payment_status:"unpaid"});
    await state(paid);
    await deliver(paid,"async_payment_succeeded");
    await deliver(paid,"async_payment_succeeded");
    await state(paid,"paid");
    const failed=await reserve({payment_currency,payment_cents});
    await deliver({...failed,payment_status:"unpaid"},"async_payment_failed");
    await deliver({...failed,payment_status:"unpaid"},"async_payment_failed");
    await state(failed,"cancelled");
  }
  await assert.rejects(reserve({payment_currency:"usd"}), /checkout_amount_valid/);
  await assert.rejects(reserve({payment_currency:"eur",payment_cents:1}), /checkout_amount_valid/);

  const pending=await reserve();
  // Give table privileges in the disposable DB so the policies actually run.
  await db.exec("grant usage on schema auth to authenticated; grant select,update on orders to authenticated");
  for(const actor of [buyer,other]){
    await db.query("select set_config('request.jwt.claim.sub',$1,false)",[actor]);
    await db.exec("set role authenticated");
    try {
      const ids=[pending.metadata.order_id,order.metadata.order_id];
      const read=await db.query("select id from orders where id in ($1,$2)",ids);
      assert.equal(read.rows.length,actor===buyer?2:0);
      for(const sql of ["status='paid'","status='completed'","status='cancelled'","total_price=1","payment_currency='usd',payment_cents=1"]){
        const result=await db.query("update orders set "+sql+" where id in ($1,$2) returning id",ids);
        assert.equal(result.rows.length,0);
      }
      await assert.rejects(db.query("select settle_checkout($1,$2,$3,1000,'eur','pi_test',false)",
        [ids[0],pending.id,buyer]),/permission denied/);
    } finally {await db.exec("reset role");}
  }
  await state(pending);
  await state(order,"paid");
  // A verified booster can claim a paid order, never a pending or already claimed one.
  const booster=crypto.randomUUID();
  await db.query("insert into auth.users(id) values($1)",[booster]);
  await db.query("insert into user_roles(user_id,role) values($1,'booster')",[booster]);
  await db.query("insert into booster_profiles(user_id,display_name,is_verified) values($1,'Fixture',true)",[booster]);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[booster]);
  await db.query("insert into booster_regions(user_id,region) values($1,'EU')",[booster]);
  const claim=session=>db.query("select claim_order($1)",[session.metadata.order_id]);
  await assert.rejects(claim(pending),/no longer available/);
  await claim(order);
  await assert.rejects(claim(order),/no longer available/);
  await deliver(order);
  assert.equal((await one("select status from orders where id=$1",[order.metadata.order_id])).status,"in_progress");
  await db.exec("reset request.jwt.claim.sub");
  await db.query(`update profiles set is_member=true,membership_tier=2,priority_boosts_remaining=1,
    priority_boosts_period_start=now(),credit_balance=5 where user_id=$1`,[buyer]);
  await db.query("insert into friend_codes(owner_id,code,discount_percent) values($1,'EXAMPLE',10)",[other]);
  const expiring=await reserve({tier:2,priority:true,waived:true,credits:2,friend:"EXAMPLE",pct:10,friend_discount:1,base:13});
  const benefits=()=>one(`select credit_balance::int as credits, priority_boosts_remaining as slots,
    redeemed_at is null and redeemed_by is null and redeemed_order_id is null as available,
    (select count(*)::int from credit_ledger where order_id=$2 and reason='checkout_expired') as releases
    from profiles cross join friend_codes where user_id=$1 and code='EXAMPLE'`,[buyer,expiring.metadata.order_id]);
  assert.deepEqual(await benefits(),{credits:3,slots:0,available:false,releases:0});
  for(let i=0;i<2;i++){
    await deliver({...expiring,payment_status:"unpaid",payment_intent:null},i===0?"async_payment_failed":"expired");
    await state(expiring,"cancelled");
    assert.deepEqual(await benefits(),{credits:5,slots:1,available:true,releases:1});
  }
  await deliver(expiring,"async_payment_succeeded");
  await state(expiring,"cancelled");
} finally { await db.close(); }
