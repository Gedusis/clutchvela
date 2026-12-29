begin;

alter table public.user_notifications drop constraint user_notifications_kind_check,
 add constraint user_notifications_kind_check check (kind in (
  'orderStatus','orderProgress','sessionUpdate','supportReply','refundAlert','disputeAlert',
  'lossAlert','unmatchedAlert','buyerPaused','boosterPaused','chatAlert','adminSupport','adminContact','adminOrder',
  'siteDown','siteUp','backendDown','backendUp','deliveryDown','deliveryUp','checkoutDown','checkoutUp',
  'webhookDown','webhookUp','paymentFailed','boosterApplied','orderOverdue','orderPaid','orderClaimed',
  'orderFinished','tipPaid','reviewPosted','noticeTest','emailTest',
  'boostAvailable','boostTaken','boostUnavailable','boostMessage','boostDeadline'));
create index open_boost_notices on public.user_notifications(path) where kind='boostAvailable';

create table public.booster_alert_preferences (
 user_id uuid primary key references public.booster_profiles(user_id) on delete cascade,
 web boolean not null default true, offers boolean not null default true,
 messages boolean not null default true, deadlines boolean not null default true,
 quiet boolean not null default false,
 discord_id text unique check (discord_id ~ '^[0-9]{17,20}$'),
 discord boolean not null default false check (not discord or discord_id is not null),
 last_test timestamptz
);
create table public.booster_push_devices (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.booster_profiles(user_id) on delete cascade,
 endpoint text unique not null, p256dh text not null, auth_key text not null,
 check (length(endpoint)<=2048 and endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/[A-Za-z0-9_:%?=&./+-]+$'),
 check (p256dh ~ '^[A-Za-z0-9_-]{87}$' and auth_key ~ '^[A-Za-z0-9_-]{22}$')
);
create table public.booster_alert_jobs (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.booster_profiles(user_id) on delete cascade,
 order_id uuid references public.orders on delete cascade,
 kind text not null check (kind in ('boostMessage','boostAvailable','boostDeadline','boostTest')),
 device_id uuid references public.booster_push_devices on delete cascade, -- null for Discord
 eta timestamptz, created_at timestamptz not null default now(), ready_at timestamptz not null default now(),
 attempts int not null default 0, lease uuid unique
);
create index booster_jobs_ready on public.booster_alert_jobs(ready_at);
create table public.booster_reminders (
 order_id uuid primary key references public.orders on delete cascade, user_id uuid not null, eta timestamptz not null
);
alter table public.booster_alert_preferences enable row level security;
alter table public.booster_push_devices enable row level security;
alter table public.booster_alert_jobs enable row level security;
alter table public.booster_reminders enable row level security;
revoke all on public.booster_alert_preferences,public.booster_push_devices,public.booster_alert_jobs,public.booster_reminders from public,anon,authenticated;

create function public.active_booster(uid uuid) returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select has_role(uid,'booster') and exists(select from booster_profiles where user_id=uid and is_active and is_verified)
$$;
create function public.booster_alert_settings() returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare uid uuid:=auth.uid(); p booster_alert_preferences;
begin
 if not active_booster(uid) then raise exception 'Forbidden'; end if;
 select * into p from booster_alert_preferences where user_id=uid;
 return jsonb_build_object('web',coalesce(p.web,true),'offers',coalesce(p.offers,true),'messages',coalesce(p.messages,true),
  'deadlines',coalesce(p.deadlines,true),'quiet',coalesce(p.quiet,false),'linked',p.discord_id is not null,'discord',coalesce(p.discord,false));
end $$;
create function public.set_booster_alert(_key text,_enabled boolean) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare uid uuid:=auth.uid();
begin
 if not active_booster(uid) then raise exception 'Forbidden'; end if;
 if _key is null or _enabled is null or _key not in ('web','offers','messages','deadlines','quiet','discord','unlink') then raise exception 'Invalid preference'; end if;
 insert into booster_alert_preferences(user_id) values(uid) on conflict do nothing;
 update booster_alert_preferences set
 web=case when _key='web' then _enabled else web end,
 offers=case when _key='offers' then _enabled else offers end,
 messages=case when _key='messages' then _enabled else messages end,
 deadlines=case when _key='deadlines' then _enabled else deadlines end,
 quiet=case when _key='quiet' then _enabled else quiet end,
 discord=case when _key='unlink' then false when _key='discord' then _enabled else discord end,
 discord_id=case when _key='unlink' then null else discord_id end where user_id=uid;
 delete from booster_alert_jobs where user_id=uid and kind<>'boostTest' and (
   (_key='quiet' and _enabled) or (_key='unlink' and device_id is null) or
   (not _enabled and ((_key='discord' and device_id is null) or (_key='offers' and kind='boostAvailable')
    or (_key='messages' and kind='boostMessage') or (_key='deadlines' and kind='boostDeadline'))));
 return booster_alert_settings();
end $$;
-- Only the OAuth exchange worker can supply a verified Discord ID.
create function public.link_booster_discord(_uid uuid,_discord_id text) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if not active_booster(_uid) or _discord_id is null then raise exception 'Forbidden'; end if;
 insert into booster_alert_preferences(user_id,discord_id,discord) values(_uid,_discord_id,true)
 on conflict (user_id) do update set discord_id=_discord_id,discord=true
 where booster_alert_preferences.discord_id is null or booster_alert_preferences.discord_id=_discord_id;
 if not found then raise exception 'Disconnect first'; end if;
end $$;

create function public.register_booster_push(_endpoint text,_p256dh text,_auth text) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if not active_booster(auth.uid()) or exists(select from admin_push_devices where endpoint=_endpoint and admin_id<>auth.uid()) then raise exception 'Forbidden'; end if;
 insert into booster_push_devices(user_id,endpoint,p256dh,auth_key) values(auth.uid(),_endpoint,_p256dh,_auth)
 on conflict(endpoint) do update set p256dh=_p256dh,auth_key=_auth where booster_push_devices.user_id=auth.uid();
 if not found then raise exception 'Device in use'; end if;
end $$;
create function public.booster_push_enabled(_endpoint text) returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select exists(select from booster_push_devices where user_id=auth.uid() and endpoint=_endpoint)
$$;
create function public.remove_booster_push(_endpoint text) returns void language sql security definer set search_path=public,pg_temp as $$
 delete from booster_push_devices where user_id=auth.uid() and endpoint=_endpoint
$$;
create function public.test_booster_alert(_endpoint text) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare uid uuid:=auth.uid(); device uuid;
begin
 if not active_booster(uid) then raise exception 'Forbidden'; end if;
 select id into device from booster_push_devices where user_id=uid and endpoint=_endpoint;
 if device is null then raise exception 'Destination unavailable'; end if;
 insert into booster_alert_preferences(user_id,last_test) values(uid,now())
 on conflict(user_id) do update set last_test=now() where booster_alert_preferences.last_test is null or booster_alert_preferences.last_test<now()-interval '1 minute';
 if not found then raise exception 'Rate limited'; end if;
 insert into booster_alert_jobs(user_id,kind,device_id) values(uid,'boostTest',device);
end $$;

-- Use the approved profile's games and region grants. An empty or unrecognized game list gets no offers.
create function public.booster_offer_matches(uid uuid,o public.orders) returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select active_booster(uid) and o.user_id is distinct from uid and o.status='paid' and o.booster_id is null and o.closed_at is null
 and not exists(select from order_holds h where h.order_id=o.id and h.released_at is null)
 and exists(select from booster_regions r join booster_profiles b on b.user_id=r.user_id
   cross join lateral unnest(b.main_games) g
   where r.user_id=uid and r.region=o.region and
   regexp_replace(lower(g),'[^a-z0-9]','','g')=any(case o.game when 'valorant' then array['valorant','valo','val']
     when 'cs2' then array['cs2','counterstrike2','counterstrike'] else array[]::text[] end))
$$;

create function public.emit_booster_alert(uid uuid,o public.orders,event text) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare p booster_alert_preferences; target text;
begin
 if not active_booster(uid) then return; end if;
 select * into p from booster_alert_preferences where user_id=uid;
 if p.quiet or (event='boostAvailable' and not p.offers) or (event='boostMessage' and not p.messages)
   or (event='boostDeadline' and not p.deadlines) then return; end if;
 target:=case event when 'boostAvailable' then '/boosters#offer-'||o.id when 'boostMessage' then '/orders/'||o.id||'#order-chat' else '/orders/'||o.id end;
 if coalesce(p.web,true) then
   insert into user_notifications(user_id,kind,details,path) values(uid,event,
     jsonb_build_object('number',o.order_number,'game',case o.game when 'cs2' then 'CS2' else 'Valorant' end,'region',o.region),target);
 end if;
 insert into booster_alert_jobs(user_id,order_id,kind,device_id,eta)
 select uid,o.id,event,id,o.eta_at from booster_push_devices where user_id=uid;
 if p.discord then
   insert into booster_alert_jobs(user_id,order_id,kind,eta) values(uid,o.id,event,o.eta_at);
 end if;
end $$;

create function public.refresh_booster_offer(oid uuid) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare o orders; uid uuid;
begin
 select * into o from orders where id=oid;
 update user_notifications set kind=case when o.booster_id is not null then 'boostTaken' else 'boostUnavailable' end,
   read_at=coalesce(read_at,now()),path='/boosters#queue-title'
   where path='/boosters#offer-'||oid and kind='boostAvailable';
 delete from booster_alert_jobs where order_id=oid and kind='boostAvailable';
 if o.status='paid' and o.booster_id is null and o.closed_at is null then
   for uid in select r.user_id from booster_regions r where r.region=o.region and booster_offer_matches(r.user_id,o) loop
     perform emit_booster_alert(uid,o,'boostAvailable');
   end loop;
 end if;
end $$;
create function public.booster_order_event() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare o orders;
begin
 if tg_table_name='order_messages' then
   select * into o from orders where id=new.order_id;
   if new.sender_role='customer' and new.sender_id=o.user_id and o.booster_id is not null and o.booster_id<>new.sender_id
    and o.closed_at is null and o.status in ('paid','in_progress') and not exists(select from order_holds where order_id=o.id and released_at is null)
    then perform emit_booster_alert(o.booster_id,o,'boostMessage'); end if;
 elsif tg_table_name='order_holds' then
   perform refresh_booster_offer(new.order_id);
 elsif (new.status='paid' and new.booster_id is null) or (tg_op='UPDATE' and old.status='paid' and old.booster_id is null) then
   if tg_op='INSERT' or (old.status,old.booster_id,old.region,old.game,old.closed_at)
      is distinct from (new.status,new.booster_id,new.region,new.game,new.closed_at) then
     perform refresh_booster_offer(new.id);
   end if;
 end if;
 return null;
exception when others then
 -- Alerts must never roll back a payment, chat message or claim.
 raise warning 'Booster alert enqueue failed (%)',sqlstate; return null;
end $$;
create trigger booster_offer after insert or update of status,booster_id,closed_at,game,region on public.orders
 for each row execute function public.booster_order_event();
create trigger booster_hold after insert or update of released_at on public.order_holds for each row execute function public.booster_order_event();
create trigger booster_message after insert on public.order_messages for each row execute function public.booster_order_event();

-- Invalidate existing web offers promptly when a booster loses access.
create function public.revoke_booster_alerts() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare uid uuid:=old.user_id;
begin
 if tg_table_name='user_roles' then
   if old.role<>'booster' then return null; end if;
 end if;
 update user_notifications n set kind='boostUnavailable',read_at=coalesce(n.read_at,now()),path='/boosters#queue-title'
 where n.user_id=uid and n.kind='boostAvailable' and not exists(
   select from orders o where '/boosters#offer-'||o.id=n.path and booster_offer_matches(uid,o));
 if not active_booster(uid) then
   delete from booster_alert_jobs where user_id=uid;
   delete from booster_push_devices where user_id=uid;
   update booster_alert_preferences set discord=false,discord_id=null where user_id=uid;
 end if;
 return null;
end $$;
revoke all on function public.revoke_booster_alerts() from public,anon,authenticated;
create trigger region_alert_access after delete on public.booster_regions for each row execute function public.revoke_booster_alerts();
create trigger role_alert_access after delete on public.user_roles for each row execute function public.revoke_booster_alerts();
create trigger profile_alert_access after update of is_active,is_verified,main_games or delete on public.booster_profiles
 for each row execute function public.revoke_booster_alerts();

-- The existing private notification dispatcher calls this once a minute.
create function public.claim_booster_alerts(_phone boolean,_discord boolean)
returns table(job uuid,token uuid,kind text,endpoint text,p256dh text,auth_key text,discord_id text,order_id uuid,game text,region text)
language plpgsql security definer set search_path=public,pg_temp as $$
declare item orders;
begin
 for item in select o.* from orders o where o.booster_id is not null and o.status in ('paid','in_progress')
   and o.closed_at is null and o.eta_at>now() and o.eta_at<=now()+interval '30 minutes'
   and not exists(select from order_holds h where h.order_id=o.id and h.released_at is null)
   and not exists(select from booster_reminders r where r.order_id=o.id and r.eta=o.eta_at and r.user_id=o.booster_id)
   order by o.eta_at limit 100 for update skip locked loop
   insert into booster_reminders values(item.id,item.booster_id,item.eta_at)
   on conflict on constraint booster_reminders_pkey do update set user_id=excluded.user_id,eta=excluded.eta
    where (booster_reminders.user_id,booster_reminders.eta) is distinct from (excluded.user_id,excluded.eta);
   if found then perform emit_booster_alert(item.booster_id,item,'boostDeadline'); end if;
 end loop;
 delete from booster_alert_jobs j where j.created_at<now()-interval '30 minutes' or j.attempts>=5 or
  not active_booster(j.user_id) or (j.kind<>'boostTest' and not exists(
   select from orders o left join booster_alert_preferences p on p.user_id=j.user_id
   where o.id=j.order_id and o.closed_at is null and not coalesce(p.quiet,false)
   and (j.device_id is not null or p.discord)
   and not exists(select from order_holds h where h.order_id=o.id and h.released_at is null)
   and ((j.kind='boostAvailable' and coalesce(p.offers,true) and booster_offer_matches(j.user_id,o))
    or (o.booster_id=j.user_id and o.status in ('paid','in_progress') and
     ((j.kind='boostMessage' and coalesce(p.messages,true)) or
      (j.kind='boostDeadline' and coalesce(p.deadlines,true) and o.eta_at=j.eta and j.eta>now()))))));
 return query
 with batch as (
   select j.id from booster_alert_jobs j where j.ready_at<=now()
    and case when j.device_id is null then _discord else _phone end
   order by j.created_at limit 20 for update skip locked
 ), claimed as (
   update booster_alert_jobs j set attempts=attempts+1,ready_at=now()+interval '2 minutes',lease=gen_random_uuid()
   from batch where j.id=batch.id returning j.*
 )
 select j.id,j.lease,j.kind,d.endpoint,d.p256dh,d.auth_key,case when j.device_id is null then p.discord_id end,
   j.order_id,o.game::text,o.region::text
 from claimed j left join booster_push_devices d on d.id=j.device_id and d.user_id=j.user_id
 left join booster_alert_preferences p on p.user_id=j.user_id left join orders o on o.id=j.order_id;
end $$;
create function public.finish_booster_alert(_token uuid,_expired boolean) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare j booster_alert_jobs;
begin
 delete from booster_alert_jobs where lease=_token returning * into j;
 if found and _expired then
   if j.device_id is not null then delete from booster_push_devices where id=j.device_id;
   else
     update booster_alert_preferences set discord=false where user_id=j.user_id;
     delete from booster_alert_jobs where user_id=j.user_id and device_id is null;
   end if;
 end if;
end $$;

revoke all on function public.active_booster(uuid),public.booster_offer_matches(uuid,public.orders),
 public.emit_booster_alert(uuid,public.orders,text),public.refresh_booster_offer(uuid),public.booster_order_event(),
 public.link_booster_discord(uuid,text),public.claim_booster_alerts(boolean,boolean),public.finish_booster_alert(uuid,boolean),
 public.booster_alert_settings(),public.set_booster_alert(text,boolean),public.register_booster_push(text,text,text),
 public.remove_booster_push(text),public.booster_push_enabled(text),public.test_booster_alert(text)
 from public,anon,authenticated;
grant execute on function public.link_booster_discord(uuid,text),public.claim_booster_alerts(boolean,boolean),
 public.finish_booster_alert(uuid,boolean),public.active_booster(uuid) to service_role;
grant execute on function public.booster_alert_settings(),public.set_booster_alert(text,boolean),
 public.register_booster_push(text,text,text),public.remove_booster_push(text),public.booster_push_enabled(text),
 public.test_booster_alert(text) to authenticated;
commit;
