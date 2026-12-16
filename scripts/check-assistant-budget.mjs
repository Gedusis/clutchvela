import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const db=new PGlite();let checks=0;
try {
 await db.exec('create role anon;create role authenticated;create role service_role;');
 for(const name of ['20261202000400_assistant_quota.sql','20261216000100_assistant_budget.sql'])await db.exec(readFileSync('supabase/migrations/'+name,'utf8'));
 const actor='12345678-1234-4234-8234-123456789abc';
 const take=async(who=null)=>(await db.query('select public.take_assistant_budget($1::uuid) as allowed',[who])).rows[0].allowed;
 const clear=()=>db.exec('truncate assistant_usage,assistant_actor_usage,assistant_burst_usage');
 await clear();const simultaneous=await Promise.all(Array.from({length:12},()=>take(actor)));assert.equal(simultaneous.filter(Boolean).length,6);checks++;
 assert.equal((await db.query('select requests from assistant_usage')).rows[0].requests,6);checks++;
 await clear();await db.query("insert into assistant_actor_usage values(current_date,'public',60)");assert.equal(await take(),false);assert.equal((await db.query('select count(*)::int as n from assistant_usage')).rows[0].n,0);checks++;
 assert.equal(await take(actor),true);checks++;
 await clear();await db.query('insert into assistant_actor_usage values(current_date,$1,20)',[actor]);assert.equal(await take(actor),false);assert.equal(await take(),true);checks++;
 await clear();await db.exec('insert into assistant_usage values(current_date,299)');assert.equal(await take(actor),true);assert.equal(await take(),false);checks++;
 await clear();await db.exec("insert into assistant_burst_usage values(date_trunc('minute',now())-interval '1 minute',6)");assert.equal(await take(actor),true);checks++;
 for(const role of ['anon','authenticated']){assert.equal((await db.query("select has_function_privilege($1,'public.take_assistant_budget(uuid)','execute') as allowed",[role])).rows[0].allowed,false);assert.equal((await db.query("select has_table_privilege($1,'public.assistant_actor_usage','select') as allowed",[role])).rows[0].allowed,false);checks++;}
 console.log(JSON.stringify({passed:checks,isolatedDatabase:true,hostedChanges:false}));
} finally {await db.close()}
