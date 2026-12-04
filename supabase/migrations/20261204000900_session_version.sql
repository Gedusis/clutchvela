alter table public.coaching_sessions add column updated_at timestamptz not null default now();
create function public.stamp_coaching_session() returns trigger language plpgsql set search_path=public as $$
begin new.updated_at=clock_timestamp(); return new; end $$;
revoke all on function public.stamp_coaching_session() from public;
create trigger stamp_coaching_session before update on public.coaching_sessions for each row execute function public.stamp_coaching_session();
