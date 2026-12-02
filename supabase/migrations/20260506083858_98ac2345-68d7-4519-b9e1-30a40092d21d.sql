
-- 1) Add tier to profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS membership_tier integer NOT NULL DEFAULT 0;

-- 2) Replace activate_membership to accept a tier (1, 2, 3)
CREATE OR REPLACE FUNCTION public.activate_membership(_user_id uuid, _tier integer DEFAULT 2)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  i int;
  new_code text;
  codes_count int;
  priority_n int;
  price numeric;
BEGIN
  IF _user_id IS NULL THEN RAISE EXCEPTION 'user required'; END IF;
  IF _tier NOT IN (1,2,3) THEN RAISE EXCEPTION 'invalid tier'; END IF;

  codes_count := CASE _tier WHEN 1 THEN 1 WHEN 2 THEN 2 ELSE 3 END;
  priority_n  := CASE _tier WHEN 1 THEN 1 WHEN 2 THEN 2 ELSE 3 END;
  price       := CASE _tier WHEN 1 THEN 4.20 WHEN 2 THEN 6.70 ELSE 9.99 END;

  UPDATE public.profiles
  SET is_member = true,
      membership_tier = _tier,
      member_since = COALESCE(member_since, now()),
      member_renews_at = now() + interval '30 days',
      priority_boosts_remaining = priority_n,
      priority_boosts_period_start = date_trunc('month', now())
  WHERE user_id = _user_id;

  -- Top up codes to the tier allowance
  WHILE (SELECT count(*) FROM public.friend_codes
         WHERE owner_id = _user_id AND redeemed_at IS NULL) < codes_count LOOP
    new_code := 'EKB-' || upper(substring(md5(random()::text || clock_timestamp()::text), 1, 6));
    INSERT INTO public.friend_codes (owner_id, code, discount_percent)
    VALUES (_user_id, new_code, 10);
  END LOOP;

  INSERT INTO public.subscription_events (user_id, event_type, amount, notes)
  VALUES (_user_id, 'subscribed', price, 'Premium Membership tier ' || _tier || ' activated (mock)');
END;
$function$;

-- 3) Cancel membership (immediate, no proration)
CREATE OR REPLACE FUNCTION public.cancel_membership(_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF _user_id IS NULL THEN RAISE EXCEPTION 'user required'; END IF;
  IF auth.uid() <> _user_id AND NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'not allowed';
  END IF;

  UPDATE public.profiles
  SET is_member = false,
      membership_tier = 0,
      member_renews_at = NULL,
      priority_boosts_remaining = 0
  WHERE user_id = _user_id;

  INSERT INTO public.subscription_events (user_id, event_type, amount, notes)
  VALUES (_user_id, 'cancelled', 0, 'Membership cancelled — benefits ended immediately');
END;
$function$;

-- 4) Update cashback to use fixed tier %
CREATE OR REPLACE FUNCTION public.award_cashback(_order_id uuid)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  o public.orders%ROWTYPE;
  is_member boolean;
  tier int;
  pct numeric;
  cashback numeric;
BEGIN
  SELECT * INTO o FROM public.orders WHERE id = _order_id;
  IF NOT FOUND OR o.cashback_settled THEN RETURN 0; END IF;
  IF o.user_id IS NULL THEN RETURN 0; END IF;

  SELECT p.is_member, p.membership_tier INTO is_member, tier
  FROM public.profiles p WHERE p.user_id = o.user_id;
  IF NOT COALESCE(is_member, false) THEN
    UPDATE public.orders SET cashback_settled = true WHERE id = _order_id;
    RETURN 0;
  END IF;

  pct := CASE tier
    WHEN 1 THEN 0.0420
    WHEN 2 THEN 0.0670
    WHEN 3 THEN 0.10
    ELSE 0
  END;
  cashback := round(o.total_price * pct, 2);

  UPDATE public.orders
  SET cashback_awarded = cashback, cashback_settled = true
  WHERE id = _order_id;

  IF cashback > 0 THEN
    UPDATE public.profiles
    SET credit_balance = credit_balance + cashback
    WHERE user_id = o.user_id;

    INSERT INTO public.credit_ledger (user_id, delta, reason, order_id)
    VALUES (o.user_id, cashback, 'cashback_earned', _order_id);
  END IF;

  RETURN cashback;
END;
$function$;
