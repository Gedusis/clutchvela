begin;

-- Keep the redeemable text out of storefront assets and shared order records.
create table public.checkout_promotions (
  id text primary key,
  code text unique not null check (code = upper(trim(code)) and length(code) between 1 and 20),
  discount_percent integer not null check (discount_percent between 1 and 100),
  active boolean not null default true
);
alter table public.checkout_promotions enable row level security;
revoke all on public.checkout_promotions from public, anon, authenticated;
insert into public.checkout_promotions(id,code,discount_percent) values ('discord-2027','VELA2027',10);

alter table public.orders
  add column promotion_id text references public.checkout_promotions(id),
  add column promo_discount numeric(10,2) not null default 0,
  add constraint exclusive_checkout_promotion check (
    (promotion_id is null and promo_discount=0) or
    (promotion_id is not null and promo_discount>0 and member_discount=0
      and friend_code_used is null and friend_code_discount=0)
  );

-- Existing settlement cancels unpaid expired/failed sessions. Paid orders keep
-- their reservation even if staff cancel them later. Includes concurrent tabs.
create unique index checkout_promotion_once on public.orders(user_id,promotion_id)
  where promotion_id is not null and (status <> 'cancelled' or paid_at is not null);

-- Older installations may still have table-wide update grants for order work.
create function public.protect_checkout_promotion() returns trigger
language plpgsql set search_path=public,pg_temp as $$
begin
  if new.promotion_id is distinct from old.promotion_id or new.promo_discount is distinct from old.promo_discount then
    raise exception 'Order promotion cannot be changed';
  end if;
  return new;
end $$;
create trigger protect_checkout_promotion before update of promotion_id,promo_discount on public.orders
  for each row execute function public.protect_checkout_promotion();

-- Callers can check one value only. Only the checkout server can choose a buyer.
create function public.resolve_checkout_code(_code text, _customer uuid)
returns table(kind text, discount_percent integer, valid boolean, reason text)
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare
  normalized text:=upper(trim(_code));
  campaign checkout_promotions%rowtype;
  problem text;
begin
  select * into campaign from checkout_promotions c where c.code=normalized and c.active;
  if found then
    if not exists(select 1 from auth.users u where u.id=_customer and u.is_anonymous is not true) then
      problem:='signin';
    else
      select case when o.status='pending' then 'pending' else 'used' end into problem
      from orders o where o.user_id=_customer and o.promotion_id=campaign.id
        and (o.status <> 'cancelled' or o.paid_at is not null);
    end if;
    return query select 'promo'::text,campaign.discount_percent,problem is null,problem;
    return;
  end if;

  return query select 'friend'::text,fc.discount_percent::integer,
      fc.redeemed_at is null and fc.owner_id is distinct from _customer,null::text
    from friend_codes fc where fc.code=normalized;
end $$;
revoke all on function public.resolve_checkout_code(text,uuid) from public,anon,authenticated;
grant execute on function public.resolve_checkout_code(text,uuid) to service_role;

create function public.lookup_checkout_code(_code text)
returns table(kind text, discount_percent integer, valid boolean, reason text)
language sql stable security definer set search_path=public,pg_temp as $$
  select * from public.resolve_checkout_code(_code,auth.uid());
$$;
revoke all on function public.lookup_checkout_code(text) from public;
grant execute on function public.lookup_checkout_code(text) to anon,authenticated;

-- Recheck eligibility inside the existing order/credits transaction, after
-- locking the buyer and accepting retries of an already reserved session.
create or replace function public.reserve_checkout(customer uuid,details jsonb) returns void language plpgsql security definer set search_path=public as $$
declare p profiles%rowtype; o orders%rowtype; oid uuid := (details->>'id')::uuid; code text:=nullif(details->>'friend','');
 promo text:=nullif(details->>'promo','');
 campaign checkout_promotions%rowtype;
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
 if promo is not null then
   select * into campaign from checkout_promotions c where c.code=upper(trim(promo)) and c.active for share;
   if not found or campaign.discount_percent is distinct from (details->>'pct')::integer
      or not exists(select 1 from auth.users u where u.id=customer and u.is_anonymous is not true)
      or code is not null or (details->>'member_discount')::numeric <> 0 or (details->>'friend_discount')::numeric <> 0
      or exists(select 1 from orders where user_id=customer and promotion_id=campaign.id and (status <> 'cancelled' or paid_at is not null))
   then raise exception 'Promotion unavailable'; end if;
 end if;
 insert into orders(id,user_id,game,from_rank,to_rank,from_rank_index,to_rank_index,region,mode,add_ons,priority,base_price,total_price,
 promotion_id,promo_discount,member_discount,friend_code_used,friend_code_discount,credits_applied,priority_via_membership,contact_email,discord_handle,notes,
 stripe_session_id,checkout_selection,checkout_country,terms_accepted_at,priority_period,payment_currency,payment_cents)
 values(oid,customer,(details->>'game')::order_game,details->>'from_rank',details->>'to_rank',(details->>'from_index')::int,(details->>'to_index')::int,
 (details->>'region')::order_region,(details->>'mode')::order_mode,array(select jsonb_array_elements_text(details->'addons')),(details->>'priority')::boolean,
 (details->>'base')::numeric,(details->>'total')::numeric,campaign.id,coalesce((details->>'promo_discount')::numeric,0),
 (details->>'member_discount')::numeric,code,(details->>'friend_discount')::numeric,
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
revoke all on function public.reserve_checkout(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.reserve_checkout(uuid,jsonb) to service_role;
commit;
