begin;

create table public.stripe_event_inbox (
 livemode boolean not null, event_id text not null, type text not null, object_id text not null,
 order_id uuid references public.orders, received_at timestamptz not null default now(),
 processed_at timestamptz, status text not null check(status in ('processing','processed','unmatched','stale')),
 amount_cents bigint, currency text, deadline timestamptz,
 primary key(livemode,event_id)
);
create table public.order_payment_events (
 livemode boolean not null, kind text not null check(kind in ('refund','dispute')), object_id text not null,
 order_id uuid not null references public.orders, payment_intent_id text not null, charge_id text not null,
 status text not null, amount_cents bigint not null check(amount_cents>0), currency text not null,
 last_event_id text not null, event_time bigint not null, updated_at timestamptz not null default now(),
 deadline timestamptz, primary key(livemode,kind,object_id),
 foreign key(livemode,last_event_id) references public.stripe_event_inbox
);
create table public.order_holds (
 id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders,
 reason text not null check(reason in ('refund','partial_refund','dispute')), source_object_id text not null,
 created_at timestamptz not null default now(), released_at timestamptz, released_by uuid, note text,
 unique(order_id,reason,source_object_id)
);
alter table public.stripe_event_inbox enable row level security;
alter table public.order_payment_events enable row level security;
alter table public.order_holds enable row level security;
revoke all on public.stripe_event_inbox,public.order_payment_events,public.order_holds from public,anon,authenticated;
grant all on public.stripe_event_inbox,public.order_payment_events,public.order_holds to service_role;

alter table public.user_notifications drop constraint user_notifications_kind_check,
 add constraint user_notifications_kind_check check(kind in
 ('orderStatus','orderProgress','sessionUpdate','supportReply','refundAlert','disputeAlert','lossAlert','unmatchedAlert','buyerPaused','boosterPaused'));

-- The inbox insert, holds, notifications and existing transactional email trigger commit together.
create function public.record_payment_issue(p jsonb) returns void language plpgsql security definer
set search_path=public,pg_temp as $$
declare
 live boolean := (p->>'live')::boolean;
 eid text := p->>'event'; typ text := p->>'type'; obj text := p->>'object';
 pi text := p->>'intent'; ch text := p->>'charge'; cur text := p->>'currency';
 amt bigint := (p->>'amount')::bigint; ts bigint := (p->>'created')::bigint;
 due timestamptz := to_timestamp((p->>'due')::bigint);
 refund boolean := typ='charge.refunded';
 k text := case when refund then 'refund' else 'dispute' end;
 st text := p->>'status'; why text; alert text; oid uuid; total bigint;
 o orders%rowtype; prior order_payment_events%rowtype; fresh boolean; was_held boolean;
begin
 insert into stripe_event_inbox(livemode,event_id,type,object_id,status,amount_cents,currency,deadline)
 values(live,eid,typ,obj,'processing',amt,cur,due) on conflict do nothing;
 if not found then return; end if;

 if (p->>'eligible')::boolean and cur='eur' and amt>0 and ch<>'' and pi<>'' and obj<>''
    and (select count(*) from orders where stripe_payment_intent_id=pi)=1 then
   select * into o from orders where stripe_payment_intent_id=pi and paid_at is not null
     and status<>'pending' and checkout_selection is not null for update;
   total:=round(o.total_price*100)::bigint;
   if amt<=total and (not refund or (p->>'captured')::bigint=total) then oid:=o.id; end if;
 end if;
 select * into prior from order_payment_events where livemode=live and object_id=obj and kind=k for update;
 fresh:=not found;
 if not fresh and (prior.order_id is distinct from oid or prior.charge_id<>ch) then oid:=null; end if;
 if oid is null then
   alert:='unmatchedAlert';
 elsif not fresh and (
   (refund and amt<=prior.amount_cents) or
   (not refund and (prior.status in ('won','lost') or
       (ts<prior.event_time and typ<>'charge.dispute.closed')))) then
   update stripe_event_inbox set status='stale',processed_at=now(),order_id=oid where livemode=live and event_id=eid;
   return;
 else
   select exists(select from order_holds where order_id=oid and released_at is null) into was_held;
   why:=case when not refund then 'dispute' when amt=total then 'refund' else 'partial_refund' end;
   if refund then st:=why;
   elsif typ<>'charge.dispute.closed' and st in ('won','lost') then st:='open'; end if;
   insert into order_payment_events(livemode,kind,object_id,order_id,payment_intent_id,charge_id,status,
     amount_cents,currency,last_event_id,event_time,deadline)
   values(live,k,obj,oid,pi,ch,st,amt,cur,eid,ts,due)
   on conflict(livemode,kind,object_id) do update set status=excluded.status,
     amount_cents=excluded.amount_cents,last_event_id=eid,event_time=ts,updated_at=now(),deadline=due;
   if st='won' then
     update order_holds set released_at=now(),note='Stripe dispute won'
       where order_id=oid and reason='dispute' and source_object_id=obj and released_at is null;
   else
     if why='refund' then
       update order_holds set released_at=now(),note='Superseded by full refund'
        where order_id=oid and reason='partial_refund' and source_object_id=obj and released_at is null;
     end if;
     insert into order_holds(order_id,reason,source_object_id) values(oid,why,obj)
       on conflict(order_id,reason,source_object_id) do update
       set released_at=null,released_by=null,note=null,created_at=now()
       where order_holds.released_at is not null and (refund or st='lost');
     if not was_held and found then
       insert into user_notifications(user_id,kind,path) values(o.user_id,'buyerPaused','/orders/'||oid);
       if o.booster_id is not null then
         insert into user_notifications(user_id,kind,path) values(o.booster_id,'boosterPaused','/orders/'||oid);
       end if;
     end if;
     alert:=case when refund then 'refundAlert' when st='lost' then 'lossAlert'
            when fresh or due is distinct from prior.deadline then 'disputeAlert' end;
   end if;
 end if;
 if alert is not null then
   insert into user_notifications(user_id,kind,details,path)
   select distinct user_id,alert,jsonb_build_object('id',coalesce(oid::text,eid),
     'amount',coalesce((amt::numeric/100)::text,'?'),'currency',coalesce(cur,'?'),
     'deadline',coalesce(to_char(due at time zone 'UTC','YYYY-MM-DD HH24:MI "UTC"'),'-')),'/admin'
   from user_roles where role='admin';
 end if;
 update stripe_event_inbox set processed_at=now(),order_id=oid,
   status=case when oid is null then 'unmatched' else 'processed' end where livemode=live and event_id=eid;
end $$;
revoke all on function public.record_payment_issue(jsonb) from public,anon,authenticated;
grant execute on function public.record_payment_issue(jsonb) to service_role;

-- Order updates already lock the order. Lock that same row before any payout mutation.
create function public.guard_payment_hold() returns trigger language plpgsql security definer
set search_path=public,pg_temp as $$
declare oid uuid;
begin
 if tg_table_name='orders' then
   oid:=old.id;
   if tg_op='UPDATE' and new.status='cancelled' and old.status in ('paid','in_progress')
      and has_role(auth.uid(),'admin') and
      (to_jsonb(new)-'status'-'updated_at')=(to_jsonb(old)-'status'-'updated_at') then return new; end if;
 else
   if tg_op='UPDATE' and new.order_id<>old.order_id then raise exception 'Immutable earning order'; end if;
   oid:=case when tg_op='DELETE' then old.order_id else new.order_id end;
   perform 1 from orders where id=oid for update;
 end if;
 if exists(select from order_holds where order_id=oid and released_at is null) then
   raise exception 'Payment hold' using errcode='55000';
 end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end $$;
create trigger guard_order_hold before update or delete on public.orders for each row execute function public.guard_payment_hold();
create trigger guard_earning_hold before insert or update or delete on public.booster_earnings for each row execute function public.guard_payment_hold();

alter function public.available_boosts() rename to available_boosts_before_holds;
revoke all on function public.available_boosts_before_holds() from public,anon,authenticated;
create function public.available_boosts() returns table(id uuid,order_number text,game public.order_game,region public.order_region,mode public.order_mode,
 from_rank text,to_rank text,total_price numeric,priority boolean) language sql stable security definer set search_path=public,pg_temp as $$
 select b.* from available_boosts_before_holds() b where not exists
 (select from order_holds h where h.order_id=b.id and h.released_at is null)
$$;
revoke all on function public.available_boosts() from public,anon;
grant execute on function public.available_boosts() to authenticated;

create function public.review_payment_hold(hold_id uuid, decision text, review_note text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare oid uuid;
begin
 if auth.uid() is null or not has_role(auth.uid(),'admin') then raise exception 'Forbidden' using errcode='42501'; end if;
 if nullif(trim(review_note),'') is null or length(review_note)>500 then raise exception 'Review note required'; end if;
 select order_id into strict oid from order_holds where id=hold_id;
 perform 1 from orders where id=oid for update;
 perform 1 from order_holds where id=hold_id and released_at is null for update;
 if not found then raise exception 'Inactive hold'; end if;
 if decision='release' then
   update order_holds set released_by=auth.uid(),released_at=now(),note=review_note where id=hold_id;
 elsif decision='cancel' then
   -- Keep private review notes out of the public order timeline. Cancellation retains the payout hold.
   perform record_order_status(oid,'cancelled',null);
   update order_holds set note=review_note where id=hold_id;
 else raise exception 'Invalid decision'; end if;
end $$;
revoke all on function public.review_payment_hold(uuid,text,text) from public,anon;
grant execute on function public.review_payment_hold(uuid,text,text) to authenticated;

create view public.order_payment_issues with (security_barrier=true,security_invoker=false) as
 select h.id hold_id,o.id order_id,o.user_id buyer_id,o.status::text work_status,
   round(o.total_price*100)::bigint captured_cents,e.amount_cents,e.currency,h.reason,
   e.status action,e.deadline,e.object_id,e.updated_at
 from public.order_holds h join public.orders o on o.id=h.order_id
 join public.order_payment_events e on e.order_id=h.order_id and e.object_id=h.source_object_id
 where h.released_at is null and public.has_role(auth.uid(),'admin')
 union all
 select null,null,null,null,null,i.amount_cents,i.currency,'unmatched','unmatched',i.deadline,i.object_id,i.received_at
 from public.stripe_event_inbox i where i.status='unmatched' and public.has_role(auth.uid(),'admin');
revoke all on public.order_payment_issues from public,anon,authenticated;
grant select on public.order_payment_issues to authenticated;
commit;

-- Rollback: revert webhook and UI first, suspend payouts/work, export all three tables,
-- reconcile active holds manually and retain the audit data. Run only after clearance.
-- begin;
-- drop trigger guard_order_hold on public.orders;
-- drop trigger guard_earning_hold on public.booster_earnings;
-- drop function public.guard_payment_hold(),public.review_payment_hold(uuid,text,text),public.record_payment_issue(jsonb);
-- drop view public.order_payment_issues;
-- drop function public.available_boosts();
-- alter function public.available_boosts_before_holds() rename to available_boosts;
-- grant execute on function public.available_boosts() to authenticated;
-- Keep the expanded notification constraint for historical alerts and archive the private tables.
-- commit;
