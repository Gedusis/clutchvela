create table public.user_notifications(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 kind text not null check(kind in ('orderStatus','orderProgress','sessionUpdate','supportReply')),
 details jsonb not null default '{}',
 path text not null,
 read_at timestamptz,
 created_at timestamptz not null default now()
);
create index notifications_inbox on public.user_notifications(user_id,created_at desc);
alter table public.user_notifications enable row level security;
revoke all on public.user_notifications from anon,authenticated;
grant select,update(read_at) on public.user_notifications to authenticated;
create policy "Own notification inbox" on public.user_notifications for select to authenticated using(user_id=auth.uid());
create policy "Own read state" on public.user_notifications for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
alter publication supabase_realtime add table public.user_notifications;

create function public.notify_order_change() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if new.status is distinct from old.status then
  insert into user_notifications(user_id,kind,details,path) values(new.user_id,'orderStatus',jsonb_build_object('number',new.order_number,'status',new.status),'/orders/'||new.id);
 elsif new.status='in_progress' and floor(coalesce(new.progress_pct,0)/25)>floor(coalesce(old.progress_pct,0)/25) then
  insert into user_notifications(user_id,kind,details,path) values(new.user_id,'orderProgress',jsonb_build_object('number',new.order_number,'progress',new.progress_pct),'/orders/'||new.id);
 end if;
 return new;
end $$;
create trigger order_notification after update on public.orders for each row execute function public.notify_order_change();
create function public.notify_session_change() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if tg_op='INSERT' or new.status is distinct from old.status or new.requested_at is distinct from old.requested_at then
  insert into user_notifications(user_id,kind,details,path) values(new.user_id,'sessionUpdate',jsonb_build_object('status',new.status),'/coaching-studio#coaching-calendar');
 end if;
 return new;
end $$;
create trigger session_notification after insert or update on public.coaching_sessions for each row execute function public.notify_session_change();
create function public.notify_support_reply() returns trigger language plpgsql security definer set search_path=public as $$
declare customer uuid;
begin
 select user_id into customer from support_threads where id=new.thread_id;
 if customer is not null and new.sender_id is distinct from customer and (has_role(new.sender_id,'admin') or has_role(new.sender_id,'support')) then
  insert into user_notifications(user_id,kind,path) values(customer,'supportReply','/dashboard#support-tickets');
 end if;
 return new;
end $$;
create trigger support_reply_notification after insert on public.support_messages for each row execute function public.notify_support_reply();
revoke all on function public.notify_order_change(),public.notify_session_change(),public.notify_support_reply() from public;

alter table public.booster_profiles
 add column specialties text[] not null default '{}',
 add column achievement_text text not null default '' check(length(achievement_text)<=1200),
 add column achievement_url text not null default '' check(length(achievement_url)<=1000 and (achievement_url='' or achievement_url ~ '^https://[^[:space:]]+$')),
 add column achievement_verified_at timestamptz,
 add constraint valid_specialties check(specialties <@ array['precision','tracking','movement','vod','teamplay']::text[] and cardinality(specialties)<=5);
grant select on public.booster_profiles to anon,authenticated;
grant update(specialties,achievement_text,achievement_url,achievement_verified_at,bio) on public.booster_profiles to authenticated;
-- A coach cannot keep an approval after changing the claim/evidence or approve themselves.
create function public.guard_coaching_achievement() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if tg_op='INSERT' then
  if new.achievement_verified_at is not null and not has_role(auth.uid(),'admin') then raise exception 'Staff review required'; end if;
 elsif new.achievement_text is distinct from old.achievement_text or new.achievement_url is distinct from old.achievement_url then
  new.achievement_verified_at:=null;
 elsif new.achievement_verified_at is distinct from old.achievement_verified_at and not has_role(auth.uid(),'admin') then raise exception 'Staff review required';
 end if;
 if new.achievement_verified_at is not null and (new.achievement_text='' or new.achievement_url='') then raise exception 'Achievement and evidence required'; end if;
 return new;
end $$;
create trigger coaching_achievement_guard before insert or update on public.booster_profiles for each row execute function public.guard_coaching_achievement();
revoke all on function public.guard_coaching_achievement() from public;

-- Public totals must not depend on the visitor being able to read private orders.
create function public.booster_public_summary(_profile uuid)
returns table(completed bigint,rating numeric,review_count bigint)
language sql stable security definer set search_path=public as $$
 select (select count(*) from orders o where o.booster_id=b.user_id and o.status='completed'),
 (select avg(r.rating) from reviews r join orders o on o.id=r.order_id where r.booster_id=b.user_id and o.status='completed'),
 (select count(*) from reviews r join orders o on o.id=r.order_id where r.booster_id=b.user_id and o.status='completed')
 from booster_profiles b where b.id=_profile and b.is_active and b.is_verified;
$$;
revoke all on function public.booster_public_summary(uuid) from public;
grant execute on function public.booster_public_summary(uuid) to anon,authenticated;
