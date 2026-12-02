create table public.assistant_usage(day date primary key,requests integer not null);
alter table public.assistant_usage enable row level security;
revoke all on public.assistant_usage from public,anon,authenticated;
create function public.take_assistant_slot() returns boolean language plpgsql security definer set search_path=public as $$
begin
 insert into assistant_usage values(current_date,1) on conflict(day) do update set requests=assistant_usage.requests+1 where assistant_usage.requests<300;
 return found;
end $$;
revoke all on function public.take_assistant_slot() from public,anon,authenticated;
grant execute on function public.take_assistant_slot() to service_role;
