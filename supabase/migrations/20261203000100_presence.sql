create table public.booster_presence (
  user_id uuid primary key references auth.users(id) on delete cascade,
  seen_at timestamptz not null
);
alter table public.booster_presence enable row level security;
revoke all on public.booster_presence from public, anon, authenticated;
create function public.touch_booster_presence() returns void
language sql security definer set search_path=public as $$
  insert into booster_presence(user_id,seen_at)
  select user_id,now() from booster_profiles where user_id=auth.uid() and is_verified
  on conflict(user_id) do update set seen_at=excluded.seen_at
$$;
revoke all on function public.touch_booster_presence() from public;
grant execute on function public.touch_booster_presence() to authenticated;
create function public.online_booster_count() returns integer
language sql stable security definer set search_path=public as $$
  select count(*)::integer from booster_presence p join booster_profiles b using(user_id)
  where b.is_verified and p.seen_at > now()-interval '5 minutes'
$$;
revoke all on function public.online_booster_count() from public;
grant execute on function public.online_booster_count() to anon,authenticated;
