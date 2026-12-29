begin;

-- Edge-only. The actor comes from getUser(), never from request JSON.
-- Admin Discord identities are proven by a one-time OAuth exchange and not stored.
create function public.discord_test_target(_actor uuid,_action text) returns text
language plpgsql security definer set search_path=public,pg_temp as $$
declare target text;
begin
  if _actor is null then return 'denied'; end if;
  if _action in ('adminConfig','adminTest') and has_role(_actor,'admin') then
    if _action='adminConfig' then return 'admin'; end if;
    target:='admin';
  elsif _action='boosterTest' and active_booster(_actor) then
    select discord_id into target from booster_alert_preferences where user_id=_actor;
    if target is null then return 'unlinked'; end if;
  else
    return 'denied';
  end if;

  perform pg_advisory_xact_lock(hashtext('discord-test'),hashtext(_actor::text));
  if exists(select from edge_action_usage where action='discord-test' and actor=_actor::text
    and window_start>now()-interval '1 minute') then return 'limited'; end if;
  delete from edge_action_usage where action='discord-test' and window_start<=now()-interval '1 minute';
  insert into edge_action_usage(action,actor,window_start,requests) values('discord-test',_actor::text,now(),1);
  return target;
end $$;
revoke all on function public.discord_test_target(uuid,text) from public,anon,authenticated;
grant execute on function public.discord_test_target(uuid,text) to service_role;
commit;
