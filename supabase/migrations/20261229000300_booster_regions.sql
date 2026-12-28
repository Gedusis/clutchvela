begin;

-- A profile's application text is a request, never proof of region access.
create table public.booster_regions (
  user_id uuid references public.booster_profiles(user_id) on delete cascade,
  region public.order_region not null,
  approved_at timestamptz not null default now(),
  approved_by uuid references auth.users on delete set null,
  primary key(user_id,region)
);
alter table public.booster_regions enable row level security;
revoke all on public.booster_regions from public,anon,authenticated;
grant select(user_id,region) on public.booster_regions to authenticated;
create policy "View own approved regions or administer boosters" on public.booster_regions
  for select to authenticated using (user_id=auth.uid() or public.has_role(auth.uid(),'admin'));

-- One region per action so two admins editing different regions cannot undo each other's work.
create function public.set_booster_region(_user_id uuid,_region public.order_region,_enabled boolean)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if auth.uid() is null or not has_role(auth.uid(),'admin') then raise exception 'Forbidden' using errcode='42501'; end if;
  if _region is null or _enabled is null then raise exception 'Invalid region'; end if;
  perform 1 from booster_profiles where user_id=_user_id for update;
  if not found then raise exception 'Booster unavailable'; end if;
  if _enabled then
    insert into booster_regions(user_id,region,approved_by) values(_user_id,_region,auth.uid())
      on conflict (user_id,region) do nothing;
  else
    delete from booster_regions where user_id=_user_id and region=_region;
  end if;
end $$;

create function public.approve_booster_for_regions(_application_id uuid,_regions public.order_region[])
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare uid uuid; r public.order_region;
begin
  if auth.uid() is null or not has_role(auth.uid(),'admin') then raise exception 'Forbidden' using errcode='42501'; end if;
  if coalesce(cardinality(_regions),0) not between 1 and 2 then raise exception 'Choose a region'; end if;
  perform approve_booster_application(_application_id,null);
  select user_id into strict uid from booster_applications where id=_application_id;
  update booster_profiles set is_active=true,is_verified=true,verified_at=now() where user_id=uid;
  delete from booster_regions where user_id=uid;
  foreach r in array _regions loop
    perform set_booster_region(uid,r,true);
  end loop;
end $$;
revoke all on function public.set_booster_region(uuid,public.order_region,boolean),
  public.approve_booster_for_regions(uuid,public.order_region[]) from public,anon,authenticated;
grant execute on function public.set_booster_region(uuid,public.order_region,boolean),
  public.approve_booster_for_regions(uuid,public.order_region[]) to authenticated;

-- The existing queue handles profile verification, paid status and payment holds.
alter function public.available_boosts() rename to available_boosts_before_regions;
revoke all on function public.available_boosts_before_regions() from public,anon,authenticated;
create function public.available_boosts() returns table(id uuid,order_number text,game public.order_game,region public.order_region,mode public.order_mode,
 from_rank text,to_rank text,total_price numeric,priority boolean) language sql stable security definer set search_path=public,pg_temp as $$
  select b.* from available_boosts_before_regions() b
  where has_role(auth.uid(),'admin') or exists (
    select from booster_regions r where r.user_id=auth.uid() and r.region=b.region
  )
$$;

-- Recheck inside the claim transaction even if a booster has an old queue open.
-- Hold the permission row until the original atomic assignment and event are committed.
alter function public.claim_order(uuid) rename to claim_order_before_regions;
revoke all on function public.claim_order_before_regions(uuid) from public,anon,authenticated;
create function public.claim_order(_order_id uuid) returns void language plpgsql security definer
set search_path=public,pg_temp as $$
begin
  if not has_role(auth.uid(),'admin') then
    perform 1 from booster_regions r join orders o on o.region=r.region
      where r.user_id=auth.uid() and o.id=_order_id for update of o for share of r;
    if not found then raise exception 'Order is no longer available' using errcode='42501'; end if;
  end if;
  perform claim_order_before_regions(_order_id);
end $$;
revoke all on function public.available_boosts(),public.claim_order(uuid) from public,anon,authenticated;
grant execute on function public.available_boosts(),public.claim_order(uuid) to authenticated;
commit;
