import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { paymentDatabase } from "./payment-db.mjs";

const db = await paymentDatabase();
const query = async (sql,args=[]) => (await db.query(sql,args)).rows;
async function read(role="anon", profile=null) {
  await db.exec("set role "+role);
  try {
    // Match PostgREST's JSON encoding for PostgreSQL enum arrays.
    const [{rows}] = await query("select coalesce(json_agg(s),'[]'::json) as rows from public_team_stats($1) s",[profile]);
    return rows;
  } finally { await db.exec("reset role"); }
}

try {
  await db.exec(readFileSync("supabase/tests/payment-holds.sql","utf8"));
  const [{staff,oid,buyer,owner_id:admin}]=await query("select * from actors");
  async function verify(value) {
    await query("select set_config('request.jwt.claim.sub',$1,false)",[admin]);
    await db.exec("set role authenticated");
    try {
      const updated=await query("update booster_profiles set is_active=true,is_verified=$2 where user_id=$1 returning id",[staff,value]);
      assert.equal(updated.length,1);
    } finally {
      await db.exec("reset role");
      await query("select set_config('request.jwt.claim.sub','',false)");
    }
  }
  const [{id}]=await query("select id from booster_profiles where user_id=$1",[staff]);
  const initial=[{profile_id:id,regions:["EU"],completed:0}];
  assert.deepEqual(await read(),initial);
  assert.deepEqual(await read("authenticated",id),initial);
  assert.deepEqual(await read("anon",buyer),[]);
  await query("update orders set booster_id=$1,status='in_progress' where id=$2",[staff,oid]);
  assert.deepEqual(await read(),initial);
  await query("update orders set status='completed' where id=$1",[oid]);
  await query("insert into booster_regions(user_id,region) values($1,'NA')",[staff]);
  const [record]=await read();
  assert.equal(record.completed,1);
  assert.deepEqual(record.regions.sort(),["EU","NA"]);
  await query("delete from booster_regions where user_id=$1",[staff]);
  assert.deepEqual(await read(),[{profile_id:id,regions:[],completed:1}]);
  await query("update booster_profiles set is_active=false where user_id=$1",[staff]);
  assert.deepEqual(await read(),[]);
  await verify(false);
  assert.deepEqual(await read("authenticated",id),[]);
  await verify(true);
  assert.deepEqual(await read("anon",id),[{profile_id:id,regions:[],completed:1}]);
  await query("delete from user_roles where user_id=$1 and role='booster'",[staff]);
  assert.deepEqual(await read(),[]);
  await db.exec("set role anon");
  await assert.rejects(query("select * from booster_regions"),/permission denied/);
  console.log("Public stats expose only current approved regions, profile IDs and completed order counts for active verified boosters.");
} finally { await db.close(); }
