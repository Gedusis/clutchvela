begin;

-- Keep verified order context on messages sent from an order page.
alter table public.support_messages add column order_id uuid references public.orders on delete set null;
create function public.check_support_order() returns trigger language plpgsql security definer
set search_path=public,pg_temp as $$
begin
  if new.order_id is not null and not exists(
    select from orders o join support_threads t on t.user_id=o.user_id
    where t.id=new.thread_id and o.id=new.order_id and o.user_id=auth.uid() and new.sender_id=auth.uid()
  ) then new.order_id:=null; end if;
  return new;
end $$;
revoke all on function public.check_support_order() from public,anon,authenticated;
create trigger verify_support_order before insert on public.support_messages for each row execute function public.check_support_order();

-- Earlier tickets may have only an anonymous checkout identity. Never infer ownership from a typed email.
create function public.admin_ticket_context(_thread_id uuid)
returns table(email text,order_id uuid,order_number text,summary text,linked boolean,first_question text)
language sql stable security definer set search_path=public,pg_temp as $$
  select coalesce(nullif(t.guest_email,''),nullif(u.email,''),nullif(p.email,''),o.contact_email)::text,
    o.id,o.order_number,concat_ws(' · ',o.game::text,concat_ws(' → ',o.from_rank,o.to_rank)),
    coalesce(o.id=ref.order_id,false),question.message
  from support_threads t
  left join auth.users u on u.id=t.user_id
  left join profiles p on p.user_id=t.user_id
  left join lateral (select m.order_id from support_messages m where m.thread_id=t.id and m.order_id is not null
                     order by m.created_at desc limit 1) ref on true
  left join lateral (select m.message from support_messages m where m.thread_id=t.id and m.sender_role in ('customer','guest')
                     order by m.created_at limit 1) question on true
  left join lateral (select * from orders where user_id=t.user_id
       order by (id=ref.order_id) desc,created_at desc limit 1) o on true
  where t.id=_thread_id and has_role(auth.uid(),'admin')
$$;
revoke all on function public.admin_ticket_context(uuid) from public,anon,authenticated;
grant execute on function public.admin_ticket_context(uuid) to authenticated;

alter table public.user_notifications drop constraint user_notifications_kind_check,
  add constraint user_notifications_kind_check check (kind in
    ('orderStatus','orderProgress','sessionUpdate','supportReply','refundAlert','disputeAlert',
     'lossAlert','unmatchedAlert','buyerPaused','boosterPaused','chatAlert','adminSupport','adminContact','adminOrder'));
create index admin_response_paths on public.user_notifications(user_id,path,created_at desc)
 where kind in ('adminSupport','adminContact','adminOrder');

create function public.request_admin_reply() returns trigger language plpgsql security definer
set search_path=public,pg_temp as $$
declare destination text; topic text; ticket support_threads%rowtype;
begin
  if tg_table_name='support_messages' then
    select * into ticket from support_threads where id=new.thread_id for update;
    if new.sender_role not in ('customer','guest')
        or ticket.user_id is distinct from new.sender_id then return new; end if;
    destination:='/admin/support?ticket='||ticket.id;
    topic:=case when ticket.ticket_type='contact' then 'adminContact' else 'adminSupport' end;
  else
    if not new.admin_requested or new.sender_role='admin' then return new; end if;
    destination:='/orders/'||new.order_id||'#order-chat';
    topic:='adminOrder';
  end if;
  insert into user_notifications(user_id,kind,path)
    select r.user_id,topic,destination from user_roles r
    where r.role='admin' and r.user_id is distinct from new.sender_id and not exists(
      select from user_notifications n where n.user_id=r.user_id and n.kind in ('adminSupport','adminContact','adminOrder')
      and n.path=destination and n.read_at is null and n.created_at>now()-interval '2 minutes');
  return new;
end $$;
revoke all on function public.request_admin_reply() from public,anon,authenticated;
create trigger support_admin_request after insert on public.support_messages for each row execute function public.request_admin_reply();
create trigger order_admin_request after insert on public.order_messages for each row execute function public.request_admin_reply();

-- A device is registered only through an authenticated admin action. No subscription reads from the client.
create table public.admin_push_devices (
 id uuid primary key default gen_random_uuid(), admin_id uuid not null references auth.users on delete cascade,
 endpoint text unique not null, p256dh text not null, auth_key text not null,
 check (length(endpoint)<=2048 and endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/[A-Za-z0-9_:%?=&./+-]+$'),
 check (p256dh ~ '^[A-Za-z0-9_-]{87}$' and auth_key ~ '^[A-Za-z0-9_-]{22}$')
);

-- If an admin loses access, stop delivery even if the worker has been offline.
create function public.disable_admin_delivery() returns trigger language plpgsql security definer
set search_path=public,pg_temp as $$
begin
  if old.role='admin' and not has_role(old.user_id,'admin') then
    update notification_email_queue q set state='skipped'
      from user_notifications n where n.id=q.notification_id and n.user_id=old.user_id and
        n.kind in ('adminOrder','adminSupport','adminContact') and q.state in ('pending','sending');
    delete from admin_push_devices where admin_id=old.user_id;
  end if;
  return null;
end $$;
revoke all on function public.disable_admin_delivery() from public,anon,authenticated;

create trigger admin_delivery_removed after delete or update of role,user_id on public.user_roles
  for each row execute function public.disable_admin_delivery();
create table public.admin_push_jobs (
 device_id uuid references public.admin_push_devices on delete cascade,
 notice_id uuid references public.user_notifications on delete cascade,
 primary key(device_id,notice_id), attempts int default 0 not null,
 ready_at timestamptz not null default now(), lease uuid
);
alter table public.admin_push_devices enable row level security;
alter table public.admin_push_jobs enable row level security;
revoke all on public.admin_push_devices,public.admin_push_jobs from public,anon,authenticated;

create function public.register_admin_push(_endpoint text,_p256dh text,_auth text) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null or not has_role(auth.uid(),'admin') then raise exception 'Forbidden'; end if;
 insert into admin_push_devices(admin_id,endpoint,p256dh,auth_key) values(auth.uid(),_endpoint,_p256dh,_auth)
   on conflict(endpoint) do update set p256dh=excluded.p256dh,auth_key=excluded.auth_key
   where admin_push_devices.admin_id=auth.uid();
 if not found then raise exception 'Subscription unavailable'; end if;
end $$;
create function public.remove_admin_push(_endpoint text) returns void language sql security definer
set search_path=public,pg_temp as $$
 delete from admin_push_devices where admin_id=auth.uid() and endpoint=_endpoint
$$;
create function public.admin_push_enabled(_endpoint text) returns boolean language sql stable security definer
set search_path=public,pg_temp as $$
 select exists(select from admin_push_devices where admin_id=auth.uid() and endpoint=_endpoint and has_role(auth.uid(),'admin'))
$$;
revoke all on function public.register_admin_push(text,text,text),public.remove_admin_push(text),public.admin_push_enabled(text) from public,anon,authenticated;
grant execute on function public.register_admin_push(text,text,text),public.remove_admin_push(text),public.admin_push_enabled(text) to authenticated;

create function public.enqueue_admin_push() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 insert into admin_push_jobs(device_id,notice_id) select id,new.id from admin_push_devices where admin_id=new.user_id;
 return new;
end $$;
create trigger push_admin_notice after insert on public.user_notifications for each row
 when (new.kind in ('adminSupport','adminContact','adminOrder')) execute function public.enqueue_admin_push();

create function public.claim_admin_push() returns table(device uuid,notice uuid,token uuid,endpoint text,p256dh text,auth_key text,path text)
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 delete from admin_push_devices d where not has_role(d.admin_id,'admin');
 delete from admin_push_jobs j using user_notifications n where j.notice_id=n.id and
   (n.read_at is not null or n.created_at<now()-interval '1 day' or (j.attempts>=5 and j.ready_at<=now()));
 return query with chosen as (
   select j.device_id,j.notice_id from admin_push_jobs j where j.ready_at<=now() and j.attempts<5
     order by j.ready_at limit 20 for update skip locked
 ), claimed as (
   update admin_push_jobs j set attempts=attempts+1,ready_at=now()+interval '2 minutes',lease=gen_random_uuid()
   from chosen c where j.device_id=c.device_id and j.notice_id=c.notice_id returning j.*
 )
 select d.id,n.id,c.lease,d.endpoint,d.p256dh,d.auth_key,n.path
 from claimed c join admin_push_devices d on d.id=c.device_id
 join user_notifications n on n.id=c.notice_id and n.user_id=d.admin_id;
end $$;
create function public.finish_admin_push(_token uuid,_expired boolean) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if _expired then delete from admin_push_devices where id in (select device_id from admin_push_jobs where lease=_token);
 else delete from admin_push_jobs where lease=_token; end if;
end $$;
revoke all on function public.enqueue_admin_push(),public.claim_admin_push(),public.finish_admin_push(uuid,boolean) from public,anon,authenticated;
grant execute on function public.claim_admin_push(),public.finish_admin_push(uuid,boolean) to service_role;
commit;
