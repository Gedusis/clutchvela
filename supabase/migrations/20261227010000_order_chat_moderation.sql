begin;

-- Keep contact details out of direct queries and Realtime for assigned boosters.
-- The customer receipt and admin list use a separate, owner/admin-only projection.
revoke select on public.orders from public, anon, authenticated;
revoke select (contact_email,discord_handle) on public.orders from public,anon,authenticated;
grant select (id,order_number,user_id,booster_id,game,region,mode,from_rank,to_rank,
  from_rank_index,to_rank_index,add_ons,priority,total_price,status,created_at,updated_at,
  paid_at,progress_pct,eta_at,closed_at,checkout_selection,payment_cents,payment_currency,notes)
  on public.orders to authenticated;

create view public.order_receipts with (security_barrier=true) as
  select id,order_number,user_id,booster_id,game,region,mode,from_rank,to_rank,
    from_rank_index,to_rank_index,add_ons,priority,total_price,status,created_at,updated_at,
    paid_at,progress_pct,eta_at,closed_at,checkout_selection,payment_cents,payment_currency,
    contact_email,discord_handle
  from public.orders where user_id=auth.uid() or public.has_role(auth.uid(),'admin');
revoke all on public.order_receipts from public,anon,authenticated;
grant select on public.order_receipts to authenticated;

-- The original definer RPC returned the whole row after unassignment.
alter function public.release_order(uuid) rename to release_order_internal;
revoke all on function public.release_order_internal(uuid) from public,anon,authenticated;
create function public.release_order(_order_id uuid) returns void language plpgsql
security definer set search_path=public,pg_temp as $$
begin
  perform public.release_order_internal(_order_id);
end $$;
revoke all on function public.release_order(uuid) from public,anon;
grant execute on function public.release_order(uuid) to authenticated;

create table public.order_chat_flags (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders on delete cascade,
  message_id uuid references public.order_messages on delete cascade,
  sender_id uuid,
  sender_role text not null,
  reporter_id uuid,
  reason text not null check (reason in ('contact','credentials','payment','abuse','other')),
  created_at timestamptz not null default now(),
  decision text check(decision in ('reviewed','dismissed')),
  reviewed_by uuid,
  reviewed_at timestamptz,
  check ((message_id is null) = (reporter_id is null)),
  unique (message_id,reporter_id)
);
create index chat_review_queue on public.order_chat_flags ((decision is null),created_at desc);
create index chat_recent_flags on public.order_chat_flags(order_id,created_at desc);
alter table public.order_chat_flags enable row level security;
revoke all on public.order_chat_flags from public,anon,authenticated;
grant select on public.order_chat_flags to authenticated;
create policy "Admins read chat flags" on public.order_chat_flags for select to authenticated
  using (public.has_role(auth.uid(),'admin'));
alter publication supabase_realtime add table public.order_chat_flags;

-- In-app alerts contain the order reference only. Do not send moderation email.
alter table public.user_notifications drop constraint user_notifications_kind_check,
  add constraint user_notifications_kind_check check (kind in
    ('orderStatus','orderProgress','sessionUpdate','supportReply','refundAlert','disputeAlert',
     'lossAlert','unmatchedAlert','buyerPaused','boosterPaused','chatAlert'));
drop trigger queue_transactional_email on public.user_notifications;
create trigger queue_transactional_email after insert on public.user_notifications for each row
  when (new.kind <> 'chatAlert') execute function public.queue_notification_email();

create function public.notify_chat_review() returns trigger language plpgsql security definer
set search_path=public,pg_temp as $$
begin
  if not exists (select from order_chat_flags where order_id=new.order_id and id<>new.id
      and decision is null and created_at > now()-interval '5 minutes') then
    insert into user_notifications(user_id,kind,details,path)
      select r.user_id,'chatAlert',jsonb_build_object('number',o.order_number),'/admin#moderation'
      from user_roles r join orders o on o.id=new.order_id where r.role='admin';
  end if;
  return new;
end $$;
revoke all on function public.notify_chat_review() from public,anon,authenticated;
create trigger chat_review_alert after insert on public.order_chat_flags
  for each row execute function public.notify_chat_review();

-- Do not persist a blocked draft, including in the admin queue or notifications.
-- Avoid blocking ordinary rank numbers, game tags, dates and scheduling updates.
create function public.order_chat_reason(body text) returns text language plpgsql immutable
set search_path=pg_catalog,pg_temp as $$
declare
  msg text := lower(translate(normalize(body,NFKC), U&'\200B\200C\200D\2060\FEFF',''));
begin
  msg := regexp_replace(msg,'\m(cv-[0-9a-f]{8}|[0-9]{4}-[0-9]{2}-[0-9]{2})\M',' ','g');
  msg := regexp_replace(msg,'[[:space:]]+',' ','g');
  if msg ~ '\m(password|passcode|passwd|pwd|otp|2fa|mfa|pin code|verification code|security code|login code|recovery code|mot de passe|code de vérification|passwort|bestätigungscode|contraseña|código de verificación)\M'
    or msg ~ '(^|[^0-9])[0-9]{6}([^0-9]|$)'
    or msg ~ '\m(send|share|give|tell|what.s|dime|envoie|schick)\M.{0,30}\m(login|code|pin|pass)\M'
    then return 'credentials'; end if;
  if msg ~ '\m(paypal|revolut|venmo|cashapp|cash app|zelle|iban|swift code|bitcoin|crypto|usdt|btc|bank transfer|bank account|wire transfer|card number|cvv|virement|überweisung|transferencia|bizum)\M'
    or msg ~ '(paypal\.me|cash\.app|revolut\.me|buy\.stripe\.com|pay\.me|ko-fi\.com|wise\.com)'
    or msg ~ '\m(pay|tip|transfer|payez?|paie|zahl|bezahle|überweise|paga)[ -](me|mir|moi)\M'
    or msg ~ '\m(pay|tip|transfer|paie|zahl|bezahle|überweise|paga)\w*\M.{0,35}\m(direct\w*|outside|privat\w*|cash|money|off[- ]?site|off[- ]?platform|fuera|hors|außerhalb)\M'
    or msg ~ '\m(direct|private|off[- ]?site|off[- ]?platform) (payment|tip|transfer)s?\M'
    or msg ~ '\m(send|envoyer|schick|envía)\w*\M.{0,30}(\m(cash|money|geld|argent|dinero|eur|usd)\M|[$€£])'
    or msg ~ '(^|[^0-9])([0-9][ -]?){13,19}([^0-9]|$)'
    then return 'payment'; end if;
  if msg ~ '[[:alnum:]_.%+-]+\s*(@|\[at\]|\(at\)| at )\s*[[:alnum:].-]+\s*(\.|\[dot\]|\(dot\)| dot )\s*[[:alpha:]]{2,}'
    or msg ~ '(^|[[:space:]])@[[:alnum:]_.-]{2,}'
    or msg ~ '(^|[^0-9])(\+?[0-9][. ()-]*){8,15}([^0-9]|$)'
    or msg ~ '\m(discord|whatsapp|telegram|snapchat|instagram|wechat|skype|facebook|telefonnummer|téléphone|teléfono|phone number|home address|mon numéro|meine nummer|mi número|dm me|text me|call me|email me|add me on)\M'
    or msg ~ '\m(my|your) (home address|address|e-?mail|number|phone number|mobile number|full name|real name)\M'
    or msg ~ '\m(t\.me/|wa\.me/|discord\.gg/|discord(app)?\.com/invite|signal\.me/|mailto:|tel:\+|x\.com/|twitter\.com/)'
    then return 'contact'; end if;
  if msg ~ '\m(fuck you|fuck off|shut up|kill yourself|go die|kys|idiot|moron|retard|bitch|asshole|piece of shit|connard|ta gueule|arschloch|halt die fresse|idiota|imbécil|hijo de puta)\M'
    then return 'abuse'; end if;
  return null;
end $$;
revoke all on function public.order_chat_reason(text) from public,anon,authenticated;

-- Only the server chooses the actor, role, time and moderation outcome.
revoke insert,update,delete on public.order_messages from public,anon,authenticated;
drop policy "Send messages on own order" on public.order_messages;
create function public.send_order_message(_order_id uuid, _message text) returns text
language plpgsql security definer set search_path=public,pg_temp as $$
declare
  actor uuid := auth.uid();
  label text;
  body text := btrim(_message);
  reason_code text;
begin
  if actor is null or body is null or length(body)>2000 or body !~ '[^[:space:]]'
    then raise exception 'Invalid message'; end if;
  select case when has_role(actor,'admin') then 'admin' when user_id=actor then 'customer'
    when booster_id=actor and has_role(actor,'booster') then 'booster' end
    into label from orders where id=_order_id for update;
  if label is null then raise exception 'Forbidden' using errcode='42501'; end if;
  reason_code := order_chat_reason(body);
  if reason_code is not null then
    if not exists(select from order_chat_flags where order_id=_order_id and sender_id=actor
        and message_id is null and reason=reason_code and decision is null
        and created_at > now()-interval '1 minute') then
      insert into order_chat_flags(order_id,sender_id,sender_role,reason)
        values (_order_id,actor,label,reason_code);
    end if;
    return reason_code;
  end if;
  insert into order_messages(order_id,sender_id,sender_role,message) values(_order_id,actor,label,body);
  return 'sent';
end $$;

create function public.report_order_message(_message_id uuid, _reason text) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare actor uuid := auth.uid(); m order_messages%rowtype;
begin
  select * into m from order_messages where id=_message_id;
  if actor is null or m.id is null or m.sender_id=actor then raise exception 'Forbidden' using errcode='42501'; end if;
  perform 1 from orders where id=m.order_id and (user_id=actor or booster_id=actor or has_role(actor,'admin')) for update;
  if not found then raise exception 'Forbidden' using errcode='42501'; end if;
  insert into order_chat_flags(order_id,message_id,sender_id,sender_role,reporter_id,reason)
    values(m.order_id,m.id,m.sender_id,m.sender_role,actor,_reason)
    on conflict(message_id,reporter_id) do nothing;
end $$;

create function public.review_chat_flag(_flag_id uuid, _decision text) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if auth.uid() is null or not has_role(auth.uid(),'admin') then raise exception 'Forbidden' using errcode='42501'; end if;
  if _decision is null or _decision not in ('reviewed','dismissed') then raise exception 'Invalid decision'; end if;
  update order_chat_flags set decision=_decision, reviewed_by=auth.uid(),reviewed_at=now()
    where id=_flag_id and decision is null;
  if not found then raise exception 'Already reviewed or unavailable'; end if;
end $$;
revoke all on function public.send_order_message(uuid,text), public.report_order_message(uuid,text),
  public.review_chat_flag(uuid,text) from public,anon,authenticated;
grant execute on function public.send_order_message(uuid,text), public.report_order_message(uuid,text),
  public.review_chat_flag(uuid,text) to authenticated;

create view public.admin_chat_reviews with (security_barrier=true) as
  select f.*,o.order_number,m.message
  from public.order_chat_flags f join public.orders o on o.id=f.order_id
  left join public.order_messages m on m.id=f.message_id
  where public.has_role(auth.uid(),'admin');
revoke all on public.admin_chat_reviews from public,anon,authenticated;
grant select on public.admin_chat_reviews to authenticated;
commit;
