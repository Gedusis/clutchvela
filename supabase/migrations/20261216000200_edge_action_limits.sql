create table public.edge_action_usage (
 action text not null, actor text not null, window_start timestamptz not null,
 requests integer not null check(requests>0), primary key(action,actor,window_start)
);
alter table public.edge_action_usage enable row level security;
revoke all on public.edge_action_usage from public,anon,authenticated;
create function public.take_edge_action_slot(_actor uuid,_action text) returns boolean
language plpgsql security definer set search_path=public as $$
declare
 actor_limit integer; shared_limit integer; seconds integer;
 slot timestamptz; actor_key text := _actor::text;
begin
 if _actor is null then return false; end if;
 case _action
 when 'checkout' then actor_limit:=8;shared_limit:=60;seconds:=60;
 when 'membership-checkout' then actor_limit:=4;shared_limit:=20;seconds:=60;
 when 'membership-cancel' then actor_limit:=3;shared_limit:=20;seconds:=60;
 when 'owner-recover' then actor_limit:=3;shared_limit:=10;seconds:=900;
 else return false;
 end case;
 slot:=to_timestamp(floor(extract(epoch from now())/seconds)*seconds);
 perform pg_advisory_xact_lock(684390174);
 if coalesce((select requests from edge_action_usage where action=_action and actor=actor_key and window_start=slot),0)>=actor_limit
 or coalesce((select requests from edge_action_usage where action=_action and actor='shared' and window_start=slot),0)>=shared_limit
 then return false;end if;
 insert into edge_action_usage values(_action,actor_key,slot,1)
 on conflict(action,actor,window_start) do update set requests=edge_action_usage.requests+1;
 insert into edge_action_usage values(_action,'shared',slot,1)
 on conflict(action,actor,window_start) do update set requests=edge_action_usage.requests+1;
 delete from edge_action_usage where window_start<now()-interval '2 days';
 return true;
end $$;
revoke all on function public.take_edge_action_slot(uuid,text) from public,anon,authenticated;
grant execute on function public.take_edge_action_slot(uuid,text) to service_role;
