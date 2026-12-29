// Run with node supabase/tests/order-access.mjs. No network or live accounts.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { paymentDatabase, stageProof } from "./payment-db.mjs";

const db = await paymentDatabase();
const query = async (sql, args = []) => (await db.query(sql, args)).rows;
let scenario = false;
async function as(actor, sql, args = []) {
  // Expected permission denials must not abort the rest of a rollback scenario.
  if (scenario) await db.exec("savepoint request");
  await query("select set_config('request.jwt.claim.sub',$1,false)", [actor ?? ""]);
  await db.exec(actor ? "set role authenticated" : "set role anon");
  try { return await query(sql, args); }
  catch (error) {
    if (scenario) await db.exec("rollback to request");
    throw error;
  }
  finally {
    await db.exec("reset role");
    await query("select set_config('request.jwt.claim.sub','',false)");
    if (scenario) await db.exec("release savepoint request");
  }
}
const denied = promise => assert.rejects(promise, { code: "42501" });

try {
  await db.exec(readFileSync("supabase/tests/payment-holds.sql","utf8"));
  // Supply the Supabase platform grants missing from the in-memory Storage stub.
  await db.exec(`
    alter table storage.objects enable row level security;
    grant usage on schema auth,storage to anon,authenticated;
    grant select on storage.objects to anon,authenticated;
    grant insert on storage.objects to authenticated;
  `);
  const [{buyer, staff: first, owner_id: admin, oid}] = await query("select * from actors");
  const [other, second, support] = [randomUUID(),randomUUID(),randomUUID()];
  await query("insert into auth.users(id) values($1),($2),($3)", [other,second,support]);
  await query("insert into user_roles(user_id,role) values($1,'booster'),($2,'support')", [second,support]);
  await query("insert into booster_profiles(user_id,display_name,is_verified) values($1,'Second',true)", [second]);
  await query("update booster_profiles set main_games=array['CS2']");
  const [{id: profile}] = await query("select id from booster_profiles where user_id=$1", [first]);
  await query("insert into order_private_credentials values($1,'fixture','synthetic')", [oid]);
  const run = (actor, sql) => as(actor, sql, [oid]);
  const roster = actor => as(actor,"select id from booster_profiles where id=$1",[profile]);
  const summary = actor => as(actor,"select completed from booster_public_summary($1)",[profile]);
  const claim = actor => run(actor,"select claim_order($1)");
  const receipt = actor => run(actor,"select contact_email from order_receipts where id=$1");
  const queue = actor => as(actor,"select * from available_boosts()");
  const setRegion = actor => as(actor,"select set_booster_region($1,'EU',true)",[second]);
  const path = oid + "/" + buyer + "/career.png";
  const file = actor => as(actor,"select name from storage.objects where bucket_id='order-attachments' and name=$1",[path]);
  const login = async (actor, allowed) => {
    const rows = await run(actor,"select account_username from get_order_credentials($1)");
    assert.deepEqual(rows, allowed ? [{account_username:"fixture"}] : []);
    assert.deepEqual(await run(actor,"select order_has_login($1) present"), [{present:allowed}]);
  };

  assert.equal((await roster(null)).length,1);
  assert.equal((await summary(null)).length,1);
  for (const sql of ["select id from orders", "select message from order_messages",
    "select id from order_attachments", "select id from support_threads",
    "select id from booster_earnings", "select * from get_order_credentials(null)"]) {
    await denied(as(null,sql));
  }
  assert.deepEqual(await queue(buyer),[]);
  assert.deepEqual(await queue(second),[]);
  await denied(claim(second));
  await denied(setRegion(second));
  await denied(setRegion(buyer));
  await setRegion(admin);
  const [offer] = await queue(second);
  assert.equal(offer.id,oid);
  assert.deepEqual(Object.keys(offer).sort(), ["from_rank","game","id","mode","order_number","priority","region","to_rank","total_price"]);
  for (const actor of [buyer,first,other]) {
    await denied(as(actor,"select * from order_private_credentials"));
    await denied(as(actor,"select contact_email from orders"));
    await denied(as(actor,"select * from order_tips"));
    await denied(run(actor,"select review_order_tip($1,'approved')"));
    assert.deepEqual(await run(actor,"update orders set progress_pct=35 where id=$1 returning id"),[]);
  }
  for (const actor of [buyer,admin]) assert.equal((await receipt(actor)).length,1);
  await as(buyer,"insert into storage.objects(bucket_id,name) values('order-attachments',$1)",[path]);
  await as(buyer,"insert into order_attachments(order_id,filename,storage_path) values($1,'career.png',$2)",[oid,path]);
  assert.deepEqual(await file(null),[]);
  await run(buyer,"select send_order_message($1,'When can we start?')");
  await run(buyer,"select set_order_typing($1,true)");
  const [{id: message}] = await query("select id from order_messages where order_id=$1 and sender_role='customer'",[oid]);
  const [{ticket}] = await as(buyer,"select submit_contact('Fixture','qa@example.invalid','Question','Help please') ticket");

  const room = async (actor,visible) => {
    for (const [table,column] of [["orders","id"],["order_messages","order_id"],["order_typing","order_id"],
      ["order_status_events","order_id"],["order_attachments","order_id"]]) {
      const rows = await run(actor,"select "+column+" from "+table+" where "+column+"=$1");
      assert.equal(rows.length>0,visible,table);
    }
    assert.equal((await file(actor)).length>0,visible,"private object");
  };
  await claim(first);
  for (const actor of [other,second,support,first,buyer,admin]) {
    const participant = [buyer,admin,first].includes(actor);
    await room(actor,participant);
    await login(actor,participant);
    for (const [table,key] of [["support_threads","id"],["support_messages","thread_id"]]) {
      const rows = await as(actor,"select id from "+table+" where "+key+"=$1",[ticket]);
      assert.equal(rows.length>0,[buyer,admin,support].includes(actor),table);
    }
  }
  assert.deepEqual(await receipt(first),[]);
  // Anonymous checkout sessions still have a Supabase user ID unlike a visitor.
  await query("select set_config('request.jwt.claim.is_anonymous','true',false)");
  await room(buyer,true);
  await room(other,false);
  await login(other,false);
  await query("select set_config('request.jwt.claim.is_anonymous','false',false)");
  await run(first,"update orders set progress_pct=20 where id=$1 returning id");
  assert.deepEqual(await run(buyer,"select progress_pct from orders where id=$1"),[{progress_pct:20}]);
  await query("update orders set mode='duo' where id=$1",[oid]);
  await login(first,false);
  await query("update orders set mode='solo' where id=$1",[oid]);
  await query("update orders set closed_at=now() where id=$1",[oid]);
  for (const actor of [buyer,admin,first]) await login(actor,false);
  await query("update orders set closed_at=null where id=$1",[oid]);
  console.log("Visitor, owner, other customer, support, admin, queue, assignment and private files passed.");

  async function revoked(actor) {
    await room(actor,false);
    await login(actor,false);
    assert.deepEqual(await receipt(actor),[]);
    assert.deepEqual(await run(actor,"update orders set progress_pct=55 where id=$1 returning id"),[]);
    await denied(run(actor,"select send_order_message($1,'Update')"));
    await denied(run(actor,"select set_order_typing($1,true)"));
    await denied(as(actor,"select report_order_message($1,'other')",[message]));
    await denied(as(actor,"insert into storage.objects(bucket_id,name) values('order-attachments',$1)",[oid+"/"+actor+"/next.png"]));
    await assert.rejects(run(actor,"select record_order_status($1,'in_progress')"),/not allowed/i);
    await assert.rejects(run(actor,"select complete_order_with_payout($1)"),/not allowed/i);
    await assert.rejects(run(actor,"select release_order($1)"),/forbidden|not allowed/i);
    assert.deepEqual(await run(admin,"select status,progress_pct from orders where id=$1"),[{status:"in_progress",progress_pct:20}]);
  }
  for (const change of ["inactive","unverified","role removed"]) {
    await db.exec("begin");
    scenario = true;
    if (change==="role removed") {
      await as(admin,"delete from user_roles where user_id=$1 and role='booster'",[first]);
    } else {
      const field = change==="inactive" ? "is_active" : "is_verified";
      await as(admin,"update booster_profiles set "+field+"=false where user_id=$1",[first]);
    }
    await revoked(first);
    for (const actor of [null,other]) {
      assert.deepEqual(await roster(actor),[]);
      assert.deepEqual(await summary(actor),[]);
    }
    assert.equal((await roster(admin)).length,1);
    await room(buyer,true);
    await db.exec("rollback");
    scenario = false;
    await login(first,true);
  }
  await run(first,"select release_order($1)");
  await claim(second);
  await revoked(first);
  await room(second,true);
  await login(second,true);
  console.log("Deactivation, verification loss, role removal and reassignment passed.");

  for (const status of ["cancelled","refunded"]) {
    await db.exec("begin");
    await query("update orders set status=$1 where id=$2",[status,oid]);
    for (const actor of [second,buyer,admin]) await login(actor,false);
    await room(second,false);
    await room(buyer,true);
    await db.exec("rollback");
  }
  const proof=await stageProof(db,oid,second);
  const finish=(actor,image,body="Your boost is complete!")=>as(actor,
    "select booster_complete_order($1,$2,$3) result",[oid,body,image]).then(rows=>rows[0].result);
  await denied(run(second,"select complete_order_with_payout($1)"));
  await denied(run(second,"select record_order_status($1,'completed')"));
  await denied(finish(buyer,proof));
  assert.equal(await finish(first,proof),"changed");
  for (const invalid of [null,path,proof.replace(".png",".jpg"),await stageProof(db,oid,first)])
    assert.equal(await finish(second,invalid),"image");
  assert.equal(await finish(second,proof,"Discord: someone#1234"),"contact");
  await query("insert into order_holds(order_id,reason,source_object_id) values($1,'dispute','proof-test')",[oid]);
  assert.equal(await finish(second,proof),"held");
  await query("delete from order_holds where source_object_id='proof-test'");
  assert.deepEqual(await run(buyer,"select id from order_messages where order_id=$1 and completion_image is not null"),[]);
  assert.deepEqual(await run(second,"select id from booster_earnings where order_id=$1"),[]);
  assert.equal(await finish(second,proof),"completed");
  assert.equal(await finish(second,proof),"changed");
  for (const actor of [buyer,second,admin,first,other]) {
    const visible=[buyer,second,admin].includes(actor);
    assert.deepEqual(await run(actor,"select sender_role,completion_image from order_messages where order_id=$1 and completion_image is not null"),
      visible?[{sender_role:"booster",completion_image:proof}]:[]);
    assert.deepEqual(await as(actor,"select name from storage.objects where name=$1",[proof]),visible?[{name:proof}]:[]);
  }
  for (const actor of [second,buyer,admin]) {
    await room(actor,true);
    await login(actor,false);
  }
  const earnings = actor => run(actor,"select net_amount::float8 amount,status from booster_earnings where order_id=$1");
  await denied(run(second,"update booster_earnings set status='paid' where order_id=$1"));
  await denied(run(buyer,"update booster_earnings set status='paid' where order_id=$1"));
  for (const actor of [first,buyer,support,other]) assert.deepEqual(await earnings(actor),[]);
  for (const actor of [second,admin]) assert.deepEqual(await earnings(actor),[{amount:6,status:"pending"}]);
  await as(admin,"delete from user_roles where user_id=$1 and role='booster'",[second]);
  await room(second,false);
  assert.deepEqual(await earnings(second),[{amount:6,status:"pending"}]);
  console.log("Cancellation, refund, completed history, login expiry and private earnings passed.");
} finally {
  await db.close();
}
