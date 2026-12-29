import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { paymentDatabase, stageProof } from "./payment-db.mjs";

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
  const [{owner_id:owner,staff,buyer,oid}]=await query("select * from actors");
  const other=randomUUID();
  await query("insert into auth.users(id,email,email_confirmed_at) values($1,'other@example.invalid',now())",[other]);
  await query("insert into user_roles(user_id,role) values($1,'admin')",[other]);
  const settings=async actor=>(await as(actor,"select admin_alert_settings() as config"))[0].config;
  const set=(actor,topic,channel,value)=>as(actor,"select set_admin_alert($1,$2,$3)",[topic,channel,value]);
  const test=(actor,endpoint)=>as(actor,"select test_admin_alert($1)",[endpoint]);
  const count=async kind=>scalar("select count(*)::int from user_notifications where kind=$1",[kind]);
  assert.equal(await count("orderPaid"),1);
  assert.equal((await settings(owner)).topics.paid.phone,false);
  assert.equal((await settings(owner)).topics.site.email,true);
  for(const sql of ["select admin_alert_settings()","select test_admin_alert()","select set_admin_alert('site','email',false)",
    "select * from admin_alert_preferences","select run_admin_monitor()","select admin_payment_signal('webhook',false)",
    "select emit_admin_event('siteDown','/admin')","select * from claim_admin_push_batch()"]) await assert.rejects(as(buyer,sql),/Forbidden|permission denied/);
  await assert.rejects(set(owner,"bad","email",false),/Invalid preference/);
  await set(owner,"site","email",false);
  await set(other,"site","phone",false);
  assert.equal((await settings(other)).topics.site.email,true);
  const register=(actor,endpoint)=>as(actor,"select register_admin_push($1,$2,$3)",[endpoint,"A".repeat(87),"B".repeat(22)]);
  const phone="https://web.push.apple.com/test";
  await register(owner,phone);
  await register(other,phone+"2");
  await assert.rejects(test(other,phone),/Destination unavailable/);
  await test(owner,phone);
  await test(other,null);
  await assert.rejects(test(owner,phone),/Rate limited/);
  const claim=()=>query("select * from claim_admin_push()");
  const jobs=await claim();
  assert.equal(jobs.length,1);
  assert.equal(jobs[0].kind,"noticeTest");
  assert.equal(jobs[0].endpoint,phone);
  assert.equal(await scalar("select count(*)::int from notification_email_queue q join user_notifications n on n.id=q.notification_id where kind='emailTest' and user_id=$1",[other]),1);
  const site=ok=>query("select admin_check_result('site',$1,2)",[ok]);
  await site(false);
  assert.equal(await count("siteDown"),0);
  await site(false);await site(false);
  assert.equal(await count("siteDown"),2);
  assert.deepEqual((await claim()).map(j=>j.endpoint),[phone]);
  assert.deepEqual(await query("select user_id from notification_email_queue q join user_notifications n on n.id=q.notification_id where kind='siteDown'"),[{user_id:other}]);
  await site(true);await site(true);
  assert.equal(await count("siteUp"),2);
  await set(owner,"site","phone",false);
  assert.deepEqual(await claim(),[]);
  await query("select admin_payment_signal('failed',false,'evt_fixture')");
  await query("select admin_payment_signal('failed',false,'evt_fixture')");
  assert.equal(await count("paymentFailed"),2);
  await set(other,"claimed","email",true);
  await as(staff,"select claim_order($1)",[oid]);
  assert.equal(await count("orderClaimed"),2);
  assert.deepEqual(await query("select user_id from notification_email_queue q join user_notifications n on n.id=q.notification_id where kind='orderClaimed'"),[{user_id:other}]);
  await query("update orders set eta_at=now()-interval '5 minutes' where id=$1",[oid]);
  await db.exec("select check_admin_backlog();select check_admin_backlog();");
  assert.equal(await count("orderOverdue"),2);
  await as(staff,"select booster_complete_order($1,'Order complete',$2)",[oid,await stageProof(db,oid,staff)]);
  assert.equal(await count("orderFinished"),2);
  await query("insert into reviews(order_id,user_id,rating) values($1,$2,5)",[oid,buyer]);
  assert.equal(await count("reviewPosted"),2);
  await query("delete from user_roles where user_id=$1 and role='admin'",[other]);
  assert.equal(await scalar("select count(*)::int from admin_push_devices where admin_id=$1",[other]),0);
  assert.equal(await scalar("select count(*)::int from notification_email_queue q join user_notifications n on n.id=q.notification_id where user_id=$1 and q.state='pending'",[other]),0);
  // Simulate Pages returning HTML for a missing JS file and the protected worker going offline.
  await db.exec(`
    create schema if not exists extensions;
    create schema cv_delivery;
    create table monitor_fixture(healthy boolean);
    insert into monitor_fixture values (false);
    create function extensions.http_set_curlopt(text,text) returns boolean language sql as 'select true';
    create function extensions.http_get(url text) returns table(status int, content_type text, content text)
    language sql as $$
      select 200,case when url like '%.js' and healthy then 'application/javascript' else 'text/html' end,
        case when url like '%.js' then repeat('x',160) else '<script src="/assets/index-test.js"></script>' end
        from monitor_fixture
    $$;
    create function cv_delivery.notify_customers(force_check boolean) returns int language plpgsql as $$
    begin
      if not force_check or not (select healthy from monitor_fixture) then raise exception 'offline'; end if;
      return 0;
    end $$;
    select run_admin_monitor(); select run_admin_monitor(); select run_admin_monitor();
  `);
  assert.equal(await count("backendDown"),1);
  assert.equal(await count("siteDown"),3);
  await db.exec("update monitor_fixture set healthy=true;select run_admin_monitor();select run_admin_monitor();");
  assert.equal(await count("backendUp"),1);
  assert.equal(await count("siteUp"),3);
  assert.equal((await settings(owner)).checks.site.failures,0);
  console.log("Admin defaults, settings isolation, event delivery, test targeting, incidents, recovery, deduplication and revocation passed.");
} finally { await db.close(); }
