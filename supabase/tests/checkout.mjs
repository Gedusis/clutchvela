import { paymentDatabase, stageProof } from "./payment-db.mjs";
import assert from "node:assert/strict";
const db = await paymentDatabase();
console.log("All migrations applied");
const {rows:unprotected}=await db.query("select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in ('r','p') and not c.relrowsecurity");
if(unprotected.length)throw Error('Public tables without RLS: '+unprotected.map(row=>row.relname).join(', '));
console.log('Every public application table has RLS enabled: pass.');
const {rows:[access]} = await db.query(`
  select has_column_privilege('authenticated','orders','order_number','SELECT')
    and not has_column_privilege('authenticated','orders','contact_email','SELECT')
    and not has_column_privilege('authenticated','orders','discord_handle','SELECT')
    and has_table_privilege('authenticated','order_receipts','SELECT') as history,
    has_table_privilege('authenticated','profiles','SELECT') as profile,
    has_table_privilege('service_role','profiles','SELECT') as pricing,
    has_table_privilege('service_role','orders','SELECT') as retry,
    has_table_privilege('service_role','friend_codes','SELECT') as discount,
    has_function_privilege('service_role','settle_checkout(uuid,text,uuid,bigint,text,text,boolean)','EXECUTE') as settlement,
    not has_table_privilege('anon','orders','SELECT') as private_orders,
    not has_table_privilege('authenticated','orders','INSERT') as server_orders,
    not has_column_privilege('authenticated','orders','payment_cents','UPDATE') as fixed_amount,
    not has_column_privilege('authenticated','profiles','credit_balance','UPDATE') as protected_credit,
    not has_function_privilege('authenticated','settle_checkout(uuid,text,uuid,bigint,text,text,boolean)','EXECUTE') as server_only
`);
if (!Object.values(access).every(Boolean)) throw Error('Checkout privileges: '+JSON.stringify(access));
console.log('Fresh-project API permissions for checkout, receipts and settlement: pass.');
for (const role of ['anon','authenticated']) {
  const {rows:[shop]} = await db.query(
    `select has_function_privilege($1,'public.redeem_tokens(text,text,numeric,jsonb)','EXECUTE') as redeem,
            has_table_privilege($1,'public.token_redemptions','INSERT') as request`, [role]);
  if (shop.redeem || shop.request) throw Error(role+' can still request token rewards');
  const {rows:[privileges]} = await db.query("select has_table_privilege($1,'public.order_status_events','INSERT') as insert,has_table_privilege($1,'public.order_status_events','UPDATE') as update,has_table_privilege($1,'public.order_status_events','DELETE') as delete",[role]);
  if (Object.values(privileges).some(Boolean)) throw Error(role+' can modify the audit timeline directly');
}
const who = crypto.randomUUID(),
  id = crypto.randomUUID(),
  session = "cs_fake";
await db.query("insert into auth.users(id) values($1)", [who]);
const previousTokens = 12.50;
await db.query("update profiles set credit_balance=5, token_balance=$2 where user_id=$1", [who,previousTokens]);
await db.query("insert into token_ledger(user_id,delta,reason) values ($1,$2,'prior_purchase')",[who,previousTokens]);
const details = {
  id,
  session,
  game: "cs2",
  from_rank: "Premier 5000",
  to_rank: "Premier 6000",
  from_index: 0,
  to_index: 1,
  region: "EU",
  mode: "solo",
  addons: [],
  priority: false,
  base: 12,
  total: 10,
  tier: 0,
  member_discount: 0,
  friend: "",
  pct: 0,
  friend_discount: 0,
  credits: 2,
  waived: false,
  contact_email: "guest@example.invalid",
  country: "LT",
  selection: "test",
};
const reserve = (d) =>
  db.query("select reserve_checkout($1,$2)", [who, JSON.stringify(d)]);
const settle = (d, cents, expired) =>
  db.query("select settle_checkout($1,$2,$3,$4,$5,$6,$7)", [
    d.id,
    d.session,
    who,
    cents,
    "eur",
    "pi_test",
    expired,
  ]);
await reserve(details);
await reserve(details);
try {
  await settle(details, 999, false);
  throw Error("wrong amount accepted");
} catch (e) {
  if (!e.message.includes("mismatch")) throw e;
}
await settle(details, 1000, false);
await settle(details, 1000, false);
const next = { ...details, id: crypto.randomUUID(), session: "cs_expired" };
await reserve(next);
await settle(next, 1000, true);
await settle(next, 1000, true);
const {
  rows: [result],
} = await db.query(
  "select credit_balance,token_balance from profiles where user_id=$1",
  [who],
);
if (Number(result.credit_balance) !== 3 || Number(result.token_balance) !== previousTokens)
  throw Error(JSON.stringify(result));
console.log(
  "Guest profile, reservation retry, amount mismatch, payment replay, expired credits: pass.",
);
const event = (id, kind, state, period, sub = "sub_cv") =>
  db.query(
    "select apply_membership_event($1,$2,$3,$4,'cus_test',2,$5,$6,false,6.70)",
    [id, kind, who, sub, state, period],
  );
await event("evt_A", "checkout.session.completed", "active", "2027-01-01");
await event("evt_A", "checkout.session.completed", "active", "2027-01-01");
await event("evt_B", "invoice.paid", "active", "2027-02-01");
await event("evt_C", "cancel", "canceled", null);
await event("evt_D", "checkout.session.completed", "active", "2027-01-01");
const {
  rows: [membership],
} = await db.query(
  "select is_member,token_balance from profiles where user_id=$1",
  [who],
);
if (membership.is_member || Number(membership.token_balance) !== previousTokens)
  throw new Error(JSON.stringify(membership));
const {rows:entries} = await db.query("select delta,reason from token_ledger where user_id=$1", [who]);
if (entries.length !== 1 || entries[0].reason !== 'prior_purchase' || Number(entries[0].delta) !== previousTokens)
  throw new Error("Checkout or membership changed token history");
console.log("Token shop disabled, prior balance and ledger preserved: pass.");
console.log(
  "Membership activation, replay, renewal, cancellation and delayed event: pass.",
);
const booster = crypto.randomUUID();
await db.query("insert into auth.users(id) values($1)", [booster]);
await db.query("insert into user_roles(user_id,role) values($1,'booster')", [
  booster,
]);
await db.query(
  "insert into booster_profiles(user_id,display_name,is_verified) values($1,'Test booster',true)",
  [booster],
);
await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
  booster,
]);
await db.query("insert into booster_regions(user_id,region) values($1,'EU')",[booster]);
const { rows: queue } = await db.query("select * from available_boosts()");
if (queue.length !== 1 || queue[0].id !== id)
  throw Error("Expected only the paid order in the queue");
await db.query("select claim_order($1)", [id]);
await db.query("select release_order($1)", [id]);
await db.query("select claim_order($1)", [id]);
const proof = await stageProof(db,id,booster);
assert.equal((await db.query("select booster_complete_order($1,'Order complete',$2) result",[id,proof])).rows[0].result,"completed");
await db.query("select complete_order_with_payout($1)", [id]);
await db.query("select touch_booster_presence()");
const presence = await db.query("select online_booster_count() as count");
if (presence.rows[0].count !== 1) throw Error("Verified booster missing from presence");
await db.query("update booster_presence set seen_at=now()-interval '6 minutes'");
const expiredPresence = await db.query("select online_booster_count() as count");
if (expiredPresence.rows[0].count !== 0) throw Error("Expired booster still online");
await db.query("select set_config('request.jwt.claim.sub',$1,false)", [who]);
// Supabase grants table access to authenticated clients; order RLS filters rows.
await db.exec("grant usage on schema auth to authenticated; set role authenticated");
const dashboard = await db.query("select status,progress_pct from orders where id=$1 and user_id=auth.uid()", [id]);
if (dashboard.rows[0]?.status !== "completed" || dashboard.rows[0]?.progress_pct !== 100)
  throw Error("Completed order missing from customer's dashboard");
await db.exec("reset role");
const { rows: payouts } = await db.query(
  "select gross_amount, net_amount, platform_fee, status, paid_at from booster_earnings where order_id=$1",
  [id],
);
assert.equal(payouts.length, 1);
assert.equal(Number(payouts[0].gross_amount), 10);
assert.equal(Number(payouts[0].net_amount), 6);
assert.equal(Number(payouts[0].platform_fee), 4);
assert.equal(payouts[0].status, "pending");
assert.equal(payouts[0].paid_at, null);
console.log(
  "Verified booster queue, claim, release, completion and single payout: pass.",
);
await db.query("select set_config('request.jwt.claim.sub','',false)");
const {
  rows: [ticket],
} = await db.query(
  "select submit_contact('Guest','guest@example.invalid','Question','How can I track my order?') as id",
);
const {
  rows: [thread],
} = await db.query(
  "select t.ticket_type,m.message,m.sender_role from support_threads t join support_messages m on m.thread_id=t.id where t.id=$1",
  [ticket.id],
);
if (
  thread?.ticket_type !== "contact" ||
  thread.sender_role !== "customer" ||
  thread.message !== "How can I track my order?"
)
  throw Error("Contact ticket incomplete");
console.log("Guest contact creates one ticket and its first message: pass.");

const clipId=crypto.randomUUID(),stranger=crypto.randomUUID();
await db.query("insert into auth.users(id) values($1)",[stranger]);
await db.query("select set_config('request.jwt.claim.sub',$1,false)",[who]);
await db.exec("set role authenticated");
await db.query("insert into coaching_clips(id,user_id,title,game,storage_path) values($1,$2,'Test session','valorant',$3)",[clipId,who,who+"/test.webm"]);
await db.query("insert into coaching_notes(clip_id,message,at_seconds) values($1,'Review this duel',4.2)",[clipId]);
await db.query("select set_config('request.jwt.claim.sub',$1,false)",[stranger]);
const hiddenClips=await db.query("select id from coaching_clips where id=$1",[clipId]);
const hiddenNotes=await db.query("select id from coaching_notes where clip_id=$1",[clipId]);
if(hiddenClips.rows.length||hiddenNotes.rows.length)throw Error("Private coaching data exposed");
try{await db.query("insert into coaching_notes(clip_id,message,at_seconds) values($1,'Foreign note',0)",[clipId]);throw Error("Foreign note accepted")}catch(error){if(!error.message.includes("row-level security"))throw error}
await db.exec("reset role");
console.log("Coaching clips and timestamp notes enforce customer isolation: pass.");

const updateOrder={...details,id:crypto.randomUUID(),session:"cs_updates",credits:0,base:10,total:10};
await reserve(updateOrder);await settle(updateOrder,1000,false);
// The previous user's claim is still set. Settlement must post as ClutchVela.
assert.deepEqual((await db.query("select sender_role,sender_id from order_messages where order_id=$1",[updateOrder.id])).rows,
  [{sender_role:"order_welcome",sender_id:null}]);
await db.query("select set_config('request.jwt.claim.sub',$1,false)",[booster]);
await db.query("select claim_order($1)",[updateOrder.id]);
await db.query("select record_order_status($1,'in_progress','Started')",[updateOrder.id]);
try{await db.query("select record_order_status($1,'paid','Invalid reversal')",[updateOrder.id]);throw Error("Invalid transition accepted")}catch(error){if(!error.message.includes("Invalid order transition"))throw error}
const updateState=await db.query("select status from orders where id=$1",[updateOrder.id]);
const updateEvent=await db.query("select note from order_status_events where order_id=$1 and note in ('Started','Invalid reversal')",[updateOrder.id]);
if(updateState.rows[0].status!=="in_progress"||updateEvent.rows.length!==1||updateEvent.rows[0].note!=="Started")throw Error("Non-atomic order update");
console.log("Order status and timeline update atomically and reject reversal: pass.");

const staff=crypto.randomUUID();
await db.query("insert into auth.users(id) values($1)",[staff]);
await db.query("insert into user_roles(user_id,role) values($1,'admin')",[staff]);
await db.query("select set_config('request.jwt.claim.sub',$1,false)",[who]);
await db.exec("set role authenticated");
const slot=new Date(Date.now()+24*60*60*1000);
const firstBooking=await db.query("insert into coaching_sessions(requested_at,timezone,game) values($1,'Europe/Vilnius','valorant') returning id",[slot.toISOString()]);
const secondBooking=await db.query("insert into coaching_sessions(requested_at,timezone,game) values($1,'Europe/Vilnius','cs2') returning id",[new Date(slot.getTime()+15*60*1000).toISOString()]);
const unauthorizedConfirm=await db.query("update coaching_sessions set status='confirmed',coach_id=$1 where id=$2 returning id",[who,firstBooking.rows[0].id]);
if(unauthorizedConfirm.rows.length)throw Error("Customer confirmed their own appointment");
await db.query("select set_config('request.jwt.claim.sub',$1,false)",[staff]);
await db.query("update coaching_sessions set status='confirmed',coach_id=$1 where id=$2",[staff,firstBooking.rows[0].id]);
try{await db.query("update coaching_sessions set status='confirmed',coach_id=$1 where id=$2",[staff,secondBooking.rows[0].id]);throw Error("Overlapping session confirmed")}catch(error){if(!error.message.includes("already has a session"))throw error}
await db.exec("reset role");
console.log("Coaching sessions require staff confirmation and prevent overlapping bookings: pass.");
await db.exec("alter table storage.objects enable row level security; grant usage on schema storage to authenticated; grant select,insert,delete on storage.objects to authenticated");
await db.query("select set_config('request.jwt.claim.sub',$1,false)",[who]);
await db.exec("set role authenticated");
const attachmentPath=id+"/"+who+"/test.pdf";
await db.query("insert into storage.objects(bucket_id,name) values('order-attachments',$1)",[attachmentPath]);
await db.query("insert into order_attachments(order_id,filename,storage_path) values($1,'private.pdf',$2)",[id,attachmentPath]);
await db.query("update coaching_clips set publication_consent=true where id=$1",[clipId]);
try{await db.query("update coaching_clips set user_id=$1 where id=$2",[stranger,clipId]);throw Error("Clip ownership changed")}catch(error){if(!error.message.includes("permission denied"))throw error}
await db.query("select set_config('request.jwt.claim.sub',$1,false)",[stranger]);
const foreignAttachments=await db.query("select id from order_attachments where storage_path=$1",[attachmentPath]);
const foreignFiles=await db.query("select name from storage.objects where name=$1",[attachmentPath]);
if(foreignAttachments.rows.length||foreignFiles.rows.length)throw Error("Foreign order attachment exposed");
await db.query("select set_config('request.jwt.claim.sub',$1,false)",[booster]);
const assignedFiles=await db.query("select name from storage.objects where name=$1",[attachmentPath]);
if(assignedFiles.rows.length!==1)throw Error("Assigned booster cannot read attachment");
await db.exec("reset role");
await db.query("update orders set booster_id=null where id=$1",[id]);
await db.exec("set role authenticated");
const releasedFiles=await db.query("select name from storage.objects where name=$1",[attachmentPath]);
if(releasedFiles.rows.length)throw Error("Former booster still sees order attachment");
await db.exec("reset role");
console.log("Private attachment storage follows order access; clip consent cannot change ownership: pass.");
await db.query("select set_config('request.jwt.claim.sub',$1,false)",[who]);
await db.query("select set_config('request.jwt.claim.is_anonymous','true',false)");
await db.exec("set role authenticated");
try{await db.query("insert into coaching_clips(title,game,storage_path) values('Guest clip','cs2',$1)",[who+'/guest.webm']);throw Error("Guest uploaded coaching clip")}catch(error){if(!error.message.includes("row-level security"))throw error}
try{await db.query("insert into storage.objects(bucket_id,name) values('coaching-clips',$1)",[who+'/guest.webm']);throw Error("Guest uploaded coaching object")}catch(error){if(!error.message.includes("row-level security"))throw error}
await db.exec("reset role");
console.log("Anonymous checkout identities cannot bypass registered coaching uploads: pass.");
await db.query("select set_config('request.jwt.claim.is_anonymous','false',false)");
await db.query("select set_config('request.jwt.claim.sub',$1,false)",[staff]);
await db.exec("set role authenticated");
const publishedAt = new Date(Date.now()+48*60*60*1000), laterAt = new Date(publishedAt.getTime()+60*60*1000);
const published=await db.query("insert into coaching_slots(coach_id,starts_at,game) values($1,$2,'valorant') returning id",[staff,publishedAt.toISOString()]);
const later=await db.query("insert into coaching_slots(coach_id,starts_at,game) values($1,$2,'valorant') returning id",[staff,laterAt.toISOString()]);
try { await db.query("insert into coaching_slots(coach_id,starts_at,game) values($1,$2,'cs2')",[staff,new Date(publishedAt.getTime()+15*60*1000).toISOString()]); throw Error('Overlapping availability accepted'); } catch(e) { if(!e.message.includes('overlaps')) throw e; }
await db.query("select set_config('request.jwt.claim.sub',$1,false)",[who]);
const booked=await db.query("select (book_coaching_slot($1,'Europe/Vilnius',null)).id as id",[published.rows[0].id]);
await db.query("select set_config('request.jwt.claim.sub',$1,false)",[stranger]);
try { await db.query("select book_coaching_slot($1,'Europe/Vilnius',null)",[published.rows[0].id]); throw Error('Double booking accepted'); } catch(e) { if(!e.message.includes('already has a session')) throw e; }
try { await db.query("select cancel_coaching_session($1)",[booked.rows[0].id]); throw Error('Foreign cancellation accepted'); } catch(e) { if(!e.message.includes('unavailable')) throw e; }
try { await db.query("select book_coaching_slot($1,'Europe/Vilnius',$2)",[later.rows[0].id,booked.rows[0].id]); throw Error('Foreign reschedule accepted'); } catch(e) { if(!e.message.includes('cannot be rescheduled')) throw e; }
await db.query("select set_config('request.jwt.claim.sub',$1,false)",[who]);
await db.query("select book_coaching_slot($1,'Europe/Vilnius',$2)",[later.rows[0].id,booked.rows[0].id]);
await db.query("select cancel_coaching_session($1)",[booked.rows[0].id]);
await db.query("select cancel_coaching_session($1)",[booked.rows[0].id]);
await db.query("select book_coaching_slot($1,'Europe/Vilnius',null)",[later.rows[0].id]);
await db.query("select set_config('request.jwt.claim.is_anonymous','true',false)");
try { await db.query("select book_coaching_slot($1,'Europe/Vilnius',null)",[published.rows[0].id]); throw Error('Anonymous booking accepted'); } catch(e) { if(!e.message.includes('Registered account')) throw e; }
await db.query("select set_config('request.jwt.claim.is_anonymous','false',false)");
console.log('Published slots, overlap protection, private rescheduling, cancellation replay and rebooking: pass.');

const ownNotices=await db.query("select id from user_notifications where user_id=$1",[who]);
if(!ownNotices.rows.length)throw Error('Missing persistent notifications');
await db.query("select set_config('request.jwt.claim.sub',$1,false)",[stranger]);
if((await db.query("select id from user_notifications where user_id=$1",[who])).rows.length)throw Error('Foreign notifications exposed');
await db.query("select set_config('request.jwt.claim.sub',$1,false)",[who]);
await db.query("update user_notifications set read_at=now() where id=$1",[ownNotices.rows[0].id]);
try { await db.query("update user_notifications set path='/admin' where id=$1",[ownNotices.rows[0].id]); throw Error('Notification content tampering accepted'); } catch(e) { if(!e.message.includes('permission denied'))throw e; }
await db.query("select set_config('request.jwt.claim.sub',$1,false)",[booster]);
await db.query("update booster_profiles set specialties=array['tracking'],achievement_text='Rank achievement',achievement_url='https://example.invalid/proof' where user_id=$1",[booster]);
try { await db.query("update booster_profiles set achievement_verified_at=now() where user_id=$1",[booster]); throw Error('Coach self-approved achievement'); } catch(e) { if(!e.message.includes('Staff review required')) throw e; }
await db.query("select set_config('request.jwt.claim.sub',$1,false)",[staff]);
await db.query("update booster_profiles set achievement_verified_at=now() where user_id=$1",[booster]);
await db.query("select set_config('request.jwt.claim.sub',$1,false)",[booster]);
await db.query("update booster_profiles set achievement_text='Changed achievement' where user_id=$1",[booster]);
if((await db.query("select achievement_verified_at from booster_profiles where user_id=$1",[booster])).rows[0].achievement_verified_at)throw Error('Changed evidence retained approval');
await db.exec('reset role');
console.log('Private durable inbox, read-only notification content, admin achievement approval and revocation on edits: pass.');
await db.query("update auth.users set email='confirmed@example.invalid',email_confirmed_at=now() where id=$1",[who]);
const mailNotice=await db.query("insert into user_notifications(user_id,kind,path) values($1,'supportReply','/dashboard#support-tickets') returning id",[who]);
await db.exec('set role authenticated');
try { await db.query('select * from claim_notification_emails(20)'); throw Error('Customer claimed email worker jobs'); } catch(e) { if(!e.message.includes('permission denied'))throw e; }
await db.exec('reset role');
await db.exec('set role service_role');
const mailJobs=await db.query('select * from claim_notification_emails(20)');
if(mailJobs.rows.length!==1||mailJobs.rows[0].notification_id!==mailNotice.rows[0].id)throw Error('Verified email was not queued');
if((await db.query('select * from claim_notification_emails(20)')).rows.length)throw Error('Concurrent email worker claimed leased job');
await db.query('select finish_notification_email($1,$2,$3)',[mailJobs.rows[0].notification_id,mailJobs.rows[0].lease,'provider-test']);
if((await db.query('select * from claim_notification_emails(20)')).rows.length)throw Error('Sent email queued again');
await db.exec('reset role');
console.log('Email queue is server-only, requires verified recipients, leases jobs once and does not resend completed jobs: pass.');
await db.query("select set_config('request.jwt.claim.sub',$1,false)",[booster]);
await db.exec('set role authenticated');
try {
  await db.query("insert into order_status_events(order_id,status,actor_id,actor_role,note) values($1,'completed',$2,'admin','Forged event')",[updateOrder.id,booster]);
  throw Error('Booster forged a staff timeline event');
} catch (error) { if(error.code!=='42501') throw error; }
await db.query("select record_order_status($1,'in_progress','Authorized after timeline lockdown')",[updateOrder.id]);
const legitimateEvent=await db.query("select id from order_status_events where order_id=$1 and note='Authorized after timeline lockdown'",[updateOrder.id]);
if(legitimateEvent.rows.length!==1)throw Error('Authorized status procedure lost timeline write access');
await db.exec('reset role');
console.log('Timeline is client-read-only; authorized status procedures still append history: pass.');
const proofBucket=(await db.query("select * from storage.buckets where id='rank-proofs'")).rows[0];
if(proofBucket.public || Number(proofBucket.file_size_limit)!==5242880 || proofBucket.allowed_mime_types.join(',')!=='image/png,image/jpeg') throw Error('Rank-proof bucket constraints missing');
const retired=(await db.query("select expires_at<=now() as expired from admin_invite_codes where code='EKB-OWNER-2026'")).rows[0];
if(!retired?.expired)throw Error('Historical bootstrap invite still active');
// Match the provider's Storage table privilege; hosted tests separately exercise its RLS.
await db.exec('grant select on storage.objects to authenticated');
await db.query("select set_config('request.jwt.claim.sub',$1,false)",[who]);
await db.exec('set role authenticated');
try { await db.query("select redeem_admin_code('EKB-OWNER-2026')");throw Error('Historical bootstrap invite granted staff'); } catch(error) {if(!/expired/i.test(error.message))throw error;}
for(const patch of ["'approved',null,null,null","'pending',null,'Forged review',null"]){
 try { await db.query("insert into booster_applications(user_id,display_name,peak_rank,pitch,status,reviewer_id,reviewer_note,reviewed_at) values($1,'QA','Immortal','QA evidence policy',"+patch+")",[who]);throw Error('Forged application accepted'); }catch(error){if(error.code!=='42501')throw error;}
}
await db.query("insert into booster_applications(user_id,display_name,peak_rank,pitch) values($1,'QA','Immortal','QA normal pending application')",[who]);
await db.exec('reset role');
console.log('Rank-proof bucket constraints, pending-only applications and retired bootstrap invite: pass.');
{
  const buyer=crypto.randomUUID(), other=crypto.randomUUID(), guest=crypto.randomUUID();
  await db.query("insert into auth.users(id,is_anonymous) values ($1,false),($2,false),($3,true)",[buyer,other,guest]);
  const code='VELA2027';
  const order=()=>({...details,id:crypto.randomUUID(),session:"cs_"+crypto.randomUUID(),promo:code,
    base:20,total:18,credits:0,pct:10,promo_discount:2});
  const preview=async (id,input=code)=>{
    await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);
    await db.exec(id?'set role authenticated':'set role anon');
    try { return (await db.query("select * from lookup_checkout_code($1)",[input])).rows[0]; }
    finally { await db.exec("reset role"); }
  };
  const hold=(id,d)=>db.query("select reserve_checkout($1,$2)",[id,JSON.stringify(d)]);
  const finish=(d,expired)=>db.query("select settle_checkout($1,$2,$3,1800,'eur',$4,$5)",
    [d.id,d.session,buyer,'pi_'+d.id,expired]);
  for(const role of ['anon','authenticated']){
    const {rows:[rights]}=await db.query(`select
      has_table_privilege($1,'checkout_promotions','SELECT') as listing,
      has_function_privilege($1,'resolve_checkout_code(text,uuid)','EXECUTE') as other_users,
      has_function_privilege($1,'reserve_checkout(uuid,jsonb)','EXECUTE') as reserve`,[role]);
    assert.deepEqual(rights,{listing:false,other_users:false,reserve:false});
  }
  assert.equal((await preview('')).reason,'signin');
  assert.equal((await preview(guest)).reason,'signin');
  assert.equal(await preview(buyer,'invalid-code'),undefined);
  assert.deepEqual(await preview(buyer,'  vela2027  '),{kind:'promo',valid:true,discount_percent:10,reason:null});
  await assert.rejects(hold(guest,order()),/Promotion unavailable/);
  for(const patch of [{member_discount:1},{friend:'CV-TEST'},{friend_discount:1},{pct:20},{promo:'INVALID'}]){
    await assert.rejects(hold(buyer,{...order(),...patch}),/Promotion unavailable/);
  }
  const first=order();
  await hold(buyer,first);
  await hold(buyer,first);
  assert.equal((await preview(buyer)).reason,'pending');
  await assert.rejects(hold(buyer,order()),/Promotion unavailable/);
  await hold(other,order());
  await finish(first,true);
  assert.equal((await preview(buyer)).valid,true);
  const paid=order();
  await hold(buyer,paid);
  await finish(paid,false);
  await finish(paid,true);
  assert.equal((await preview(buyer)).reason,'used');
  await assert.rejects(hold(buyer,order()),/Promotion unavailable/);
  const {rows:[record]}=await db.query("select status,promo_discount,friend_code_used from orders where id=$1",[paid.id]);
  assert.equal(record.status,'paid');
  assert.equal(Number(record.promo_discount),2);
  assert.equal(record.friend_code_used,null);
  await assert.rejects(db.query("update orders set promotion_id=null,promo_discount=0 where id=$1",[paid.id]),/cannot be changed/);
  await db.query("insert into friend_codes(owner_id,code,discount_percent) values ($1,'CV-TEST',10)",[other]);
  assert.equal((await preview(other,'CV-TEST')).valid,false);
  assert.deepEqual(await preview(buyer,'cv-test'),{kind:'friend',valid:true,discount_percent:10,reason:null});
  await hold(buyer,{...order(),promo:'',promo_discount:0,friend:'CV-TEST',friend_discount:2});
  assert.equal((await preview(buyer,'CV-TEST')).valid,false);
  console.log('Account promotions, duplicate reservations, paid/expired sessions and friend code redemption: pass.');
}
await db.close();
