CREATE OR REPLACE FUNCTION public.claim_order(_order_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _uid uuid := auth.uid();
  _is_verified boolean;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF NOT public.has_role(_uid, 'booster'::app_role) AND NOT public.has_role(_uid, 'admin'::app_role) THEN
    RAISE EXCEPTION 'Only boosters can claim orders';
  END IF;

  SELECT COALESCE(bool_or(is_verified), false) INTO _is_verified
  FROM public.booster_profiles
  WHERE user_id = _uid AND is_active = true;

  IF NOT _is_verified AND NOT public.has_role(_uid, 'admin'::app_role) THEN
    RAISE EXCEPTION 'Your booster profile is not verified yet';
  END IF;

  UPDATE public.orders
     SET booster_id = _uid,
         status = 'in_progress',
         updated_at = now()
   WHERE id = _order_id
     AND booster_id IS NULL AND status='paid';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order is no longer available';
  END IF;

  INSERT INTO public.order_status_events (order_id, status, actor_id, actor_role, note)
  VALUES (_order_id, 'claimed', _uid, 'booster', 'Booster claimed the order');
END;
$$;
CREATE OR REPLACE FUNCTION public.release_order(_order_id UUID)
RETURNS public.orders
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid UUID := auth.uid();
  o public.orders%ROWTYPE;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'auth required'; END IF;
  SELECT * INTO o FROM public.orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'order not found'; END IF;
  IF o.booster_id IS NULL OR o.status NOT IN ('paid','in_progress') OR (o.booster_id IS DISTINCT FROM uid AND NOT public.has_role(uid,'admin')) THEN
    RAISE EXCEPTION 'not allowed';
  END IF;

  UPDATE public.orders
  SET booster_id = NULL, status = 'paid', updated_at = now()
  WHERE id = _order_id
  RETURNING * INTO o;

  INSERT INTO public.order_status_events (order_id, status, note, actor_id, actor_role)
  VALUES (_order_id, 'paid', 'Order released back to queue', uid, COALESCE((SELECT 'admin' WHERE public.has_role(uid,'admin')), 'booster'));

  RETURN o;
END $$;
CREATE OR REPLACE FUNCTION public.complete_order_with_payout(_order_id uuid)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  o public.orders%ROWTYPE;
  fee_pct numeric := 0.30;
  gross numeric;
  fee numeric;
  net numeric;
BEGIN
  IF NOT (public.has_role(auth.uid(), 'admin'::app_role)
       OR EXISTS (SELECT 1 FROM public.orders WHERE id = _order_id AND booster_id = auth.uid())) THEN
    RAISE EXCEPTION 'not allowed';
  END IF;

  SELECT * INTO o FROM public.orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'order not found'; END IF;
  IF o.booster_id IS NULL THEN RAISE EXCEPTION 'order has no booster'; END IF;

  IF o.booster_id IS DISTINCT FROM auth.uid() AND NOT has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Not assigned'; END IF;
  IF o.status='completed' THEN RETURN (SELECT net_amount FROM booster_earnings WHERE order_id=o.id); END IF;
  IF o.status NOT IN ('paid','in_progress') THEN RAISE EXCEPTION 'Order not active'; END IF;
  gross := COALESCE(nullif(o.booster_payout,0), round(o.total_price * (1 - fee_pct), 2));
  fee := round(o.total_price * fee_pct, 2);
  net := gross;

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

create or replace function public.protect_order_payment_fields() returns trigger language plpgsql security invoker set search_path=public as $$
begin
 if auth.uid() is null or current_user=pg_get_userbyid((select relowner from pg_class where oid='public.orders'::regclass)) then return new; end if;
 if tg_op='INSERT' then raise exception 'Use checkout'; end if;
 if old.checkout_selection is not null and old.status='pending' and new.status<>old.status then raise exception 'Await Stripe confirmation'; end if;
 if new.status='completed' and new.status<>old.status then raise exception 'Use order completion'; end if;
 if has_role(auth.uid(),'admin') then return new; end if;
 if (to_jsonb(new)-array['progress_pct','eta_at','updated_at','status']) is distinct from (to_jsonb(old)-array['progress_pct','eta_at','updated_at','status'])
    or old.booster_id is distinct from auth.uid() or old.status not in ('paid','in_progress') or new.status not in ('paid','in_progress')
    or (new.status='paid' and old.status<>'paid') then raise exception 'Only progress updates are allowed'; end if;
 return new;
end $$;

create function public.available_boosts() returns table(id uuid,order_number text,game order_game,region order_region,mode order_mode,
 from_rank text,to_rank text,total_price numeric,priority boolean) language sql stable security definer set search_path=public as $$
 select o.id,o.order_number,o.game,o.region,o.mode,o.from_rank,o.to_rank,o.total_price,o.priority from orders o
 where o.status='paid' and o.booster_id is null and (has_role(auth.uid(),'admin') or (has_role(auth.uid(),'booster')
 and exists(select from booster_profiles b where b.user_id=auth.uid() and b.is_verified and b.is_active))) order by o.created_at;
$$;
revoke all on function public.available_boosts() from public,anon;
grant execute on function public.available_boosts() to authenticated;
drop policy if exists "Boosters insert own profile" on public.booster_profiles;
create policy "Boosters insert own profile" on public.booster_profiles for insert to authenticated
 with check(user_id=auth.uid() and has_role(auth.uid(),'booster') and not is_verified and verified_at is null);
