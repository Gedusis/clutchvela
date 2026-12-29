import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { paymentDatabase } from "./payment-db.mjs";

const db=await paymentDatabase();
const query=async (sql,args=[]) => (await db.query(sql,args)).rows;
async function as(actor,sql,args=[]) {
  await query("select set_config('request.jwt.claim.sub',$1,false)",[actor||""]);
  await db.exec(actor?"set role authenticated":"set role anon");
  try {return await query(sql,args);}
  finally {await db.exec("reset role");await query("select set_config('request.jwt.claim.sub','',false)");}
}

try {
  await db.exec(readFileSync("supabase/tests/payment-holds.sql","utf8"));
  const [{owner_id:admin,staff,buyer,oid}]=await query("select * from actors");
  const [{id:profile}]=await query("select id from booster_profiles where user_id=$1",[staff]);
  const rate=(actor,stars=2,body="  Could be faster  ",id=oid)=>as(actor,
    "select * from submit_order_review($1,$2,$3)",[id,stars,body]);
  const list=(actor,state="pending")=>as(actor,"select * from admin_order_reviews($1)",[state]);
  const moderate=async (actor,id,state,decision)=>(await as(actor,
    "select moderate_order_review($1,$2,$3) ok",[id,state,decision]))[0].ok;
  const denied=request=>assert.rejects(request,{code:"42501"});
  const cards=()=>as(null,"select rating::float8 score,review_count::int n from public_team_cards($1)",[profile]);
  const publicRows=()=>as(null,"select * from published_order_reviews('cs2','rank')");
  const profileRows=()=>as(null,"select * from published_booster_reviews($1)",[profile]);
  assert.deepEqual(await cards(),[{score:null,n:0}]);
  await denied(rate(buyer));
  await query("update booster_profiles set main_games=array['CS2'] where user_id=$1",[staff]);
  await as(staff,"select claim_order($1)",[oid]);
  await denied(rate(buyer));
  await as(admin,"select complete_order_with_payout($1)",[oid]);
  for (const actor of [null,staff,admin]) await denied(rate(actor));
  for (const stars of [0,6,null]) await assert.rejects(rate(buyer,stars),{code:"22023"});
  await assert.rejects(rate(buyer,4,"a".repeat(1001)),{code:"22023"});
  for(const actor of [buyer,staff,admin]) {
    await denied(as(actor,"insert into reviews(order_id,user_id,booster_id,rating,comment_state) values($1,$2,$3,5,'published')",[oid,buyer,admin]));
    await denied(as(actor,"update reviews set rating=5"));
  }
  const original=[{rating:2,comment:"Could be faster",state:"pending"}];
  assert.deepEqual(await rate(buyer),original);
  assert.deepEqual(await rate(buyer,5,"Different"),original);
  assert.deepEqual(await cards(),[{score:2,n:1}]);
  const [stored]=await query("select * from reviews");
  assert.equal(stored.booster_id,staff);
  assert.equal(stored.display_name,null);
  for(const actor of [null,buyer,staff,admin]) await denied(as(actor,"select comment from reviews"));
  for(const actor of [null,buyer,staff]) {
    await denied(list(actor));
    await denied(moderate(actor,stored.id,"pending","published"));
  }
  assert.deepEqual(await as(staff,"select * from my_order_review($1)",[oid]),[]);
  const [pending]=await list(admin);
  assert.equal(pending.comment,"Could be faster");
  for(const read of [publicRows,profileRows]) {
    const [row]=await read();
    assert.equal(row.rating,2);
    assert.equal(row.comment,null);
    assert(!row.display_name && !row.order_id && !row.user_id && !row.booster_id);
  }
  assert.equal(await moderate(admin,stored.id,"pending","invalid"),false);
  assert.equal(await moderate(admin,stored.id,"pending","published"),true);
  assert.equal(await moderate(admin,stored.id,"pending","hidden"),false);
  for(const read of [publicRows,profileRows]) assert.equal((await read())[0].comment,pending.comment);
  assert.equal(await moderate(admin,stored.id,"published","hidden"),true);
  for(const read of [publicRows,profileRows]) assert.equal((await read())[0].comment,null);
  assert.equal((await rate(buyer))[0].state,"hidden");
  assert.deepEqual(await cards(),[{score:2,n:1}]);
  assert.equal((await query("select moderated_by from reviews"))[0].moderated_by,admin);
  const [{id:second}]=await query("select id from orders where status='pending' limit 1");
  await denied(rate(buyer,5,null,second));
  await query("select settle_checkout($1,$2,$3,1000,'eur','pi_review_two',false)",[second,second,buyer]);
  await as(admin,"select admin_complete_order($1,null,null,true,'All done',null)",[second]);
  assert.deepEqual(await rate(buyer,5,"  ",second),[{rating:5,comment:null,state:"stars"}]);
  assert.equal((await publicRows()).length,2);
  assert.deepEqual(await list(admin),[]);
  assert.deepEqual(await cards(),[{score:2,n:1}]);
  assert.deepEqual(await as(null,"select avg_rating::float8 score,reviews_count::int n from public_stats"),[{score:3.5,n:2}]);
  await query("update orders set status='refunded' where id=$1",[oid]);
  assert.deepEqual(await cards(),[{score:null,n:0}]);
  assert.deepEqual(await profileRows(),[]);
  assert.equal((await publicRows()).length,1);
  console.log("Review ownership, moderation, public projections, anonymity, repeat submission and rating totals passed.");
} finally {await db.close();}
