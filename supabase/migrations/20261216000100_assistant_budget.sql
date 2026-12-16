-- Shared limits are database-backed, so concurrent Edge isolates share one budget.
create table public.assistant_actor_usage (
 day date not null, actor text not null, requests integer not null check(requests>=0),
 primary key(day,actor)
);
create table public.assistant_burst_usage (
 minute timestamptz primary key, requests integer not null check(requests>=0)
);
alter table public.assistant_actor_usage enable row level security;
alter table public.assistant_burst_usage enable row level security;
revoke all on public.assistant_actor_usage,public.assistant_burst_usage from public,anon,authenticated;

create function public.take_assistant_budget(_actor uuid default null) returns boolean
language plpgsql security definer set search_path=public as $$
declare
 actor_key text := coalesce(_actor::text,'public');
 actor_limit integer := case when _actor is null then 60 else 20 end;
 current_minute timestamptz := date_trunc('minute',now());
begin
 -- Serialize budget decisions; rejected calls never consume a different budget.
 perform pg_advisory_xact_lock(684390173);
 if coalesce((select requests from assistant_usage where day=current_date),0)>=300
 or coalesce((select requests from assistant_burst_usage where minute=current_minute),0)>=6
 or coalesce((select requests from assistant_actor_usage where day=current_date and actor=actor_key),0)>=actor_limit
 then return false; end if;
 insert into assistant_usage values(current_date,1)
 on conflict(day) do update set requests=assistant_usage.requests+1;
 insert into assistant_burst_usage values(current_minute,1)
 on conflict(minute) do update set requests=assistant_burst_usage.requests+1;
 insert into assistant_actor_usage values(current_date,actor_key,1)
 on conflict(day,actor) do update set requests=assistant_actor_usage.requests+1;
 delete from assistant_burst_usage where minute<current_minute-interval '2 days';
 delete from assistant_actor_usage where day<current_date-7;
 return true;
end $$;
revoke all on function public.take_assistant_budget(uuid) from public,anon,authenticated;
grant execute on function public.take_assistant_budget(uuid) to service_role;
