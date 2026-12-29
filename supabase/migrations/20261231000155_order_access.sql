begin;

-- Keep RLS helpers outside the Data API. A saved assignment identifies the
-- worker for accounting, but is not sufficient to authorize a session.
create schema cv_access;
revoke all on schema cv_access from public;
grant usage on schema cv_access to anon, authenticated;

create function cv_access.current_booster() returns boolean language sql stable
security definer set search_path=public,pg_temp as $$
  select public.active_booster(auth.uid())
$$;
revoke all on function cv_access.current_booster() from public, anon;
grant execute on function cv_access.current_booster() to authenticated;

-- Only accept the public profile ID. Do not grant the private role lookup to visitors.
create function cv_access.listed(_profile uuid) returns boolean language sql stable
security definer set search_path=public,pg_temp as $$
  select exists (select from public.booster_profiles b
    where b.id=_profile and public.active_booster(b.user_id))
$$;
revoke all on function cv_access.listed(uuid) from public;
grant execute on function cv_access.listed(uuid) to anon, authenticated;

alter policy "Public verified coaches" on public.booster_profiles
  using (cv_access.listed(id));
alter policy "Signed in coach profiles" on public.booster_profiles
  using (user_id=auth.uid() or public.has_role(auth.uid(),'admin') or cv_access.listed(id));

create or replace function public.booster_public_summary(_profile uuid)
returns table(completed bigint,rating numeric,review_count bigint)
language sql stable security definer set search_path=public,pg_temp as $$
 select (select count(*) from orders o where o.booster_id=b.user_id and o.status='completed'),
 (select avg(r.rating) from reviews r join orders o on o.id=r.order_id where r.booster_id=b.user_id and o.status='completed'),
 (select count(*) from reviews r join orders o on o.id=r.order_id where r.booster_id=b.user_id and o.status='completed')
 from booster_profiles b where b.id=_profile and active_booster(b.user_id);
$$;

-- Messages, typing, timeline, attachment metadata and private Storage objects
-- already require visibility of the parent order through RLS.
alter policy "Boosters view assigned orders" on public.orders using (
  booster_id=auth.uid() and (select cv_access.current_booster())
    and status in ('paid','in_progress','completed')
);
alter policy "Boosters update assigned orders" on public.orders using (
  booster_id=auth.uid() and (select cv_access.current_booster())
    and status in ('paid','in_progress') and closed_at is null
) with check (
  booster_id=auth.uid() and (select cv_access.current_booster())
    and status in ('paid','in_progress') and closed_at is null
);

-- Definer RPCs must enforce the same checks independently of RLS.
create or replace function public.chat_participant(_order_id uuid) returns text
language sql stable security definer set search_path=public,pg_temp as $$
  select case when has_role(auth.uid(),'admin') then 'admin'
    when user_id=auth.uid() then 'customer'
    when booster_id=auth.uid() and active_booster(auth.uid())
      and status in ('paid','in_progress','completed') then 'booster' end
  from orders where id=_order_id
$$;

-- End login access for everyone when work ends, even if the order remains
-- in history. Do not copy the password into the order or the presence result.
create or replace function public.get_order_credentials(_order_id uuid)
returns table(account_username text,account_password text)
language sql stable security definer set search_path=public,pg_temp as $$
  select c.username,c.password from order_private_credentials c join orders o on o.id=c.order_id
  where o.id=_order_id and o.mode='solo' and o.closed_at is null
    and (o.status in ('paid','in_progress') or (o.status='pending' and
      (o.user_id=auth.uid() or has_role(auth.uid(),'admin'))))
    and chat_participant(o.id) is not null
$$;

create or replace function public.order_has_login(_order_id uuid) returns boolean
language sql stable security definer set search_path=public,pg_temp as $$
  select exists (select from get_order_credentials(_order_id)
    where nullif(account_username,'') is not null or nullif(account_password,'') is not null)
$$;

create or replace function public.report_order_message(_message_id uuid, _reason text) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare actor uuid := auth.uid(); m order_messages%rowtype;
begin
  select * into m from order_messages where id=_message_id;
  if actor is null or m.id is null or m.sender_id=actor then raise exception 'Forbidden' using errcode='42501'; end if;
  perform 1 from orders where id=m.order_id for update;
  if not found or chat_participant(m.order_id) is null then raise exception 'Forbidden' using errcode='42501'; end if;
  insert into order_chat_flags(order_id,message_id,sender_id,sender_role,reporter_id,reason)
    values(m.order_id,m.id,m.sender_id,m.sender_role,actor,_reason)
    on conflict(message_id,reporter_id) do nothing;
end $$;

create or replace function public.release_order(_order_id uuid) returns void language plpgsql
security definer set search_path=public,pg_temp as $$
begin
  if not has_role(auth.uid(),'admin') and not active_booster(auth.uid()) then
    raise exception 'Forbidden' using errcode='42501';
  end if;
  perform public.release_order_internal(_order_id);
end $$;

create or replace function public.record_order_status(_order_id uuid,_status text,_note text default null)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare o public.orders; staff boolean;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 select * into o from public.orders where id=_order_id for update;
 if not found then raise exception 'Order unavailable'; end if;
 staff:=public.has_role(auth.uid(),'admin');
 if not staff and (o.booster_id is distinct from auth.uid() or o.closed_at is not null or not active_booster(auth.uid())) then raise exception 'Not allowed'; end if;
 if _status='completed' then perform public.complete_order_with_payout(_order_id); return; end if;
 if o.status not in ('paid','in_progress') or _status not in ('paid','in_progress','cancelled') or (_status='paid' and o.status<>'paid') or (_status='cancelled' and not staff) then raise exception 'Invalid order transition'; end if;
 if length(coalesce(_note,''))>500 then raise exception 'Note too long'; end if;
 update public.orders set status=_status::order_status,updated_at=now() where id=_order_id;
 insert into order_status_events(order_id,status,note,actor_id,actor_role)
 values(_order_id,_status,nullif(trim(_note),''),auth.uid(),case when staff then 'admin' else 'booster' end);
end $$;

-- Preserve the existing payout calculation and idempotent retry behavior.
CREATE OR REPLACE FUNCTION public.complete_order_with_payout(_order_id uuid)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $$
DECLARE
  o public.orders%ROWTYPE;
  fee numeric;
  net numeric;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') AND NOT (
    public.active_booster(auth.uid()) AND EXISTS (
      SELECT FROM public.orders WHERE id=_order_id AND booster_id=auth.uid()
    )
  ) THEN
    RAISE EXCEPTION 'not allowed';
  END IF;

  SELECT * INTO o FROM public.orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'order not found'; END IF;
  IF o.booster_id IS NULL THEN RAISE EXCEPTION 'order has no booster'; END IF;

  IF NOT has_role(auth.uid(),'admin') AND
     (o.booster_id IS DISTINCT FROM auth.uid() OR NOT active_booster(auth.uid()) OR o.closed_at IS NOT NULL)
  THEN RAISE EXCEPTION 'Not assigned'; END IF;
  IF o.status='completed' THEN RETURN (SELECT net_amount FROM booster_earnings WHERE order_id=o.id); END IF;
  IF o.status NOT IN ('paid','in_progress') THEN RAISE EXCEPTION 'Order not active'; END IF;
  -- Use the EUR order total before processing fees. Preserve an explicit payout
  -- and assign the remainder to the platform so the two amounts always balance.
  net := COALESCE(NULLIF(o.booster_payout, 0), round(o.total_price * 0.60, 2));
  fee := o.total_price - net;

  UPDATE public.orders
     SET status = 'completed', progress_pct = 100, updated_at = now()
   WHERE id = _order_id;

  INSERT INTO public.booster_earnings (booster_id, order_id, gross_amount, platform_fee, net_amount)
  VALUES (o.booster_id, _order_id, o.total_price, fee, net)
  ON CONFLICT (order_id) DO NOTHING;

  INSERT INTO order_status_events(order_id,status,actor_id,actor_role,note) VALUES(o.id,'completed',auth.uid(),'staff','Order completed');
  PERFORM public.award_cashback(_order_id);
  PERFORM public.award_referral_credit(_order_id);

  RETURN net;
END $$;

commit;
