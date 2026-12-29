begin;

-- Keep the private region grants and individual orders behind their existing policies.
create function public.public_team_stats(_profile uuid default null)
returns table(profile_id uuid, regions public.order_region[], completed bigint)
language sql stable security definer set search_path=public,pg_temp as $$
  select b.id,
    array(select r.region from public.booster_regions r where r.user_id=b.user_id order by r.region),
    (select count(*) from public.orders o where o.booster_id=b.user_id and o.status='completed')
  from public.booster_profiles b
  where b.is_active and b.is_verified and (_profile is null or b.id=_profile)
    and public.has_role(b.user_id,'booster')
$$;

revoke all on function public.public_team_stats(uuid) from public,anon,authenticated;
grant execute on function public.public_team_stats(uuid) to anon,authenticated;
commit;
