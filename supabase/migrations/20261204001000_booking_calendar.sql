-- Published availability contains no customer details. Booking is transactional.
alter table public.coaching_sessions drop constraint coaching_sessions_status_check;
alter table public.coaching_sessions add constraint coaching_sessions_status_check check(status in ('requested','confirmed','declined','cancelled'));
alter table public.coaching_sessions drop constraint coaching_sessions_user_id_requested_at_key;
create unique index customer_active_session on public.coaching_sessions(user_id,requested_at) where status in ('requested','confirmed');

create table public.coaching_slots (
 id uuid primary key default gen_random_uuid(),
 coach_id uuid not null references auth.users(id),
 starts_at timestamptz not null,
 game text not null check(game in ('valorant','cs2')),
 created_at timestamptz not null default now(),
 unique(coach_id,starts_at)
);
alter table public.coaching_slots enable row level security;
revoke all on public.coaching_slots from anon,authenticated;
grant select,insert,delete on public.coaching_slots to authenticated;
create policy "Staff manage own availability" on public.coaching_slots for all to authenticated
 using(coach_id=auth.uid() and (has_role(auth.uid(),'admin') or has_role(auth.uid(),'support')))
 with check(coach_id=auth.uid() and (has_role(auth.uid(),'admin') or has_role(auth.uid(),'support')));

create function public.check_coaching_slot() returns trigger language plpgsql security definer set search_path=public as $$
begin
 perform pg_advisory_xact_lock(840412);
 if new.starts_at<now()+interval '30 minutes' or new.starts_at>now()+interval '90 days' then raise exception 'Choose a time 30 minutes to 90 days ahead'; end if;
 if exists(select from coaching_slots s where s.coach_id=new.coach_id and s.starts_at<new.starts_at+interval '30 minutes' and s.starts_at+interval '30 minutes'>new.starts_at) then raise exception 'Availability overlaps another slot'; end if;
 if exists(select from coaching_sessions s where s.coach_id=new.coach_id and s.status='confirmed' and s.requested_at<new.starts_at+interval '30 minutes' and s.requested_at+interval '30 minutes'>new.starts_at) then raise exception 'Availability overlaps a confirmed session'; end if;
 return new;
end $$;
create trigger validate_coaching_slot before insert on public.coaching_slots for each row execute function public.check_coaching_slot();
revoke all on function public.check_coaching_slot() from public;

create or replace function public.check_coaching_session_overlap() returns trigger
language plpgsql security definer set search_path=public as $$
begin
 if new.status='confirmed' then
  perform pg_advisory_xact_lock(840412);
  if new.requested_at<=now() then raise exception 'Choose a future session'; end if;
  if exists(select from coaching_sessions s where s.id<>new.id and s.coach_id=new.coach_id and s.status='confirmed' and s.requested_at<new.requested_at+interval '30 minutes' and s.requested_at+interval '30 minutes'>new.requested_at) then raise exception 'This coach already has a session at that time'; end if;
  if exists(select from coaching_sessions s where s.id<>new.id and s.user_id=new.user_id and s.status='confirmed' and s.requested_at<new.requested_at+interval '30 minutes' and s.requested_at+interval '30 minutes'>new.requested_at) then raise exception 'You already have a session at that time'; end if;
 end if;
 return new;
end $$;
drop trigger coaching_session_overlap on public.coaching_sessions;
create trigger coaching_session_overlap before insert or update on public.coaching_sessions for each row execute function public.check_coaching_session_overlap();

create function public.available_coaching_slots(_game text,_from timestamptz,_until timestamptz)
returns table(id uuid,starts_at timestamptz,game text,coach_name text)
language sql stable security definer set search_path=public as $$
 select s.id,s.starts_at,s.game,coalesce(b.display_name,'ClutchVela coach') from coaching_slots s
 left join booster_profiles b on b.user_id=s.coach_id
 where auth.uid() is not null and s.game=_game and s.starts_at>=greatest(_from,now()+interval '30 minutes')
 and s.starts_at<least(_until,now()+interval '90 days')
 and not exists(select from coaching_sessions c where c.coach_id=s.coach_id and c.status='confirmed' and c.requested_at<s.starts_at+interval '30 minutes' and c.requested_at+interval '30 minutes'>s.starts_at)
 order by s.starts_at limit 200;
$$;
create function public.book_coaching_slot(_slot uuid,_timezone text,_replace uuid default null)
returns public.coaching_sessions language plpgsql security definer set search_path=public as $$
declare slot coaching_slots; previous coaching_sessions; booked coaching_sessions;
begin
 if auth.uid() is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'Registered account required'; end if;
 if not exists(select from pg_timezone_names where name=_timezone) then raise exception 'Invalid timezone'; end if;
 perform pg_advisory_xact_lock(840412);
 if _replace is not null then
  select * into previous from coaching_sessions where id=_replace for update;
  if not found or previous.user_id<>auth.uid() or previous.status not in ('requested','confirmed') or previous.requested_at<=now() then raise exception 'Session cannot be rescheduled'; end if;
 end if;
 select * into slot from coaching_slots where id=_slot for update;
 if not found or slot.starts_at<now()+interval '30 minutes' then raise exception 'Slot no longer available'; end if;
 if _replace is null then
  insert into coaching_sessions(user_id,requested_at,timezone,game,status,coach_id) values(auth.uid(),slot.starts_at,_timezone,slot.game,'confirmed',slot.coach_id) returning * into booked;
 else
  update coaching_sessions set requested_at=slot.starts_at,timezone=_timezone,game=slot.game,status='confirmed',coach_id=slot.coach_id where id=_replace returning * into booked;
 end if;
 return booked;
end $$;
create function public.cancel_coaching_session(_session uuid) returns void language plpgsql security definer set search_path=public as $$
declare s coaching_sessions;
begin
 perform pg_advisory_xact_lock(840412);
 select * into s from coaching_sessions where id=_session for update;
 if not found or auth.uid() is null or (s.user_id<>auth.uid() and not has_role(auth.uid(),'admin') and not has_role(auth.uid(),'support')) then raise exception 'Session unavailable'; end if;
 if s.status='cancelled' then return; end if;
 if s.status not in ('requested','confirmed') or s.requested_at<=now() then raise exception 'Session cannot be cancelled'; end if;
 update coaching_sessions set status='cancelled' where id=s.id;
end $$;
revoke all on function public.available_coaching_slots(text,timestamptz,timestamptz),public.book_coaching_slot(uuid,text,uuid),public.cancel_coaching_session(uuid) from public;
grant execute on function public.available_coaching_slots(text,timestamptz,timestamptz),public.book_coaching_slot(uuid,text,uuid),public.cancel_coaching_session(uuid) to authenticated;
