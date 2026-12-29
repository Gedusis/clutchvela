begin;

-- Keep the existing 30-minute alert separate from the once-per-deadline follow-up.
alter table public.user_notifications drop constraint user_notifications_kind_check,
 add constraint user_notifications_kind_check check (kind in (
  'orderStatus','orderProgress','sessionUpdate','supportReply','refundAlert','disputeAlert',
  'lossAlert','unmatchedAlert','buyerPaused','boosterPaused','chatAlert','adminSupport','adminContact','adminOrder',
  'siteDown','siteUp','backendDown','backendUp','deliveryDown','deliveryUp','checkoutDown','checkoutUp',
  'webhookDown','webhookUp','paymentFailed','boosterApplied','orderOverdue','orderPaid','orderClaimed',
  'orderFinished','tipPaid','reviewPosted','noticeTest','emailTest',
  'boostAvailable','boostTaken','boostUnavailable','boostMessage','boostDeadline','boostOverdue'));
alter table public.booster_alert_jobs drop constraint booster_alert_jobs_kind_check,
 add constraint booster_alert_jobs_kind_check check (kind in ('boostMessage','boostAvailable','boostDeadline','boostOverdue','boostTest'));
create table public.booster_overdue_reminders (
 order_id uuid references public.orders on delete cascade,
 user_id uuid references public.booster_profiles(user_id) on delete cascade,
 eta timestamptz not null,
 primary key(order_id,user_id,eta)
);
alter table public.booster_overdue_reminders enable row level security;
revoke all on public.booster_overdue_reminders from public,anon,authenticated;

create or replace function public.set_booster_alert(_key text,_enabled boolean) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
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
    or (_key='messages' and kind='boostMessage') or (_key='deadlines' and kind in ('boostDeadline','boostOverdue')))));
 return booster_alert_settings();
end $$;

create or replace function public.emit_booster_alert(uid uuid,o public.orders,event text) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare p booster_alert_preferences; target text;
begin
 if not active_booster(uid) then return; end if;
 select * into p from booster_alert_preferences where user_id=uid;
 if p.quiet or (event='boostAvailable' and not p.offers) or (event='boostMessage' and not p.messages)
   or (event in ('boostDeadline','boostOverdue') and not p.deadlines) then return; end if;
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

create or replace function public.claim_booster_alerts(_phone boolean,_discord boolean)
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
 for item in select o.* from orders o where o.booster_id is not null and o.status in ('paid','in_progress')
   and o.closed_at is null and o.paid_at is not null and o.eta_at<=now() and active_booster(o.booster_id)
   and not exists(select from order_holds h where h.order_id=o.id and h.released_at is null)
   and not exists(select from booster_overdue_reminders r where r.order_id=o.id and r.eta=o.eta_at and r.user_id=o.booster_id)
   order by o.eta_at limit 100 for update skip locked loop
   insert into booster_overdue_reminders values(item.id,item.booster_id,item.eta_at) on conflict do nothing;
   if found then perform emit_booster_alert(item.booster_id,item,'boostOverdue'); end if;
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
      (j.kind='boostDeadline' and coalesce(p.deadlines,true) and o.eta_at=j.eta and j.eta>now()) or
      (j.kind='boostOverdue' and coalesce(p.deadlines,true) and o.eta_at=j.eta and j.eta<=now() and o.paid_at is not null))))));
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

-- The chat insert, attachment and existing completion ledger commit together.
create function public.booster_complete_order(_order_id uuid,_message text,_image_path text)
returns text language plpgsql security definer set search_path=public,pg_temp as $$
declare
  actor uuid:=auth.uid();
  o public.orders;
  body text:=btrim(_message);
  reason text;
begin
  if actor is null or not public.active_booster(actor) then
    raise exception 'Forbidden' using errcode='42501';
  end if;
  select * into o from public.orders where id=_order_id and booster_id=actor for update;
  if not found or o.user_id=actor or o.status not in ('paid','in_progress') or o.paid_at is null
    or o.closed_at is not null
    or exists(select from public.booster_earnings where order_id=o.id)
    or exists(select from public.order_status_events where order_id=o.id and status='completed')
    then return 'changed'; end if;
  if exists(select from public.order_holds where order_id=o.id and released_at is null) then return 'held'; end if;
  if _image_path is null or _image_path !~ ('^'||o.id::text||'/'||actor::text||'/[a-f0-9-]{36}\.(png|jpg)$')
    or not exists(select from storage.objects s where s.bucket_id='order-attachments' and s.name=_image_path
      and s.metadata->>'mimetype'=case when right(_image_path,4)='.png' then 'image/png' else 'image/jpeg' end
      and (s.metadata->>'size')::bigint between 1 and 10485760)
    or exists(select from public.order_attachments where storage_path=_image_path)
    then return 'image'; end if;
  reason:=public.check_order_draft(o.id,body,'booster');
  if reason is not null then return reason; end if;
  insert into public.order_attachments(order_id,user_id,filename,storage_path)
    values(o.id,actor,'Completion-'||o.order_number||right(_image_path,4),_image_path);
  insert into public.order_messages(order_id,sender_id,sender_role,message,completion_image)
    values(o.id,actor,'booster',body,_image_path);
  perform public.complete_order_with_payout(o.id);
  return 'completed';
end $$;
revoke all on function public.booster_complete_order(uuid,text,text) from public,anon,authenticated;
grant execute on function public.booster_complete_order(uuid,text,text) to authenticated;

-- Require proof even through the legacy payout and timeline RPCs. Only trusted
-- procedures can insert chat rows, and regular messages never set completion_image.
create function cv_access.require_booster_proof() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if old.booster_id=auth.uid() and not public.has_role(auth.uid(),'admin')
    and not exists(select from public.order_messages m where m.order_id=old.id
      and m.sender_role='booster' and m.sender_id=old.booster_id and m.completion_image is not null)
    then raise exception 'Completion screenshot required' using errcode='42501'; end if;
  return null;
end $$;
revoke all on function cv_access.require_booster_proof() from public,anon,authenticated;
create trigger require_booster_proof after update of status on public.orders
 for each row when (new.status='completed' and old.status is distinct from new.status)
 execute function cv_access.require_booster_proof();

commit;
