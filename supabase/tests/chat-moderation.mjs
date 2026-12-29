import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { paymentDatabase } from "./payment-db.mjs";

const db = await paymentDatabase();
async function asUser(actor, sql, args = []) {
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [actor]);
  await db.exec("set role authenticated");
  try {
    return (await db.query(sql, args)).rows;
  } finally {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub','',false)");
  }
}

try {
  await db.exec(readFileSync("supabase/tests/payment-holds.sql","utf8"));
  await db.exec("grant usage on schema auth to authenticated; grant select on storage.objects to authenticated");
  const [{ buyer, staff, owner_id: admin, oid }] = (await db.query("select * from actors")).rows;
  const outsider = randomUUID();
  const send = async (actor, body) => (await asUser(actor, "select send_order_message($1,$2) as result", [oid,body]))[0].result;
  const receipt = actor => asUser(actor,"select contact_email,discord_handle from order_receipts where id=$1",[oid]);
  const reviews = actor => asUser(actor,"select * from admin_chat_reviews");
  const report = (actor,id) => asUser(actor,"select report_order_message($1,'other')",[id]);
  const review = (actor,id,decision) => asUser(actor,"select review_chat_flag($1,$2)",[id,decision]);

  const [secondAdmin,applicant]=[randomUUID(),randomUUID()];
  for (const id of [secondAdmin,applicant]) {
    await db.query("insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())",[id,id+"@example.invalid"]);
  }
  await db.query("insert into user_roles(user_id,role) values($1,'admin')",[secondAdmin]);
  const chat=actor=>asUser(actor,"select sender_role from order_messages where order_id=$1 order by created_at",[oid]);
  const welcomes=()=>asUser(buyer,"select id,sender_id,admin_requested,message from order_messages where order_id=$1 and sender_role='order_welcome'",[oid]);
  const [welcome]=await welcomes();
  assert.ok(welcome);
  assert.equal(welcome.sender_id,null);
  assert.equal(welcome.admin_requested,false);
  assert.match(welcome.message,/^Welcome to ClutchVela!/);
  assert.deepEqual(await chat(admin),[{sender_role:"order_welcome"}]);
  assert.deepEqual(await asUser(outsider,"select * from order_messages"),[]);
  assert.deepEqual((await db.query("select kind from user_notifications where kind in ('adminOrder','boostMessage')")).rows,[]);
  await db.query("select settle_checkout(oid,oid::text,buyer,1000,'eur','pi_a',false) from actors");
  assert.deepEqual(await welcomes(),[welcome]);
  const [{id:pending}]=(await db.query("select id from orders where status='pending'")).rows;
  const unpaid=()=>asUser(buyer,"select id from order_messages where order_id=$1",[pending]);
  assert.deepEqual(await unpaid(),[]);
  await db.query("select settle_checkout($1,$2,$3,1000,'eur',null,true)",[pending,pending,buyer]);
  assert.deepEqual(await unpaid(),[]);
  for (const actor of [buyer,admin]) {
    await assert.rejects(asUser(actor,"insert into order_messages(order_id,sender_role,message) values ($1,'order_welcome','fake')",[oid]),/permission denied/);
    await assert.rejects(asUser(actor,"select edit_order_message($1,'fake')",[welcome.id]),/Forbidden/);
  }
  assert.equal(await send(buyer,"Please send me an update on CV-12345678. Clip https://dropbox.com/clip"),"sent");
  assert.equal(await send(secondAdmin,"Keep tips on ClutchVela."),"sent");
  assert.equal((await chat(admin)).length,3);
  assert.deepEqual(await chat(staff),[]);
  await assert.rejects(send(staff,"Before claiming"),/Forbidden/);

  const regions=(actor)=>asUser(actor,"select region from booster_regions where user_id=$1 order by region",[staff]);
  const setRegion=(actor,region,value)=>asUser(actor,"select set_booster_region($1,$2,$3)",[staff,region,value]);
  const available=actor=>asUser(actor,"select id from available_boosts()");
  assert.deepEqual(await available(staff),[{id:oid}]);
  assert.deepEqual(await regions(outsider),[]);
  assert.deepEqual(await regions(staff),[{region:"EU"}]);
  await assert.rejects(setRegion(staff,"NA",true),/Forbidden/);
  await assert.rejects(asUser(staff,"insert into booster_regions(user_id,region) values($1,'NA')",[staff]),/permission denied/);
  await assert.rejects(asUser(staff,"select * from available_boosts_before_regions()"),/permission denied/);
  await assert.rejects(asUser(staff,"select claim_order_before_regions($1)",[oid]),/permission denied/);
  await setRegion(admin,"EU",false);
  assert.deepEqual(await available(staff),[]);
  await setRegion(admin,"NA",true);
  assert.deepEqual(await available(staff),[]);
  assert.deepEqual(await available(admin),[{id:oid}]);
  await assert.rejects(asUser(staff,"select claim_order($1)",[oid]),/no longer available/);
  await setRegion(admin,"EU",true);
  assert.equal((await regions(admin)).length,2);
  assert.deepEqual(await available(staff),[{id:oid}]);

  const [{id:app}]=await asUser(applicant,"insert into booster_applications(user_id,display_name,peak_rank,pitch) values($1,'Sky','Diamond','[EU] Test applicant') returning id",[applicant]);
  assert.equal((await asUser(admin,"select id from user_notifications where kind='boosterApplied'")).length,1);
  // PGlite knows the text[] encoder but not the custom enum array's OID.
  const approve=(actor,list)=>asUser(actor,"select approve_booster_for_regions($1,$2::text[]::order_region[])",[app,list]);
  await assert.rejects(approve(applicant,['EU']),/Forbidden/);
  await assert.rejects(approve(admin,[]),/Choose a region/);
  await approve(admin,['NA']);
  assert.deepEqual(await asUser(applicant,"select region from booster_regions"),[{region:"NA"}]);
  assert.deepEqual(await available(applicant),[]);
  await asUser(staff, "select claim_order($1)", [oid]);
  assert.deepEqual(await chat(staff),await chat(admin));
  assert.equal(await send(staff,"Ready on 2026-12-27 at 18:30 UTC?"),"sent");
  for (const actor of [buyer,admin,secondAdmin,staff]) {
    assert.equal((await chat(actor)).length,4);
  }
  assert.equal(await send(admin,"Welcome to the order."),"sent");
  assert.equal((await chat(secondAdmin)).length,5);
  assert.deepEqual(await chat(applicant),[]);
  // Return to one administrator for the notification fan-out assertions below.
  await db.query("delete from user_roles where user_id=$1 and role='admin'",[secondAdmin]);
  await setRegion(admin,"EU",false);
  assert.deepEqual(await available(admin),[]);
  for (const actor of [buyer,admin]) assert.equal((await receipt(actor))[0].contact_email,"test@example.invalid");
  for (const actor of [staff,outsider]) assert.deepEqual(await receipt(actor),[]);
  for (const name of ["contact_email","discord_handle","account_password","*"]) {
    await assert.rejects(asUser(staff,"select "+name+" from orders where id=$1",[oid]), /permission denied/);
  }
  await assert.rejects(asUser(staff, "select release_order_internal($1)", [oid]), /permission denied/);
  await asUser(staff,"update orders set progress_pct=25 where id=$1",[oid]);
  assert.equal((await asUser(buyer,"select progress_pct from orders where id=$1",[oid]))[0].progress_pct,25);

  await assert.rejects(send(outsider,"Hello"),/Forbidden/);
  await assert.rejects(send(buyer,"  "),/Invalid message/);
  await assert.rejects(send(staff,"x".repeat(2001)),/Invalid message/);
  await assert.rejects(asUser(buyer,"insert into order_messages(order_id,sender_id,sender_role,message) values ($1,$2,'customer','unfiltered')",[oid,buyer]),/permission denied/);
  assert.equal(await send(buyer,"Riot ID is Pilot#EUW. Gold 2 to Gold 3. Any tips for me?"),"sent");

  for (const [reason,body] of [
    ["contact","test@example.invalid"], ["contact","add me on Dis\u200bcord"], ["contact","@privateHandle"],
    ["contact","+370 612 34 567"], ["contact","my name [at] mail [dot] com"], ["contact","bob at mail dot net"],
    ["contact","Tell me your full name"], ["payment","I want a direct payment"], ["payment","tip me"],
    ["payment","Send me €20"], ["payment","Pay outside ClutchVela"], ["payment","my PayPal"],
    ["payment","4111 1111 1111 1111"], ["credentials","my password is secret123"],
    ["credentials","send me the login code"], ["credentials","123456"], ["credentials","contraseña"],
    ["abuse","fuck you"], ["abuse","Halt die Fresse"]
  ]) assert.equal(await send(staff,body),reason,body);

  const messages = await asUser(admin,"select * from order_messages");
  assert.equal(messages.length,6);
  assert.deepEqual(messages.map(x=>x.sender_role).sort(),["admin","admin","booster","customer","customer","order_welcome"]);
  assert.deepEqual(await asUser(outsider,"select * from order_messages"),[]);
  const flags = await reviews(admin);
  assert.equal(flags.length,4);
  assert.ok(flags.every(r=>r.message===null && r.sender_id===staff && !r.reporter_id));
  assert.equal(JSON.stringify(flags).includes("secret123"),false);
  const notices = await asUser(admin,"select details,path from user_notifications where kind='chatAlert'");
  assert.deepEqual(notices,[{details:{number:flags[0].order_number},path:"/admin#moderation"}]);
  assert.equal((await db.query("select 1 from notification_email_queue q join user_notifications n on n.id=q.notification_id where kind='chatAlert'")).rows.length,1);

  const msg = messages.find(m=>m.sender_id===staff);
  for (const actor of [staff,outsider]) await assert.rejects(report(actor,msg.id),/Forbidden/);
  await report(buyer,msg.id);
  await report(buyer,msg.id);
  await report(staff,messages.find(m=>m.sender_id===buyer).id);
  for (const actor of [buyer,staff,outsider]) {
    assert.deepEqual(await reviews(actor),[]);
    assert.deepEqual(await asUser(actor,"select * from order_chat_flags"),[]);
    assert.deepEqual(await asUser(actor,"select id from user_notifications where kind='chatAlert'"),[]);
    await assert.rejects(review(actor,flags[0].id,"reviewed"),/Forbidden/);
  }
  const queue = await reviews(admin);
  assert.equal(queue.length,6);
  assert.equal(queue.find(r=>r.reporter_id===buyer).message,msg.message);
  await review(admin,flags[0].id,"reviewed");
  await assert.rejects(review(admin,flags[0].id,"dismissed"),/Already reviewed/);
  await review(admin,flags[1].id,"dismissed");
  const history = (await reviews(admin)).filter(r=>r.decision);
  assert.equal(history.length,2);
  assert.ok(history.every(r=>r.reviewed_by===admin && r.reviewed_at));

  assert.equal(await send(buyer,"Aldenis200609"),"sent");
  assert.equal(await send(buyer,"Code 123456"),"credentials");
  const post = (actor,parent,notify=false) => asUser(actor,
    "select send_order_message($1,'Please check this',$2,$3) as result",[oid,parent,notify]);
  await assert.rejects(post(buyer,randomUUID()),/Invalid reply/);
  assert.equal((await post(buyer,msg.id))[0].result,"sent");
  assert.equal((await asUser(staff,"select count(*)::int as n from order_messages where reply_to=$1",[msg.id]))[0].n,1);
  const edit = (actor,body)=>asUser(actor,"select edit_order_message($1,$2) as result",[msg.id,body]);
  for(const actor of [buyer,outsider,admin])await assert.rejects(edit(actor,"Spoof"),/Forbidden/);
  assert.equal((await edit(staff,"123456"))[0].result,"credentials");
  assert.equal((await edit(staff,"Ready now?"))[0].result,"sent");
  assert.equal((await edit(staff,"Stale"))[0].result,"outdated");
  for(const actor of [buyer,staff,outsider])assert.deepEqual(await asUser(actor,"select * from order_message_versions"),[]);
  assert.deepEqual(await asUser(admin,"select body from order_message_versions"),[{body:msg.message}]);
  assert.equal((await reviews(admin)).find(r=>r.reporter_id===buyer).message,msg.message);
  await assert.rejects(asUser(outsider,"select set_order_typing($1,true)",[oid]),/Forbidden/);
  await asUser(staff,"select set_order_typing($1,true)",[oid]);
  assert.deepEqual(await asUser(outsider,"select * from order_typing"),[]);
  assert.deepEqual(await asUser(buyer,"select actor from order_typing where until_at>now()"),[{actor:staff}]);
  await asUser(staff,"select set_order_typing($1,false)",[oid]);
  assert.deepEqual(await asUser(buyer,"select actor from order_typing where until_at>now()"),[]);
  assert.equal((await asUser(admin,"select order_has_login($1) as value",[oid]))[0].value,false);

  const endpoint="https://fcm.googleapis.com/fcm/send/test";
  const register=(actor,url)=>asUser(actor,"select register_admin_push($1,$2,$3)",[url,"A".repeat(87),"B".repeat(22)]);
  await assert.rejects(register(buyer,endpoint),/Forbidden/);
  await assert.rejects(register(admin,"https://example.invalid/send"),/check constraint/);
  await register(admin,endpoint);
  assert.deepEqual(await asUser(admin,"select admin_push_enabled($1) as value",[endpoint]),[{value:true}]);
  await assert.rejects(asUser(admin,"select * from claim_admin_push()"),/permission denied/);
  const requests=()=>asUser(admin,"select kind,path from user_notifications where kind like 'admin%' and read_at is null order by kind");
  assert.deepEqual(await requests(),[]);
  await post(staff,null,true);
  await post(buyer,messages.find(m=>m.sender_id===admin).id);
  assert.deepEqual(await requests(),[{kind:"adminOrder",path:"/orders/"+oid+"#order-chat"}]);

  const [{id:ticket}]=await asUser(buyer,"insert into support_threads(user_id,subject) values ($1,'Support') returning id",[buyer]);
  const support=(question,order)=>asUser(buyer,
    "insert into support_messages(thread_id,sender_id,sender_role,message,order_id) values ($1,$2,'customer',$3,$4)",[ticket,buyer,question,order]);
  await support("When can we start?",randomUUID());
  const info=(actor,id)=>asUser(actor,"select * from admin_ticket_context($1)",[id]);
  assert.deepEqual(await info(buyer,ticket),[]);
  assert.equal((await info(admin,ticket))[0].linked,false);
  await db.query("update support_threads set status='closed' where id=$1",[ticket]);
  await db.query("update user_notifications set read_at=now() where kind='adminSupport'");
  await support("This order",oid);
  assert.equal((await asUser(admin,"select count(*)::int as n from user_notifications where kind='adminSupport' and read_at is null"))[0].n,1);
  const [detail]=await info(admin,ticket);
  assert.equal(detail.order_id,oid);
  assert.equal(detail.linked,true);
  assert.equal(detail.first_question,"When can we start?");
  assert.equal(detail.email,buyer+"@example.invalid");
  const [{id:contact}]=(await db.query("select submit_contact('Guest','guest@example.invalid','Question','Hello') as id")).rows;
  assert.equal((await info(admin,contact))[0].email,"guest@example.invalid");
  assert.deepEqual(await requests(),[
    {kind:"adminContact",path:"/admin/support?ticket="+contact},
    {kind:"adminOrder",path:"/orders/"+oid+"#order-chat"},
    {kind:"adminSupport",path:"/admin/support?ticket="+ticket},
  ]);
  assert.equal((await db.query("select * from notification_email_queue q join user_notifications n on n.id=q.notification_id where kind like 'admin%'")).rows.length,4);
  const claim=async()=>(await db.query("select * from claim_admin_push()")).rows;
  const jobs=await claim();
  assert.equal(jobs.length,3);
  assert.deepEqual(await claim(),[]);
  await db.query("select finish_admin_push($1,false)",[jobs[0].token]);
  assert.equal((await db.query("select * from admin_push_jobs")).rows.length,2);
  await db.query("select finish_admin_push($1,true)",[jobs[1].token]);
  assert.deepEqual((await db.query("select * from admin_push_devices")).rows,[]);
  assert.deepEqual((await db.query("select * from admin_push_jobs")).rows,[]);

  const result = await asUser(staff,"select release_order($1)",[oid]);
  assert.deepEqual(await welcomes(),[welcome]);
  assert.ok(!JSON.stringify(result).includes("test@example.invalid"));
  await assert.rejects(send(staff,"Still here?"),/Forbidden/);
  await assert.rejects(report(staff,messages.find(m=>m.sender_id===buyer).id),/Forbidden/);
  assert.deepEqual(await asUser(staff,"select * from order_messages"),[]);
  await register(admin,endpoint);
  await db.query("delete from user_roles where user_id=$1 and role='admin'",[admin]);
  assert.deepEqual((await db.query("select * from admin_push_devices")).rows,[]);
  assert.deepEqual((await db.query("select * from notification_email_queue q join user_notifications n on n.id=q.notification_id where kind like 'admin%' and q.state='pending'")).rows,[]);
  console.log("Order chat, support context, admin email and push queues passed");
} finally {
  await db.close();
}
