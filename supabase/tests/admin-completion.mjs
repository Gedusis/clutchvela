import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { paymentDatabase } from "./payment-db.mjs";

const db = await paymentDatabase();
const query = async (sql,args=[]) => (await db.query(sql,args)).rows;
const scalar = async (sql,args) => Object.values((await query(sql,args))[0])[0];
async function as(actor,sql,args=[]) {
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [actor]);
  await db.exec("set role authenticated");
  try {return await query(sql,args);}
  finally {await db.exec("reset role");await db.query("select set_config('request.jwt.claim.sub','',false)");}
}
try {
  await db.exec(readFileSync("supabase/tests/payment-holds.sql","utf8"));
  const [{owner_id:admin,staff,buyer,oid}]=await query("select * from actors");
  const pending=await scalar("select id from orders where status='pending' limit 1");
  const path=oid+"/"+admin+"/"+randomUUID()+".png";
  const message="Your order is complete. Thank you for playing with ClutchVela!";
  const complete=async ({actor=admin,id=oid,expected=null,booster=null,manual=booster===null,body=message,image=null}={})=>
    (await as(actor,"select admin_complete_order($1,$2,$3,$4,$5,$6) result",[id,expected,booster,manual,body,image]))[0].result;
  const eligible=actor=>as(actor,"select user_id from admin_completion_boosters($1)",[oid]);
  const count=table=>scalar("select count(*)::int from "+table+" where order_id=$1",[oid]);
  const clean=async()=>{
    assert.equal(await count("order_messages"),1,"Only the initial welcome remains");
    for(const table of ["order_attachments","booster_earnings"]) assert.equal(await count(table),0,table);
    assert.equal(await scalar("select status from orders where id=$1",[oid]),"in_progress");
  };
  await query("update orders set status='in_progress' where id=$1",[oid]);
  await query("update booster_profiles set main_games=array['Valorant'] where user_id=$1",[staff]);
  for(const actor of [buyer,staff]) {
    await assert.rejects(complete({actor}),/Forbidden/);
    await assert.rejects(eligible(actor),/Forbidden/);
  }
  assert.equal(await complete({id:pending}),"changed");
  assert.deepEqual(await eligible(admin),[]);
  assert.equal(await complete({booster:staff}),"ineligible");
  await query("update booster_profiles set main_games=array['CS2'] where user_id=$1",[staff]);
  assert.deepEqual(await eligible(admin),[{user_id:staff}]);
  await query("update booster_regions set region='NA' where user_id=$1",[staff]);
  assert.equal(await complete({booster:staff}),"ineligible");
  await query("update booster_regions set region='EU' where user_id=$1",[staff]);
  await query("update booster_profiles set is_active=false where user_id=$1",[staff]);
  assert.equal(await complete({booster:staff}),"ineligible");
  await query("update booster_profiles set is_active=true where user_id=$1",[staff]);
  assert.equal(await complete({manual:false}),"changed");
  assert.equal(await complete({body:"Contact me on Discord"}),"contact");
  assert.equal(await complete({image:path}),"image");
  await query("insert into storage.objects(bucket_id,name,metadata) values ('order-attachments',$1,jsonb_build_object('mimetype','image/png'))",[path]);
  assert.equal(await complete({image:path.replace(admin,buyer)}),"image");
  await query("insert into order_holds(order_id,reason,source_object_id) values($1,'dispute','fixture')",[oid]);
  assert.equal(await complete({image:path}),"held");
  await query("delete from order_holds where order_id=$1",[oid]);
  // Prove that a failure after writing the message rolls back both the file and chat rows.
  await db.exec("alter table orders add constraint simulate_failure check(status <> 'completed')");
  await assert.rejects(complete({image:path}),/simulate_failure/);
  await db.exec("alter table orders drop constraint simulate_failure");
  await clean();
  await db.exec("begin");
  await query("update orders set booster_id=$1 where id=$2",[staff,oid]);
  assert.equal(await complete(),"changed");
  assert.equal(await complete({expected:staff}),"changed");
  assert.equal(await complete({booster:staff,expected:staff}),"completed");
  assert.equal(await count("booster_earnings"),1);
  await db.exec("rollback");
  for (const [price,currency,cents,override,net,fee] of [
    [27,"usd",2916,0,16.20,10.80],
    [27.01,"eur",2701,0,16.21,10.80],
    [27,"eur",2700,19,19,8],
  ]) {
    await db.exec("begin");
    await query("update orders set base_price=$1,total_price=$1,payment_currency=$2,payment_cents=$3,booster_payout=$4 where id=$5",
      [price,currency,cents,override,oid]);
    assert.equal(await complete({booster:staff}),"completed");
    const [row]=await query("select gross_amount,net_amount,platform_fee,status,paid_at from booster_earnings where order_id=$1",[oid]);
    assert.deepEqual([Number(row.gross_amount),Number(row.net_amount),Number(row.platform_fee),row.status,row.paid_at],
      [price,net,fee,"pending",null]);
    await db.exec("rollback");
  }
  await db.exec("begin");
  assert.equal(await complete({booster:staff,image:path}),"completed");
  assert.equal(await complete({booster:staff,image:path}),"changed");
  assert.equal(await count("booster_earnings"),1);
  assert.equal(await scalar("select booster_id from booster_earnings where order_id=$1",[oid]),staff);
  assert.equal(await count("order_messages"),2);
  await db.exec("rollback");
  await clean();
  assert.equal(await complete({image:path}),"completed");
  assert.equal(await complete({image:path}),"changed");
  assert.equal(await count("booster_earnings"),0);
  assert.equal(await count("order_attachments"),1);
  assert.deepEqual(await as(buyer,"select message,completion_image,sender_role from order_messages where order_id=$1 and sender_role<>'order_welcome'",[oid]),
    [{message,completion_image:path,sender_role:"admin"}]);
  assert.deepEqual(await as(staff,"select * from order_messages where order_id=$1",[oid]),[]);
  assert.deepEqual(await query("select status,progress_pct,booster_id from orders where id=$1",[oid]),
    [{status:"completed",progress_pct:100,booster_id:null}]);
  assert.equal(await scalar("select count(*)::int from user_notifications where user_id=$1 and kind='orderStatus' and details->>'status'='completed'",[buyer]),1);
  console.log("Admin completion verified for private evidence, assignments, payment guards, earnings, notifications and duplicate submissions.");
} finally { await db.close(); }
