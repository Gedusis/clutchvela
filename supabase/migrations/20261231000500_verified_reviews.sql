begin;

-- Keep the existing unique order constraint and validation trigger. Only the RPCs
-- below may read raw comments, choose the order participant or change visibility.
revoke all on public.reviews from public,anon,authenticated;
revoke select(id,rating,comment,display_name,created_at,booster_id,order_id) on public.reviews from public,anon,authenticated;
drop policy "Anyone can view reviews" on public.reviews;
drop policy "Customers post review for own completed order" on public.reviews;
drop policy "Admins manage reviews" on public.reviews;
alter table public.reviews
  add column comment_state text not null default 'pending' check(comment_state in ('pending','published','hidden')),
  add column moderated_by uuid,
  add column moderated_at timestamptz;
create index reviews_queue on public.reviews(comment_state,created_at desc) where comment is not null;

-- All public readers use the same verified rows. The only visible text is
-- approved text. Names, payment details, order identifiers and user IDs stay private.
create view cv_access.verified_reviews as
select r.id,r.booster_id,r.rating,r.created_at,
  case when r.comment_state='published' then r.comment end as comment,
  o.game::text as game,coalesce(substring(o.checkout_selection from '(?:^|&)service=([^&]+)'),'rank') as service
from public.reviews r join public.orders o on o.id=r.order_id
where o.status='completed' and o.paid_at is not null and o.user_id=r.user_id
  and o.booster_id is not distinct from r.booster_id and o.booster_id is distinct from o.user_id;
revoke all on cv_access.verified_reviews from public,anon,authenticated;

create function public.my_order_review(_order_id uuid)
returns table(rating int,comment text,state text)
language sql stable security definer set search_path=public,pg_temp as $$
  select r.rating,r.comment,case when r.comment is null then 'stars' else r.comment_state end
  from public.reviews r join public.orders o on o.id=r.order_id
  where r.order_id=_order_id and r.user_id=auth.uid() and o.user_id=auth.uid()
$$;

create function public.submit_order_review(_order_id uuid,_rating int,_comment text default null)
returns table(rating int,comment text,state text)
language plpgsql security definer set search_path=public,pg_temp as $$
declare
  actor uuid:=auth.uid();
  o public.orders;
  body text:=nullif(regexp_replace(_comment,'^[[:space:]]+|[[:space:]]+$','','g'),'');
begin
  select * into o from public.orders where id=_order_id and user_id=actor for update;
  if not found or actor is null or o.status<>'completed' or o.paid_at is null or o.booster_id=actor then
    raise exception 'Completed customer order required' using errcode='42501';
  end if;
  if _rating is null or _rating not between 1 and 5 or length(body)>1000 then
    raise exception 'Invalid review' using errcode='22023';
  end if;
  insert into public.reviews(order_id,user_id,booster_id,rating,comment)
    values(o.id,actor,o.booster_id,_rating,body)
    on conflict (order_id) do nothing;
  -- A double tap or a lost response returns the original review unchanged.
  return query select * from public.my_order_review(o.id);
end $$;

create function public.admin_order_reviews(_state text,_offset integer default 0)
returns table(id uuid,order_id uuid,order_number text,booster_name text,rating int,comment text,
  created_at timestamptz,state text,moderated_at timestamptz)
language plpgsql stable security definer set search_path=public,pg_temp as $$
begin
  if auth.uid() is null or not public.has_role(auth.uid(),'admin') then
    raise exception 'Forbidden' using errcode='42501';
  end if;
  return query
    select r.id,r.order_id,o.order_number::text,b.display_name::text,r.rating,r.comment,
      r.created_at,r.comment_state,r.moderated_at
    from public.reviews r join public.orders o on o.id=r.order_id
    left join public.booster_profiles b on b.user_id=r.booster_id
    where r.comment is not null and r.comment_state=_state
    order by r.created_at desc,r.id limit 21 offset greatest(0,_offset);
end $$;

create function public.moderate_order_review(_review uuid,_expected text,_decision text)
returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if auth.uid() is null or not public.has_role(auth.uid(),'admin') then
    raise exception 'Forbidden' using errcode='42501';
  end if;
  if _decision is null or _decision not in ('published','hidden') or _decision=_expected then return false; end if;
  update public.reviews set comment_state=_decision,moderated_by=auth.uid(),moderated_at=now()
    where id=_review and comment is not null and comment_state=_expected;
  return found;
end $$;

create or replace function public.published_order_reviews(_game text default null,_service text default null)
returns table(id uuid,rating integer,comment text,display_name text,created_at timestamptz,game text,service text)
language sql stable security definer set search_path=public,pg_temp as $$
  select r.id,r.rating,r.comment,null::text,r.created_at,r.game,r.service
  from cv_access.verified_reviews r
  where (_game is null or r.game=_game) and (_service is null or r.service=_service)
  order by r.created_at desc,r.id limit 100
$$;

create function public.published_booster_reviews(_profile uuid)
returns table(id uuid,rating integer,comment text,created_at timestamptz)
language sql stable security definer set search_path=public,pg_temp as $$
  select r.id,r.rating,r.comment,r.created_at
  from cv_access.verified_reviews r join public.booster_profiles b on b.user_id=r.booster_id
  where b.id=_profile and public.active_booster(b.user_id)
  order by r.created_at desc,r.id limit 20
$$;

create or replace function public.booster_public_summary(_profile uuid)
returns table(completed bigint,rating numeric,review_count bigint)
language sql stable security definer set search_path=public,pg_temp as $$
  select (select count(*) from public.orders o where o.booster_id=b.user_id and o.status='completed'),
    avg(r.rating),count(r.id)
  from public.booster_profiles b left join cv_access.verified_reviews r on r.booster_id=b.user_id
  where b.id=_profile and public.active_booster(b.user_id) group by b.user_id
$$;

create function public.public_team_cards(_profile uuid default null)
returns table(profile_id uuid,regions public.order_region[],completed bigint,rating numeric,review_count bigint)
language sql stable security definer set search_path=public,pg_temp as $$
  select s.profile_id,s.regions,s.completed,avg(r.rating),count(r.id)
  from public.public_team_stats(_profile) s join public.booster_profiles b on b.id=s.profile_id
  left join cv_access.verified_reviews r on r.booster_id=b.user_id
  group by s.profile_id,s.regions,s.completed
$$;

-- Preserve the invoker permissions of the existing counters after raw reviews are private.
create function cv_access.review_totals() returns table(average numeric,total bigint)
language sql stable security definer set search_path=public,pg_temp as $$
  select round(avg(r.rating),2),count(*) from cv_access.verified_reviews r
$$;
revoke all on function cv_access.review_totals() from public;
grant execute on function cv_access.review_totals() to anon,authenticated;
create or replace view public.public_stats with (security_invoker=true) as
select (select count(*) from public.orders where status in ('completed','in_progress','paid')) as orders_total,
  (select count(*) from public.orders where status='completed') as orders_completed,
  (select count(*) from public.booster_profiles where is_active=true) as active_boosters,
  t.average as avg_rating,t.total as reviews_count from cv_access.review_totals() t;

revoke all on function public.my_order_review(uuid), public.submit_order_review(uuid,int,text),
  public.admin_order_reviews(text,integer),public.moderate_order_review(uuid,text,text) from public,anon,authenticated;
grant execute on function public.my_order_review(uuid), public.submit_order_review(uuid,int,text),
  public.admin_order_reviews(text,integer),public.moderate_order_review(uuid,text,text) to authenticated;
revoke all on function public.published_booster_reviews(uuid),public.public_team_cards(uuid) from public;
grant execute on function public.published_booster_reviews(uuid),public.public_team_cards(uuid) to anon,authenticated;
commit;
