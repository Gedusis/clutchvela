begin;

-- Keep total_price, credits and payouts in EUR. The payment fields freeze the
-- exact Stripe amount at reservation, even when storefront rates later change.
-- Pre-migration orders and older checkout clients are always EUR.
alter table public.orders
  add column payment_currency text not null default 'eur' check (payment_currency in ('eur','usd','cad')),
  add column payment_cents bigint,
  add constraint checkout_amount_valid check (
    (payment_currency='eur' and (payment_cents is null or payment_cents=round(total_price*100)::bigint))
    or (payment_currency<>'eur' and payment_cents is not null and payment_cents>0)
  );

create or replace function public.reserve_checkout(customer uuid,details jsonb) returns void language plpgsql security definer set search_path=public as $$
declare p profiles%rowtype; o orders%rowtype; oid uuid := (details->>'id')::uuid; code text:=nullif(details->>'friend','');
begin
 select * into strict p from profiles where user_id=customer for update;
 select * into o from orders where id=oid;
 if found then
   if o.user_id=customer and o.stripe_session_id=details->>'session' and o.status='pending'
     and o.payment_currency=coalesce(details->>'payment_currency','eur')
     and coalesce(o.payment_cents,round(o.total_price*100)::bigint)=coalesce((details->>'payment_cents')::bigint,round((details->>'total')::numeric*100)::bigint)
     then return; end if;
   raise exception 'Checkout unavailable';
 end if;
 if (case when p.is_member then p.membership_tier else 0 end) is distinct from (details->>'tier')::integer then raise exception 'Membership changed'; end if;
 insert into orders(id,user_id,game,from_rank,to_rank,from_rank_index,to_rank_index,region,mode,add_ons,priority,base_price,total_price,
 member_discount,friend_code_used,friend_code_discount,credits_applied,priority_via_membership,contact_email,discord_handle,notes,
 stripe_session_id,checkout_selection,checkout_country,terms_accepted_at,priority_period,payment_currency,payment_cents)
 values(oid,customer,(details->>'game')::order_game,details->>'from_rank',details->>'to_rank',(details->>'from_index')::int,(details->>'to_index')::int,
 (details->>'region')::order_region,(details->>'mode')::order_mode,array(select jsonb_array_elements_text(details->'addons')),(details->>'priority')::boolean,
 (details->>'base')::numeric,(details->>'total')::numeric,(details->>'member_discount')::numeric,code,(details->>'friend_discount')::numeric,
 (details->>'credits')::numeric,(details->>'waived')::boolean,details->>'contact_email',details->>'discord_handle',details->>'notes',
 details->>'session',details->>'selection',details->>'country',now(),p.priority_boosts_period_start,
 coalesce(details->>'payment_currency','eur'),coalesce((details->>'payment_cents')::bigint,
   case when coalesce(details->>'payment_currency','eur')='eur' then round((details->>'total')::numeric*100)::bigint end));
 if details->>'account_username' is not null or details->>'account_password' is not null then
   insert into order_private_credentials values(oid,details->>'account_username',details->>'account_password');
 end if;
 if code is not null and redeem_friend_code(code,customer,oid) is distinct from (details->>'pct')::integer then raise exception 'Code changed'; end if;
 perform spend_credits(customer,(details->>'credits')::numeric,oid);
 if (details->>'waived')::boolean then
   update profiles set priority_boosts_remaining=priority_boosts_remaining-1 where user_id=customer and is_member and priority_boosts_remaining>0;
   if not found then raise exception 'Priority credit unavailable'; end if;
 end if;
end $$;

create or replace function public.settle_checkout(oid uuid, sid text, buyer uuid, cents bigint, currency text, intent text, expired boolean)
returns void language plpgsql security definer set search_path=public as $$
declare o orders%rowtype;
begin
 select * into o from orders where id=oid for update;
 if not found then
   if expired then return; end if;
   raise exception 'Missing paid order';
 end if;
 if o.stripe_session_id is distinct from sid or o.user_id is distinct from buyer or lower(currency) is distinct from o.payment_currency
   or cents is distinct from coalesce(o.payment_cents,round(o.total_price*100)::bigint) then raise exception 'Checkout mismatch'; end if;
 if o.status <> 'pending' then return; end if;
 if expired then
   update orders set status='cancelled' where id=oid;
   if o.credits_applied>0 then
    update profiles set credit_balance=credit_balance+o.credits_applied where user_id=buyer;
    insert into credit_ledger(user_id,delta,reason,order_id) values(buyer,o.credits_applied,'checkout_expired',oid);
   end if;
   update friend_codes set redeemed_at=null,redeemed_by=null,redeemed_order_id=null where redeemed_order_id=oid;
   if o.priority_via_membership then
    update profiles set priority_boosts_remaining=priority_boosts_remaining+1 where user_id=buyer and is_member and priority_boosts_period_start=o.priority_period;
   end if;
   delete from order_private_credentials where order_id=oid;
 else
   if intent is null then raise exception 'Payment reference required'; end if;
   update orders set status='paid',paid_at=now(),stripe_payment_intent_id=intent where id=oid;
   insert into order_status_events(order_id,status,note,actor_role) values(oid,'paid','Stripe payment confirmed','system');
   perform award_tokens(buyer,o.total_price,oid,'boost_purchase');
 end if;
end $$;
revoke all on function public.reserve_checkout(uuid,jsonb), public.settle_checkout(uuid,text,uuid,bigint,text,text,boolean) from public,anon,authenticated;
grant execute on function public.reserve_checkout(uuid,jsonb), public.settle_checkout(uuid,text,uuid,bigint,text,text,boolean) to service_role;

-- Match refunds and disputes to the original charge in its own currency.
create or replace function public.record_payment_issue(p jsonb) returns void language plpgsql security definer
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

 if (p->>'eligible')::boolean and amt>0 and ch<>'' and pi<>'' and obj<>''
    and (select count(*) from orders where stripe_payment_intent_id=pi)=1 then
   select * into o from orders where stripe_payment_intent_id=pi and paid_at is not null
     and payment_currency=cur and status<>'pending' and checkout_selection is not null for update;
   total:=coalesce(o.payment_cents,round(o.total_price*100)::bigint);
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

create or replace view public.order_payment_issues with (security_barrier=true,security_invoker=false) as
 select h.id hold_id,o.id order_id,o.user_id buyer_id,o.status::text work_status,
   coalesce(o.payment_cents,round(o.total_price*100)::bigint) captured_cents,e.amount_cents,e.currency,h.reason,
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
