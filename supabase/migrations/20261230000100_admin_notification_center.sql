begin;

-- Keep the existing inbox. Only outbound admin delivery is configurable.
alter table public.user_notifications drop constraint user_notifications_kind_check,
 add constraint user_notifications_kind_check check (kind in (
  'orderStatus','orderProgress','sessionUpdate','supportReply','refundAlert','disputeAlert',
  'lossAlert','unmatchedAlert','buyerPaused','boosterPaused','chatAlert','adminSupport','adminContact','adminOrder',
  'siteDown','siteUp','backendDown','backendUp','deliveryDown','deliveryUp','checkoutDown','checkoutUp',
  'webhookDown','webhookUp','paymentFailed','boosterApplied','orderOverdue','orderPaid','orderClaimed',
  'orderFinished','tipPaid','reviewPosted','noticeTest','emailTest'));

create table public.alert_topics (
 topic text primary key, kinds text[] not null, enabled boolean not null
);
insert into public.alert_topics values
 ('site',array['siteDown','siteUp'],true),
 ('backend',array['backendDown','backendUp'],true),
 ('delivery',array['deliveryDown','deliveryUp'],true),
 ('checkout',array['checkoutDown','checkoutUp'],true),
 ('webhook',array['webhookDown','webhookUp'],true),
 ('failed',array['paymentFailed'],true),
 ('payments',array['refundAlert','disputeAlert','lossAlert','unmatchedAlert'],true),
 ('support',array['adminSupport'],true),
 ('contact',array['adminContact'],true),
 ('request',array['adminOrder'],true),
 ('moderation',array['chatAlert'],true),
 ('applications',array['boosterApplied'],true),
 ('overdue',array['orderOverdue'],true),
 ('paid',array['orderPaid'],false),
 ('claimed',array['orderClaimed'],false),
 ('completed',array['orderFinished'],false),
 ('tips',array['tipPaid'],false),
 ('reviews',array['reviewPosted'],false);

create table public.admin_alert_preferences (
 admin_id uuid references auth.users on delete cascade,
 topic text references public.alert_topics on delete cascade,
 phone boolean not null, email boolean not null, primary key(admin_id,topic)
);
create table public.alert_incidents (
 service text primary key check (service in ('site','backend','delivery','checkout','webhook')),
 failures integer not null default 0, opened_at timestamptz, checked_at timestamptz not null default now()
);
create table public.alert_event_keys (
 event_key text primary key, created_at timestamptz not null default now()
);
alter table public.alert_topics enable row level security;
alter table public.admin_alert_preferences enable row level security;
alter table public.alert_incidents enable row level security;
alter table public.alert_event_keys enable row level security;
revoke all on public.alert_topics, public.admin_alert_preferences, public.alert_incidents, public.alert_event_keys
 from public,anon,authenticated;

create function public.admin_alert_settings() returns jsonb language plpgsql stable security definer
set search_path=public,pg_temp as $$
declare uid uuid:=auth.uid();
begin
 if uid is null or not has_role(uid,'admin') then raise exception 'Forbidden' using errcode='42501'; end if;
 return jsonb_build_object(
   'topics',(select jsonb_object_agg(t.topic,jsonb_build_object('phone',coalesce(p.phone,t.enabled),'email',coalesce(p.email,t.enabled)))
      from alert_topics t left join admin_alert_preferences p on p.topic=t.topic and p.admin_id=uid),
   'emailReady',exists(select 1 from auth.users where id=uid and email is not null and email_confirmed_at is not null and not coalesce(is_anonymous,false)),
   'devices',(select count(*) from admin_push_devices where admin_id=uid),
   'checks',coalesce((select jsonb_object_agg(service,jsonb_build_object('checked',checked_at,'since',opened_at,'failures',failures)) from alert_incidents),'{}'::jsonb));
end $$;

create function public.set_admin_alert(_topic text,_channel text,_enabled boolean) returns void language plpgsql security definer
set search_path=public,pg_temp as $$
declare uid uuid:=auth.uid(); item alert_topics%rowtype;
begin
 if uid is null or not has_role(uid,'admin') then raise exception 'Forbidden' using errcode='42501'; end if;
 select * into item from alert_topics where topic=_topic;
 if not found or _enabled is null or _channel is null or _channel not in ('phone','email') then raise exception 'Invalid preference'; end if;
 insert into admin_alert_preferences(admin_id,topic,phone,email)
 values(uid,_topic,case when _channel='phone' then _enabled else item.enabled end,case when _channel='email' then _enabled else item.enabled end)
 on conflict (admin_id,topic) do update set
   phone=case when _channel='phone' then _enabled else admin_alert_preferences.phone end,
   email=case when _channel='email' then _enabled else admin_alert_preferences.email end;
 if not _enabled and _channel='phone' then
   delete from admin_push_jobs j using user_notifications n where j.notice_id=n.id and n.user_id=uid and n.kind=any(item.kinds);
 elsif not _enabled then
   update notification_email_queue q set state='skipped' from user_notifications n
    where q.notification_id=n.id and n.user_id=uid and n.kind=any(item.kinds) and q.state='pending';
 end if;
end $$;

-- Admin events never fall through to the unconditional customer email trigger.
drop trigger queue_transactional_email on public.user_notifications;
drop trigger push_admin_notice on public.user_notifications;
create trigger queue_transactional_email after insert on public.user_notifications for each row
 when (new.kind in ('orderStatus','orderProgress','sessionUpdate','supportReply','buyerPaused','boosterPaused'))
 execute function public.queue_notification_email();

create function public.route_admin_alert() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare send_phone boolean; send_email boolean;
begin
 if not has_role(new.user_id,'admin') then return null; end if;
 select coalesce(p.phone,t.enabled),coalesce(p.email,t.enabled) into send_phone,send_email
  from alert_topics t left join admin_alert_preferences p on p.admin_id=new.user_id and p.topic=t.topic
  where new.kind=any(t.kinds);
 if send_phone then
   insert into admin_push_jobs(device_id,notice_id) select id,new.id from admin_push_devices where admin_id=new.user_id;
 end if;
 if send_email then
   insert into notification_email_queue(notification_id,recipient)
    select new.id,email from auth.users where id=new.user_id and email_confirmed_at is not null and email is not null and not coalesce(is_anonymous,false);
 end if;
 return null;
end $$;
create trigger push_admin_notice after insert on public.user_notifications for each row
 when (new.kind not in ('orderStatus','orderProgress','sessionUpdate','supportReply','buyerPaused','boosterPaused','noticeTest','emailTest'))
 execute function public.route_admin_alert();

create or replace function public.disable_admin_delivery() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if old.role='admin' and not has_role(old.user_id,'admin') then
   update notification_email_queue q set state='skipped' from user_notifications n
    where n.id=q.notification_id and n.user_id=old.user_id and q.state in ('pending','sending')
      and (n.kind='emailTest' or exists(select from alert_topics t where n.kind=any(t.kinds)));
   delete from admin_push_devices where admin_id=old.user_id;
   delete from admin_alert_preferences where admin_id=old.user_id;
 end if;
 return null;
end $$;

-- No arbitrary recipients, routes, or message bodies. Only test the caller's own device or verified email.
create function public.test_admin_alert(_endpoint text default null) returns void language plpgsql security definer
set search_path=public,pg_temp as $$
declare uid uuid:=auth.uid(); nid uuid; kind_name text:=case when _endpoint is null then 'emailTest' else 'noticeTest' end;
begin
 if uid is null or not has_role(uid,'admin') then raise exception 'Forbidden' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtext(uid::text),hashtext(kind_name));
 if exists(select from user_notifications where user_id=uid and kind=kind_name and created_at > now()-interval '1 minute') then
   raise exception 'Rate limited';
 end if;
 insert into user_notifications(user_id,kind,path) values(uid,kind_name,'/admin#notifications') returning id into nid;
 if _endpoint is null then
   insert into notification_email_queue(notification_id,recipient)
     select nid,email from auth.users where id=uid and email_confirmed_at is not null and email is not null and not coalesce(is_anonymous,false);
 else
   insert into admin_push_jobs(device_id,notice_id) select id,nid from admin_push_devices where admin_id=uid and endpoint=_endpoint;
 end if;
 if not found then raise exception 'Destination unavailable'; end if;
end $$;

-- The queue lease and device cleanup remain atomic. Add the event type for private, fixed notification text.
alter function public.claim_admin_push() rename to claim_admin_push_batch;
revoke all on function public.claim_admin_push_batch() from public,anon,authenticated,service_role;
create function public.claim_admin_push() returns table(device uuid,notice uuid,token uuid,endpoint text,p256dh text,auth_key text,path text,kind text)
language sql security definer set search_path=public,pg_temp as $$
 select j.*,n.kind from claim_admin_push_batch() j join user_notifications n on n.id=j.notice
$$;

create function public.emit_admin_event(_kind text,_path text,_key text default null) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if _key is not null then
   insert into alert_event_keys(event_key) values(_key) on conflict do nothing;
   if not found then return; end if;
 end if;
 insert into user_notifications(user_id,kind,path)
 select distinct user_id,_kind,_path from user_roles where role='admin';
end $$;

create function public.admin_activity_event() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if tg_table_name='orders' then
   if new.status='paid' and old.status='pending' then
     perform emit_admin_event('orderPaid','/orders/'||new.id,'paid:'||new.id);
   end if;
   if new.booster_id is not null and new.booster_id is distinct from old.booster_id and new.status='in_progress' then
     perform emit_admin_event('orderClaimed','/orders/'||new.id);
   end if;
   if new.status='completed' and old.status<>'completed' then
     perform emit_admin_event('orderFinished','/orders/'||new.id,'complete:'||new.id);
   end if;
 elsif tg_table_name='booster_applications' then
   if new.status='pending' then perform emit_admin_event('boosterApplied','/admin#boosters'); end if;
 elsif tg_table_name='reviews' then
   perform emit_admin_event('reviewPosted','/orders/'||new.order_id);
 elsif tg_table_name='order_tips' then
   if new.state='paid' and old.state<>'paid' then perform emit_admin_event('tipPaid','/admin#tips','tip:'||new.id); end if;
 end if;
 return null;
end $$;
create trigger admin_order_event after update of status,booster_id on public.orders for each row execute function public.admin_activity_event();
create trigger admin_application_event after insert on public.booster_applications for each row execute function public.admin_activity_event();
create trigger admin_review_event after insert on public.reviews for each row execute function public.admin_activity_event();
create trigger admin_tip_event after update of state on public.order_tips for each row execute function public.admin_activity_event();

-- A service opens one incident after consecutive failed checks. One recovery closes it.
create function public.admin_check_result(_service text,_ok boolean,_threshold integer) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare item alert_incidents%rowtype;
begin
 insert into alert_incidents(service) values(_service) on conflict do nothing;
 select * into item from alert_incidents where service=_service for update;
 if _ok then
   if item.opened_at is not null then perform emit_admin_event(_service||'Up','/admin#notifications'); end if;
   update alert_incidents set failures=0,opened_at=null,checked_at=clock_timestamp() where service=_service;
 else
   item.failures:=item.failures+1;
   if item.opened_at is null and item.failures>=_threshold then
     item.opened_at:=clock_timestamp();
     perform emit_admin_event(_service||'Down','/admin#notifications');
   end if;
   update alert_incidents set failures=item.failures,opened_at=item.opened_at,checked_at=clock_timestamp() where service=_service;
 end if;
end $$;

-- Only trusted Edge functions may report these signals. Do not retain payment or error bodies.
create function public.admin_payment_signal(_service text,_ok boolean,_event text default null)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if _service='failed' and _event is not null and length(_event) between 1 and 255 then
   perform emit_admin_event('paymentFailed','/admin#payments','stripe:'||_event);
 elsif _service in ('checkout','webhook') and _ok is not null then
   perform admin_check_result(_service,_ok,1);
 else raise exception 'Invalid signal'; end if;
end $$;

create function public.check_admin_backlog() returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare late record;
begin
 for late in select id,eta_at from orders where status in ('paid','in_progress') and booster_id is not null
   and eta_at < now() and closed_at is null and not exists(
     select from alert_event_keys where event_key='late:'||orders.id||':'||extract(epoch from orders.eta_at)) loop
   perform emit_admin_event('orderOverdue','/orders/'||late.id,'late:'||late.id||':'||extract(epoch from late.eta_at));
 end loop;
 perform admin_check_result('delivery',not (
   exists(select from notification_email_queue q join user_notifications n on n.id=q.notification_id
     where n.kind not in ('deliveryDown','deliveryUp') and
     ((q.state='failed' and q.available_at>now()-interval '30 minutes') or
       (q.state in ('pending','sending') and q.created_at<now()-interval '10 minutes' and q.created_at>now()-interval '1 day')))
   or exists(select from admin_push_jobs j join user_notifications n on n.id=j.notice_id
     where n.kind not in ('deliveryDown','deliveryUp') and (j.attempts>=3 or n.created_at<now()-interval '10 minutes'))
 ),2);
 delete from alert_event_keys where event_key like 'stripe:%' and created_at<now()-interval '90 days';
end $$;

-- Runs from Supabase, independently of Pages. No secrets or customer data go to the storefront.
-- The existing private mail dispatcher exercises the protected Edge worker and database RPCs.
create function public.run_admin_monitor() returns void language plpgsql security definer
set search_path=public,pg_temp as $$
declare page record; script record; asset text; ok boolean:=false;
begin
 if not pg_try_advisory_xact_lock(hashtext('cv-admin-monitor')) then return; end if;
 begin
   perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS','6000');
   select * into page from extensions.http_get('https://clutchvela.com/');
   asset:=substring(page.content from 'src="(/assets/index-[a-zA-Z0-9_-]+[.]js)"');
   if page.status=200 and page.content_type like 'text/html%' and asset is not null then
     select * into script from extensions.http_get('https://clutchvela.com'||asset);
     ok:=script.status=200 and script.content_type ~* '(java|ecma)script' and length(script.content)>100;
   end if;
 exception when others then ok:=false; end;
 perform admin_check_result('site',coalesce(ok,false),2);
 begin
   perform cv_delivery.notify_customers(true);
   ok:=true;
 exception when others then ok:=false; end;
 perform admin_check_result('backend',ok,2);
 perform check_admin_backlog();
end $$;

revoke all on function public.admin_alert_settings(),public.set_admin_alert(text,text,boolean),
 public.test_admin_alert(text),public.route_admin_alert(),public.claim_admin_push(),
 public.emit_admin_event(text,text,text),public.admin_activity_event(),public.admin_check_result(text,boolean,integer),
 public.admin_payment_signal(text,boolean,text),public.check_admin_backlog(),public.run_admin_monitor()
 from public,anon,authenticated,service_role;
grant execute on function public.admin_alert_settings(),public.set_admin_alert(text,text,boolean),public.test_admin_alert(text) to authenticated;
grant execute on function public.claim_admin_push(),public.admin_payment_signal(text,boolean,text) to service_role;
commit;
