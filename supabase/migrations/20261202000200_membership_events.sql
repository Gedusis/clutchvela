create table public.membership_checkout_slots(customer uuid primary key, checkout_key uuid not null default gen_random_uuid(), tier integer not null, created_at timestamptz not null default now());
alter table public.membership_checkout_slots enable row level security;
revoke all on public.membership_checkout_slots from public,anon,authenticated;
create function public.membership_checkout_key(uid uuid,selected integer) returns uuid language plpgsql security definer set search_path=public as $$
declare slot membership_checkout_slots%rowtype;
begin
 perform 1 from profiles where user_id=uid for update;
 if exists(select 1 from profiles where user_id=uid and stripe_subscription_id is not null) then raise exception 'Manage your existing membership'; end if;
 insert into membership_checkout_slots(customer,tier) values(uid,selected) on conflict(customer) do nothing;
 select * into strict slot from membership_checkout_slots where customer=uid;
 if slot.created_at < now()-interval '25 hours' then
   update membership_checkout_slots set checkout_key=gen_random_uuid(),tier=selected,created_at=now() where customer=uid returning * into slot;
 end if;
 if slot.tier<>selected then raise exception 'Finish or expire existing membership checkout'; end if;
 return slot.checkout_key;
end $$;
revoke all on function public.membership_checkout_key(uuid,integer) from public,anon,authenticated;
grant execute on function public.membership_checkout_key(uuid,integer) to service_role;
create table public.membership_deliveries(event_id text primary key);
create table public.membership_subscriptions(subscription_id text primary key,customer uuid not null, activated boolean not null default false, ended boolean not null default false);
alter table public.membership_deliveries enable row level security;
alter table public.membership_subscriptions enable row level security;
revoke all on public.membership_deliveries,public.membership_subscriptions from public,anon,authenticated;
insert into public.membership_subscriptions select stripe_subscription_id,user_id,true,false from public.profiles where stripe_subscription_id is not null;
revoke execute on function public.cancel_membership(uuid) from public,anon,authenticated;
create function public.apply_membership_event(eid text, kind text, customer uuid, sub text, stripe_customer text, tier integer,
 state text,period_end timestamptz, ending boolean, amount numeric) returns void language plpgsql security definer set search_path=public as $$
declare p profiles%rowtype; s membership_subscriptions%rowtype;
begin
 select * into strict p from profiles where user_id=customer for update;
 insert into membership_deliveries values(eid) on conflict do nothing;
 if not found then return; end if;
 insert into membership_subscriptions(subscription_id,customer) values(sub,customer) on conflict do nothing;
 select * into strict s from membership_subscriptions where subscription_id=sub;
 if s.customer<>customer then raise exception 'Subscription mismatch'; end if;
 if s.ended then return; end if;
 if state in ('canceled','incomplete_expired') then
   update membership_subscriptions set ended=true where subscription_id=sub;
   if p.stripe_subscription_id=sub then perform expire_membership(customer,'cancelled','Stripe subscription ended'); end if;
   return;
 end if;
 if p.stripe_subscription_id is not null and p.stripe_subscription_id<>sub then return; end if;
 if state='active' and kind='checkout.session.completed' and not s.activated then
   delete from membership_checkout_slots where membership_checkout_slots.customer=p.user_id;
   perform activate_membership(customer,tier);
   perform link_membership_subscription(customer,stripe_customer,sub);
   perform renew_membership(customer,tier,period_end,sub);
   perform award_tokens(customer,amount,null,'membership_purchase');
   update membership_subscriptions set activated=true where subscription_id=sub;
 elsif p.stripe_subscription_id=sub then
   if state='active' and (p.member_renews_at is null or period_end>p.member_renews_at) then
     perform renew_membership(customer,tier,period_end,sub);
   elsif state in ('past_due','unpaid') then
     perform mark_membership_past_due(customer,'Payment outstanding');
   elsif state='active' then
     update profiles set is_member=true,membership_status='active' where user_id=customer;
   end if;
   perform set_membership_cancel_at_period_end(customer,ending);
 end if;
end $$;
revoke all on function public.apply_membership_event(text,text,uuid,text,text,integer,text,timestamptz,boolean,numeric) from public,anon,authenticated;
grant execute on function public.apply_membership_event(text,text,uuid,text,text,integer,text,timestamptz,boolean,numeric) to service_role;
