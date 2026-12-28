begin;

alter table public.order_messages
  add column reply_to uuid references public.order_messages(id) on delete set null,
  add column edited_at timestamptz,
  add column admin_requested boolean not null default false;
create index order_reply_target on public.order_messages(reply_to) where reply_to is not null;

create table public.order_message_versions (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.order_messages on delete cascade,
  body text not null,
  replaced_at timestamptz not null default clock_timestamp()
);
create index message_versions on public.order_message_versions(message_id,replaced_at);
alter table public.order_message_versions enable row level security;
revoke all on public.order_message_versions from public, anon, authenticated;
grant select on public.order_message_versions to authenticated;
create policy "Admins can inspect the original" on public.order_message_versions for select
  to authenticated using (public.has_role(auth.uid(),'admin'));

-- Keep the version that was visible when the report was made.
create or replace view public.admin_chat_reviews with (security_barrier=true) as
 select f.*,o.order_number,coalesce((
   select body from public.order_message_versions v where v.message_id=f.message_id
     and v.replaced_at>=f.created_at order by v.replaced_at limit 1
 ),m.message) as message
 from public.order_chat_flags f join public.orders o on o.id=f.order_id
 left join public.order_messages m on m.id=f.message_id
 where public.has_role(auth.uid(),'admin');

-- A six-digit suffix inside a player name isn't a standalone verification code.
create or replace function public.order_chat_reason(body text) returns text language plpgsql immutable
set search_path=pg_catalog,pg_temp as $$
declare
  msg text := lower(translate(normalize(body,NFKC), U&'\200B\200C\200D\2060\FEFF',''));
begin
  msg := regexp_replace(msg,'\m(cv-[0-9a-f]{8}|[0-9]{4}-[0-9]{2}-[0-9]{2})\M',' ','g');
  msg := regexp_replace(msg,'[[:space:]]+',' ','g');
  if msg ~ '\m(password|passcode|passwd|pwd|otp|2fa|mfa|pin code|verification code|security code|login code|recovery code|mot de passe|code de vérification|passwort|bestätigungscode|contraseña|código de verificación)\M'
    or msg ~ '\m[0-9]{6}\M'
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


create function public.check_order_draft(_order_id uuid, body text, label text)
returns text language plpgsql security definer set search_path=public,pg_temp as $$
declare actor uuid:=auth.uid(); reason_code text;
begin
  if body is null or length(body)>2000 or body !~ '[^[:space:]]' then raise exception 'Invalid message'; end if;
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
  return null;
end $$;
revoke all on function public.check_order_draft(uuid,text,text) from public,anon,authenticated;

create function public.chat_participant(_order_id uuid) returns text language sql stable
security definer set search_path=public,pg_temp as $$
 select case when has_role(auth.uid(),'admin') then 'admin' when user_id=auth.uid() then 'customer'
   when booster_id=auth.uid() and has_role(auth.uid(),'booster') then 'booster' end
 from orders where id=_order_id
$$;
revoke all on function public.chat_participant(uuid) from public,anon,authenticated;

-- Expose only presence, never the credentials themselves, until explicitly revealed.
create function public.order_has_login(_order_id uuid) returns boolean language sql stable
security definer set search_path=public,pg_temp as $$
 select exists (select from order_private_credentials c join orders o on o.id=c.order_id
   where o.id=_order_id and o.mode='solo' and chat_participant(o.id) is not null
     and (nullif(c.username,'') is not null or nullif(c.password,'') is not null))
$$;

drop function public.send_order_message(uuid,text);
create function public.send_order_message(_order_id uuid,_message text,_reply_to uuid default null,
  _request_admin boolean default false) returns text language plpgsql security definer set search_path=public,pg_temp as $$
declare label text; reason text; body text:=btrim(_message); to_admin boolean;
begin
  perform 1 from orders where id=_order_id for update;
  label:=chat_participant(_order_id);
  if label is null then raise exception 'Forbidden' using errcode='42501'; end if;
  if _reply_to is not null and not exists(select from order_messages where id=_reply_to and order_id=_order_id)
    then raise exception 'Invalid reply'; end if;
  reason:=check_order_draft(_order_id,body,label);
  if reason is not null then return reason; end if;
  to_admin:=label<>'admin' and (coalesce(_request_admin,false) or exists (
    select from order_messages where id=_reply_to and sender_role='admin'));
  insert into order_messages(order_id,sender_id,sender_role,message,reply_to,admin_requested)
    values(_order_id,auth.uid(),label,body,_reply_to,to_admin);
  return 'sent';
end $$;

create function public.edit_order_message(_message_id uuid,_message text,_expected_edit timestamptz default null)
returns text language plpgsql security definer set search_path=public,pg_temp as $$
declare m order_messages%rowtype; reason text; body text:=btrim(_message); label text;
begin
  perform 1 from orders where id=(select order_id from order_messages where id=_message_id) for update;
  select * into m from order_messages where id=_message_id for update;
  label:=chat_participant(m.order_id);
  if label is null or m.sender_id is distinct from auth.uid() then raise exception 'Forbidden' using errcode='42501'; end if;
  if m.edited_at is distinct from _expected_edit then return 'outdated'; end if;
  if m.message=body then return 'sent'; end if;
  reason:=check_order_draft(m.order_id,body,label);
  if reason is not null then return reason; end if;
  insert into order_message_versions(message_id,body) values(m.id,m.message);
  update order_messages set message=body,edited_at=clock_timestamp() where id=m.id;
  return 'sent';
end $$;

-- Short-lived indicators contain no draft content. Use RLS for Realtime delivery.
create table public.order_typing (
  order_id uuid references public.orders on delete cascade,
  actor uuid references auth.users on delete cascade,
  sender_role text not null, until_at timestamptz not null,
  primary key(order_id,actor)
);
alter table public.order_typing enable row level security;
revoke all on public.order_typing from public,anon,authenticated;
grant select on public.order_typing to authenticated;
create policy "Order participants see typing" on public.order_typing for select to authenticated using (
  exists (select from public.orders o where o.id=order_id and (o.booster_id=auth.uid() or o.user_id=auth.uid() or public.has_role(auth.uid(),'admin')))
);
alter publication supabase_realtime add table public.order_typing;
create function public.set_order_typing(_order_id uuid,_active boolean) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare label text:=chat_participant(_order_id);
begin
  if label is null then raise exception 'Forbidden' using errcode='42501'; end if;
  insert into order_typing(order_id,actor,sender_role,until_at) values
    (_order_id,auth.uid(),label,case when _active then now()+interval '5 seconds' else now() end)
  on conflict (order_id,actor) do update set until_at=excluded.until_at,sender_role=excluded.sender_role
    where order_typing.until_at<now()+interval '3 seconds' or not _active;
end $$;
revoke all on function public.order_has_login(uuid), public.set_order_typing(uuid,boolean),
 public.send_order_message(uuid,text,uuid,boolean),public.edit_order_message(uuid,text,timestamptz) from public,anon,authenticated;
grant execute on function public.order_has_login(uuid), public.set_order_typing(uuid,boolean),
 public.send_order_message(uuid,text,uuid,boolean),public.edit_order_message(uuid,text,timestamptz) to authenticated;
commit;
