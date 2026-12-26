begin;

-- Tips are independent platform charges. No change to the order, rewards or booster earnings.
create table public.order_tips (
  id uuid primary key,
  order_id uuid not null references public.orders,
  buyer_id uuid not null,
  booster_id uuid,
  recipient text not null check (recipient in ('booster','team')),
  amount_cents integer not null check (amount_cents between 100 and 50000),
  currency text not null check (currency in ('eur','usd','cad')),
  session_id text not null unique check (session_id <> ''),
  intent_id text unique,
  state text not null default 'open' check (state in ('open','processing','failed','paid')),
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  decision text check (decision in ('kept','approved')),
  reviewed_by uuid,
  reviewed_at timestamptz,
  payout_reference text,
  recorded_by uuid,
  recorded_at timestamptz,
  check (recipient <> 'booster' or booster_id is not null),
  check ((state = 'paid') = (paid_at is not null)),
  check (state <> 'paid' or intent_id is not null),
  check (decision is null or (state = 'paid' and reviewed_by is not null and reviewed_at is not null)),
  check (decision <> 'approved' or booster_id is not null),
  check (payout_reference is null or (decision is not distinct from 'approved' and recorded_by is not null and recorded_at is not null))
);
create unique index one_active_tip_per_order on public.order_tips(order_id) where state <> 'failed';
alter table public.order_tips enable row level security;
revoke all on public.order_tips from public, anon, authenticated, service_role;

-- These two calls surround Stripe session creation. Recheck ownership and assignment
-- under the order lock before handing a payable URL to the browser.
create function public.tip_checkout_context(oid uuid, buyer uuid)
returns jsonb language sql stable security definer set search_path=public,pg_temp as $$
  select jsonb_build_object('currency',o.payment_currency, 'booster',o.booster_id,
    'number',o.order_number, 'active',t.id, 'state',t.state, 'session',t.session_id,
    'cents',t.amount_cents, 'recipient',t.recipient)
  from orders o left join order_tips t on t.order_id=o.id and t.state <> 'failed'
  where o.id=oid and o.user_id=buyer and o.status='completed'
    and (t.id is null or (t.buyer_id=buyer and t.booster_id is not distinct from o.booster_id))
    and not exists(select from order_holds where order_id=o.id and released_at is null)
$$;

create function public.bind_tip_checkout(tid uuid, oid uuid, buyer uuid, booster uuid,
  preference text, cents integer, currency_code text, sid text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
  perform 1 from orders where id=oid and user_id=buyer and status='completed'
    and booster_id is not distinct from booster and payment_currency=currency_code for update;
  if not found or exists(select from order_holds where order_id=oid and released_at is null)
    then raise exception 'Order unavailable'; end if;
  insert into order_tips(id,order_id,buyer_id,booster_id,recipient,amount_cents,currency,session_id)
    values(tid,oid,buyer,booster,preference,cents,currency_code,sid);
end $$;

-- Remember payment issues even when Stripe delivers them before Checkout confirmation.
alter table public.stripe_event_inbox add column tip_intent text, add column dispute_won boolean;
create index tip_risk_events on public.stripe_event_inbox(tip_intent) where tip_intent is not null;

create function public.settle_tip_checkout(tid uuid, oid uuid, buyer uuid, sid text,
  cents integer, currency_code text, intent text, outcome text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare tip order_tips%rowtype;
begin
  if outcome is null or outcome not in ('paid','processing','failed') then raise exception 'Invalid outcome'; end if;
  -- A risk event for the same intent can arrive before its Checkout event.
  if intent is not null then perform pg_advisory_xact_lock(hashtextextended('tip:'||intent,0)); end if;
  select * into tip from order_tips where id=tid for update;
  -- An unexposed session can expire after another request won the unique index race.
  if not found and outcome='failed' then return; end if;
  if not found or tip.order_id is distinct from oid or tip.buyer_id is distinct from buyer
    or tip.session_id is distinct from sid or tip.amount_cents is distinct from cents
    or tip.currency is distinct from currency_code
    or (outcome='paid' and nullif(intent,'') is null)
    or (tip.intent_id is not null and intent is not null and tip.intent_id<>intent)
    then raise exception 'Tip payment mismatch'; end if;
  if tip.state='paid' or tip.state=outcome then return; end if;
  if tip.state='failed' then
    if outcome='paid' then raise exception 'Payment after terminal failure'; end if;
    return;
  end if;
  update order_tips set state=outcome, intent_id=coalesce(intent,intent_id),
    paid_at=case when outcome='paid' then now() end where id=tid;
  if intent is not null then
    update stripe_event_inbox set status='processed' where tip_intent=intent and status='unmatched';
  end if;
end $$;

revoke all on function public.tip_checkout_context(uuid,uuid),
  public.bind_tip_checkout(uuid,uuid,uuid,uuid,text,integer,text,text),
  public.settle_tip_checkout(uuid,uuid,uuid,text,integer,text,text,text) from public,anon,authenticated;
grant execute on function public.tip_checkout_context(uuid,uuid),
  public.bind_tip_checkout(uuid,uuid,uuid,uuid,text,integer,text,text),
  public.settle_tip_checkout(uuid,uuid,uuid,text,integer,text,text,text) to service_role;

-- A tip refund or dispute must never freeze the order's regular payout.
alter function public.record_payment_issue(jsonb) rename to record_order_payment_issue;
revoke execute on function public.record_order_payment_issue(jsonb) from service_role;
create function public.record_payment_issue(p jsonb) returns void language plpgsql security definer
set search_path=public,pg_temp as $$
declare
  pi text := nullif(p->>'intent','');
  live boolean := (p->>'live')::boolean;
  won boolean := p->>'type'='charge.dispute.closed' and p->>'status'='won';
  eligible boolean := (p->>'eligible')::boolean and pi is not null;
  tid uuid;
begin
  if eligible then
    perform pg_advisory_xact_lock(hashtextextended('tip:'||pi,0));
    select id into tid from order_tips where intent_id=pi for update;
  end if;
  if tid is not null then
    insert into stripe_event_inbox(livemode,event_id,type,object_id,status,amount_cents,currency,deadline,processed_at,tip_intent,dispute_won)
    values(live,p->>'event',p->>'type',p->>'object','processed',(p->>'amount')::bigint,p->>'currency',
      to_timestamp((p->>'due')::bigint),now(),pi,won) on conflict do nothing;
  else
    perform record_order_payment_issue(p);
    if eligible then
      update stripe_event_inbox set tip_intent=pi,dispute_won=won
        where livemode=live and event_id=p->>'event' and status='unmatched' and tip_intent is null;
    end if;
  end if;
end $$;
revoke all on function public.record_payment_issue(jsonb) from public,anon,authenticated;
grant execute on function public.record_payment_issue(jsonb) to service_role;

create function public.tip_on_hold(t public.order_tips) returns boolean language sql stable
set search_path=public,pg_temp as $$
  select not exists(select from orders o where o.id=t.order_id and o.status='completed'
      and o.user_id=t.buyer_id and o.booster_id is not distinct from t.booster_id)
    or exists(select from order_holds where order_id=t.order_id and released_at is null)
    or exists(select from stripe_event_inbox e where e.tip_intent=t.intent_id
      and not exists(select from stripe_event_inbox w where w.tip_intent=e.tip_intent
        and w.object_id=e.object_id and w.dispute_won))
$$;
revoke all on function public.tip_on_hold(public.order_tips) from public,anon,authenticated;

create view public.my_order_tips with (security_barrier=true) as
  select id,order_id,recipient,amount_cents,currency,state from public.order_tips
  where buyer_id=auth.uid() and state<>'failed';

create function public.admin_order_tips()
returns table(id uuid,order_id uuid,order_number text,booster_id uuid,booster_name text,recipient text,
  amount_cents integer,currency text,paid_at timestamptz,intent_id text,decision text,payout_reference text,on_hold boolean)
language sql stable security definer set search_path=public,pg_temp as $$
  select t.id,t.order_id,o.order_number,t.booster_id,b.display_name,t.recipient,t.amount_cents,
    t.currency,t.paid_at,t.intent_id,t.decision,t.payout_reference,tip_on_hold(t)
  from order_tips t join orders o on o.id=t.order_id
  left join booster_profiles b on b.user_id=t.booster_id
  where has_role(auth.uid(),'admin') and t.state='paid'
$$;

-- Record a human decision, then a separate confirmation of an external payout.
-- Neither action can move money or add a second booster earning.
create function public.review_order_tip(tid uuid, action text, reference text default null)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare tip order_tips%rowtype; actor uuid := auth.uid();
begin
  if actor is null or not has_role(actor,'admin') then raise exception 'Forbidden' using errcode='42501'; end if;
  perform 1 from orders where id=(select order_id from order_tips where id=tid) for update;
  select * into strict tip from order_tips where id=tid for update;
  if tip.state<>'paid' or tip_on_hold(tip) or tip.payout_reference is not null
    then raise exception 'Tip unavailable'; end if;
  if action in ('kept','approved') and tip.decision is null then
    if action='approved' and tip.booster_id is null then raise exception 'No booster'; end if;
    update order_tips set decision=action, reviewed_at=now(), reviewed_by=actor where id=tid;
  elsif action='sent' and tip.decision='approved' and length(trim(reference)) between 1 and 120 then
    update order_tips set payout_reference=trim(reference), recorded_at=now(), recorded_by=actor where id=tid;
  else
    raise exception 'Invalid tip review';
  end if;
end $$;
revoke all on public.my_order_tips from public,anon,authenticated;
grant select on public.my_order_tips to authenticated;
revoke all on function public.admin_order_tips(), public.review_order_tip(uuid,text,text) from public,anon,authenticated;
grant execute on function public.admin_order_tips(), public.review_order_tip(uuid,text,text) to authenticated;
commit;
