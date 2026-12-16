import {PGlite} from '@electric-sql/pglite';import {readFileSync} from 'node:fs';import assert from 'node:assert/strict';
const db=new PGlite();let checks=0;const actor='12345678-1234-4234-8234-123456789abc';
try{await db.exec('create role anon;create role authenticated;create role service_role;');await db.exec(readFileSync('supabase/migrations/20261216000200_edge_action_limits.sql','utf8'));
const take=async(who,action)=>(await db.query('select public.take_edge_action_slot($1::uuid,$2) as allowed',[who,action])).rows[0].allowed;
for(const [action,limit] of [['checkout',8],['membership-checkout',4],['membership-cancel',3],['owner-recover',3]]){await db.exec('truncate edge_action_usage');const outcomes=await Promise.all(Array.from({length:limit+5},()=>take(actor,action)));assert.equal(outcomes.filter(Boolean).length,limit);assert.equal((await db.query("select requests from edge_action_usage where actor='shared'")).rows[0].requests,limit);checks++;}
await db.exec('truncate edge_action_usage');const all=await Promise.all(Array.from({length:65},(_,i)=>take('12345678-1234-4234-8234-'+String(i).padStart(12,'0'),'checkout')));assert.equal(all.filter(Boolean).length,60);checks++;
assert.equal(await take(actor,'membership-cancel'),true);checks++;
assert.equal(await take(null,'checkout'),false);assert.equal(await take(actor,'made-up-action'),false);checks++;
await db.exec("update edge_action_usage set window_start=window_start-interval '1 hour'");assert.equal(await take(actor,'checkout'),true);checks++;
for(const role of ['anon','authenticated']){assert.equal((await db.query("select has_function_privilege($1,'public.take_edge_action_slot(uuid,text)','execute') as allowed",[role])).rows[0].allowed,false);assert.equal((await db.query("select has_table_privilege($1,'public.edge_action_usage','select') as allowed",[role])).rows[0].allowed,false);checks++;}
console.log(JSON.stringify({passed:checks,isolatedDatabase:true}));}finally{await db.close()}
