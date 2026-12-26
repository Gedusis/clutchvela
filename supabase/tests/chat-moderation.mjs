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
  await db.exec("grant usage on schema auth to authenticated");
  const [{ buyer, staff, owner_id: admin, oid }] = (await db.query("select * from actors")).rows;
  const outsider = randomUUID();
  const send = async (actor, body) => (await asUser(actor, "select send_order_message($1,$2) as result", [oid,body]))[0].result;
  const receipt = actor => asUser(actor,"select contact_email,discord_handle from order_receipts where id=$1",[oid]);
  const reviews = actor => asUser(actor,"select * from admin_chat_reviews");
  const report = (actor,id) => asUser(actor,"select report_order_message($1,'other')",[id]);
  const review = (actor,id,decision) => asUser(actor,"select review_chat_flag($1,$2)",[id,decision]);

  await asUser(staff, "select claim_order($1)", [oid]);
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
  for (const [actor,body] of [
    [buyer,"Please send me an update on CV-12345678. Clip https://dropbox.com/clip"], [staff,"Ready on 2026-12-27 at 18:30 UTC?"],
    [admin,"Keep tips on ClutchVela."], [buyer,"Riot ID is Pilot#EUW. Gold 2 to Gold 3. Any tips for me?"]
  ]) assert.equal(await send(actor,body),"sent",body);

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
  assert.equal(messages.length,4);
  assert.deepEqual(messages.map(x=>x.sender_role).sort(),["admin","booster","customer","customer"]);
  assert.deepEqual(await asUser(outsider,"select * from order_messages"),[]);
  const flags = await reviews(admin);
  assert.equal(flags.length,4);
  assert.ok(flags.every(r=>r.message===null && r.sender_id===staff && !r.reporter_id));
  assert.equal(JSON.stringify(flags).includes("secret123"),false);
  const notices = await asUser(admin,"select details,path from user_notifications where kind='chatAlert'");
  assert.deepEqual(notices,[{details:{number:flags[0].order_number},path:"/admin#moderation"}]);
  assert.equal((await db.query("select 1 from notification_email_queue q join user_notifications n on n.id=q.notification_id where kind='chatAlert'")).rows.length,0);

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

  const result = await asUser(staff,"select release_order($1)",[oid]);
  assert.ok(!JSON.stringify(result).includes("test@example.invalid"));
  await assert.rejects(send(staff,"Still here?"),/Forbidden/);
  await assert.rejects(report(staff,messages.find(m=>m.sender_id===buyer).id),/Forbidden/);
  assert.deepEqual(await asUser(staff,"select * from order_messages"),[]);
  console.log("Order chat moderation and participant access passed");
} finally {
  await db.close();
}
