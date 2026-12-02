-- Apply together with the new checkout client and Edge Functions.
alter table public.orders add column checkout_selection text, add column checkout_country text,
  add column terms_accepted_at timestamptz, add column priority_period timestamptz;
alter table public.orders alter column order_number set default 'CV-' || upper(substr(gen_random_uuid()::text,1,8));
drop policy if exists "Users insert own orders" on public.orders;
drop policy if exists "Users update own pending orders" on public.orders;
revoke insert on public.orders from authenticated, anon;
revoke execute on function public.redeem_friend_code(text,uuid,uuid) from public,anon,authenticated;

create table public.order_private_credentials (
  order_id uuid primary key references public.orders(id) on delete cascade, username text,password text
);
alter table public.order_private_credentials enable row level security;
revoke all on public.order_private_credentials from public,anon,authenticated;
insert into public.order_private_credentials select id,account_username,account_password from public.orders
  where account_username is not null or account_password is not null;
update public.orders set account_username=null, account_password=null where account_username is not null or account_password is not null;
create or replace function public.get_order_credentials(_order_id uuid)
returns table(account_username text,account_password text) language sql stable security definer set search_path=public as $$
 select c.username,c.password from order_private_credentials c join orders o on o.id=c.order_id
 where o.id=_order_id and (o.user_id=auth.uid() or has_role(auth.uid(),'admin') or (o.booster_id=auth.uid() and o.mode='solo'))
$$;

create function public.reserve_checkout(customer uuid,details jsonb) returns void language plpgsql security definer set search_path=public as $$
declare p profiles%rowtype; o orders%rowtype; oid uuid := (details->>'id')::uuid; code text:=nullif(details->>'friend','');
begin
 select * into strict p from profiles where user_id=customer for update;
 select * into o from orders where id=oid;
 if found then
   if o.user_id=customer and o.stripe_session_id=details->>'session' and o.status='pending' then return; end if;
   raise exception 'Checkout unavailable';
 end if;
 if (case when p.is_member then p.membership_tier else 0 end) is distinct from (details->>'tier')::integer then raise exception 'Membership changed'; end if;
 insert into orders(id,user_id,game,from_rank,to_rank,from_rank_index,to_rank_index,region,mode,add_ons,priority,base_price,total_price,
 member_discount,friend_code_used,friend_code_discount,credits_applied,priority_via_membership,contact_email,discord_handle,notes,
 stripe_session_id,checkout_selection,checkout_country,terms_accepted_at,priority_period)
 values(oid,customer,(details->>'game')::order_game,details->>'from_rank',details->>'to_rank',(details->>'from_index')::int,(details->>'to_index')::int,
 (details->>'region')::order_region,(details->>'mode')::order_mode,array(select jsonb_array_elements_text(details->'addons')),(details->>'priority')::boolean,
 (details->>'base')::numeric,(details->>'total')::numeric,(details->>'member_discount')::numeric,code,(details->>'friend_discount')::numeric,
 (details->>'credits')::numeric,(details->>'waived')::boolean,details->>'contact_email',details->>'discord_handle',details->>'notes',
 details->>'session',details->>'selection',details->>'country',now(),p.priority_boosts_period_start);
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

create function public.settle_checkout(oid uuid, sid text, buyer uuid, cents bigint, currency text, intent text, expired boolean)
returns void language plpgsql security definer set search_path=public as $$
declare o orders%rowtype;
begin
 select * into o from orders where id=oid for update;
 if not found then
   if expired then return; end if;
   raise exception 'Missing paid order';
 end if;
 if o.stripe_session_id is distinct from sid or o.user_id is distinct from buyer or lower(currency) is distinct from 'eur'
   or cents is distinct from round(o.total_price*100)::bigint then raise exception 'Checkout mismatch'; end if;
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
