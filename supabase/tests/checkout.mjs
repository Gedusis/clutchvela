import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
const db = new PGlite();
await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
create schema auth;create table auth.users(id uuid primary key,email text, raw_user_meta_data jsonb default '{}',created_at timestamptz default now());
create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create schema storage;create table storage.buckets(id text primary key,name text, public boolean);create table storage.objects(bucket_id text,name text,owner uuid);
create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$; create publication supabase_realtime;`);
for (const f of fs.readdirSync("supabase/migrations").sort()) {
  try {
    await db.exec(fs.readFileSync("supabase/migrations/" + f, "utf8"));
  } catch (e) {
    console.error(f, e.message);
    process.exit(1);
  }
}
console.log("All migrations applied");
const who = crypto.randomUUID(),
  id = crypto.randomUUID(),
  session = "cs_fake";
await db.query("insert into auth.users(id) values($1)", [who]);
await db.query("update profiles set credit_balance=5 where user_id=$1", [who]);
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
if (Number(result.credit_balance) !== 3 || Number(result.token_balance) !== 1)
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
if (membership.is_member || Number(membership.token_balance) !== 1.67)
  throw new Error(JSON.stringify(membership));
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
const { rows: queue } = await db.query("select * from available_boosts()");
if (queue.length !== 1 || queue[0].id !== id)
  throw Error("Expected only the paid order in the queue");
await db.query("select claim_order($1)", [id]);
await db.query("select release_order($1)", [id]);
await db.query("select claim_order($1)", [id]);
await db.query("select complete_order_with_payout($1)", [id]);
await db.query("select complete_order_with_payout($1)", [id]);
await db.query("select touch_booster_presence()");
const presence = await db.query("select online_booster_count() as count");
if (presence.rows[0].count !== 1) throw Error("Verified booster missing from presence");
await db.query("update booster_presence set seen_at=now()-interval '6 minutes'");
const expiredPresence = await db.query("select online_booster_count() as count");
if (expiredPresence.rows[0].count !== 0) throw Error("Expired booster still online");
await db.query("select set_config('request.jwt.claim.sub',$1,false)", [who]);
// Supabase grants table access to authenticated clients; order RLS filters rows.
await db.exec("grant select on orders to authenticated; grant usage on schema auth to authenticated; set role authenticated");
const dashboard = await db.query("select status,progress_pct from orders where id=$1 and user_id=auth.uid()", [id]);
if (dashboard.rows[0]?.status !== "completed" || dashboard.rows[0]?.progress_pct !== 100)
  throw Error("Completed order missing from customer's dashboard");
await db.exec("reset role");
const { rows: payouts } = await db.query(
  "select net_amount from booster_earnings where order_id=$1",
  [id],
);
if (payouts.length !== 1 || Number(payouts[0].net_amount) !== 7)
  throw Error("Incorrect booster payout");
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
await db.close();
