create table public.coaching_sessions(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id),
 requested_at timestamptz not null,
 timezone text not null check(length(timezone) between 1 and 100),
 game text not null check(game in ('valorant','cs2')),
 status text not null default 'requested' check(status in ('requested','confirmed','declined')),
 coach_id uuid references auth.users(id),
 created_at timestamptz not null default now(),
 check(status<>'confirmed' or coach_id is not null),
 unique(user_id,requested_at)
);
create unique index coach_confirmed_slot on public.coaching_sessions(coach_id,requested_at) where status='confirmed';
alter table public.coaching_sessions enable row level security;
create policy "Session participants read" on public.coaching_sessions for select to authenticated using(user_id=auth.uid() or public.has_role(auth.uid(),'admin') or public.has_role(auth.uid(),'support'));
create policy "Customers request future sessions" on public.coaching_sessions for insert to authenticated with check(user_id=auth.uid() and status='requested' and coach_id is null and requested_at>now() and requested_at<now()+interval '90 days');
create policy "Staff confirm sessions" on public.coaching_sessions for update to authenticated using(public.has_role(auth.uid(),'admin') or public.has_role(auth.uid(),'support')) with check(public.has_role(auth.uid(),'admin') or public.has_role(auth.uid(),'support'));
grant select,insert on public.coaching_sessions to authenticated;
grant update(status,coach_id) on public.coaching_sessions to authenticated;
alter table public.coaching_clips add column publication_consent boolean not null default false;
create policy "Owners update clip consent" on public.coaching_clips for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
grant update(publication_consent) on public.coaching_clips to authenticated;
create function public.check_coaching_session_overlap() returns trigger
language plpgsql security definer set search_path=public as $$
begin
 if new.status='confirmed' then
  if new.requested_at<=now() then raise exception 'Choose a future session'; end if;
  perform pg_advisory_xact_lock(hashtext(new.coach_id::text));
  if exists(select 1 from coaching_sessions s where s.id<>new.id and s.coach_id=new.coach_id and s.status='confirmed'
    and s.requested_at<new.requested_at+interval '30 minutes' and s.requested_at+interval '30 minutes'>new.requested_at) then raise exception 'This coach already has a session at that time'; end if;
 end if;
 return new;
end $$;
create trigger coaching_session_overlap before update on public.coaching_sessions
for each row execute function public.check_coaching_session_overlap();
