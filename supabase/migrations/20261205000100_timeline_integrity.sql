-- Client-provided timeline rows could impersonate staff and bypass state validation.
-- Status history is written by the authorized SECURITY DEFINER order procedures.
begin;
revoke all on public.order_status_events from public, anon, authenticated;
grant select on public.order_status_events to authenticated;
drop policy if exists "Boosters/admins add events" on public.order_status_events;
commit;
