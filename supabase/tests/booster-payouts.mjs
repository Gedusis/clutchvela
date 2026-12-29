import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { paymentDatabase, stageProof } from "./payment-db.mjs";

const db = await paymentDatabase();
const query = async (sql,args=[]) => (await db.query(sql,args)).rows;
async function as(actor,sql,args=[]) {
  await query("select set_config('request.jwt.claim.sub',$1,false)",[actor||""]);
  await db.exec(actor?"set role authenticated":"set role anon");
  try {return await query(sql,args);}
  finally {await db.exec("reset role");await query("select set_config('request.jwt.claim.sub','',false)");}
}
try {
  const fixture=readFileSync("supabase/tests/payment-holds.sql","utf8");
  await db.exec(fixture);
  const [{owner_id:admin,staff,buyer,oid}]=await query("select * from actors");
  const other=randomUUID(), second=randomUUID();
  await query("insert into auth.users(id) values($1),($2)",[other,second]);
  await query("insert into user_roles(user_id,role) values($1,'booster'),($2,'admin')",[other,second]);
  await query("update booster_profiles set main_games=array['CS2'] where user_id=$1",[staff]);
  await as(staff,"select claim_order($1)",[oid]);
  const proof=await stageProof(db,oid,staff);
  await as(staff,"select booster_complete_order($1,'Order complete',$2)",[oid,proof]);
  const list=actor=>as(actor,"select * from admin_booster_payouts()");
  const record=async (actor,ids,cents,ref,booster=staff)=>(await as(actor,
    "select record_booster_payout($1,$2,$3,$4) as result",[booster,ids,cents,ref]))[0].result;
  const [one]=await list(admin);
  assert.equal(one.state,"pending");
  assert.equal(one.proof,proof);
  assert.equal(Number(one.net_amount),6);
  const [{id:oid2}]=await query("select id from orders where status='pending' limit 1");
  await query("select settle_checkout($1,$2,$3,1000,'eur','pi_b',false)",[oid2,oid2,buyer]);
  await as(staff,"select claim_order($1)",[oid2]);
  await as(admin,"select complete_order_with_payout($1)",[oid2]);
  const two=(await list(admin)).find(row=>row.order_id===oid2);
  assert.equal(two.proof,null);
  const ids=[one.id,two.id];
  for (const actor of [null,buyer,staff,other]) {
    await assert.rejects(list(actor),{code:"42501"});
    await assert.rejects(record(actor,ids,1200,"Ref-A"),{code:"42501"});
  }
  for(const actor of [staff,admin,buyer]) {
    await assert.rejects(as(actor,"select * from booster_payouts"),{code:"42501"});
    await assert.rejects(as(actor,"update booster_earnings set status='paid'"),{code:"42501"});
  }
  assert.equal(await record(admin,[one.id,one.id],1200,"Ref-A"),"changed");
  assert.equal(await record(admin,ids,1199,"Ref-A"),"changed");
  assert.equal(await record(admin,ids,1200,"Ref-A",other),"changed");
  assert.equal(await record(admin,[],1200,"Ref-A"),"changed");
  for (const ref of [null,"  ","ab\ncd","x".repeat(121)]) assert.equal(await record(admin,ids,1200,ref),"invalid");
  await query("insert into order_holds(order_id,reason,source_object_id) values($1,'dispute','payout-test')",[oid2]);
  assert.equal((await list(admin)).find(row=>row.id===two.id).state,"held");
  assert.equal(await record(admin,ids,1200,"Ref-A"),"changed");
  assert.deepEqual(await query("select id from booster_payouts"),[]);
  await query("delete from order_holds where source_object_id='payout-test'");
  await db.exec("begin");
  assert.equal(await record(admin,[one.id],600," Ref-A "),"recorded");
  assert.equal(await record(second,[two.id],600,"rEF-a"),"duplicate");
  assert.equal(await record(second,ids,1200,"Ref-B"),"changed");
  assert.equal((await list(second)).find(row=>row.id===two.id).state,"pending");
  await db.exec("rollback");
  assert.equal(await record(admin,ids,1200," Ref-A "),"recorded");
  assert.equal(await record(second,ids,1200,"Ref-B"),"changed");
  const history=await list(second);
  assert.equal(history.length,2);
  assert(history.every(row=>row.state==="paid" && row.reference==="Ref-A" && row.recorded_by===admin &&
    Number(row.payout_amount)===12 && row.paid_at && row.payout_id===history[0].payout_id));
  assert.equal((await query("select id from booster_payouts")).length,1);
  const own=await as(staff,"select * from my_booster_earnings");
  assert.equal(own.length,2);
  assert(own.every(row=>row.paid_at && row.order_number && !("reference" in row) && !("recorded_by" in row)));
  for(const actor of [buyer,other]) assert.deepEqual(await as(actor,"select * from my_booster_earnings"),[]);
  console.log("Booster payout eligibility, holds, batch atomicity, replay, history and reference privacy passed.");
} finally {await db.close();}
