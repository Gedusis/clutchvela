
-- ============ profiles: membership + balance ============
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_member boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS member_since timestamptz,
  ADD COLUMN IF NOT EXISTS member_renews_at timestamptz,
  ADD COLUMN IF NOT EXISTS credit_balance numeric(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS priority_boosts_remaining integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS priority_boosts_period_start timestamptz;

-- ============ orders: discount/credit/cashback bookkeeping ============
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS member_discount numeric(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS credits_applied numeric(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS friend_code_used text,
  ADD COLUMN IF NOT EXISTS friend_code_discount numeric(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cashback_awarded numeric(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cashback_settled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS priority_via_membership boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS paid_at timestamptz;

-- ============ friend_codes ============
CREATE TABLE IF NOT EXISTS public.friend_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  code text NOT NULL UNIQUE,
  discount_percent integer NOT NULL DEFAULT 10,
  redeemed_at timestamptz,
  redeemed_by uuid,
  redeemed_order_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.friend_codes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners view own codes"
  ON public.friend_codes FOR SELECT TO authenticated
  USING (owner_id = auth.uid());

CREATE POLICY "Admins view all codes"
  ON public.friend_codes FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins manage all codes"
  ON public.friend_codes FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

-- ============ credit_ledger ============
CREATE TABLE IF NOT EXISTS public.credit_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  delta numeric(10,2) NOT NULL,
  reason text NOT NULL,
  order_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.credit_ledger ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own ledger"
  ON public.credit_ledger FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Admins view ledger"
  ON public.credit_ledger FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

-- ============ subscription_events ============
CREATE TABLE IF NOT EXISTS public.subscription_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  event_type text NOT NULL,
  amount numeric(10,2),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.subscription_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own subscription events"
  ON public.subscription_events FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Admins view subscription events"
  ON public.subscription_events FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

-- ============ Helper: lookup friend code (returns code + discount only) ============
CREATE OR REPLACE FUNCTION public.lookup_friend_code(_code text)
RETURNS TABLE(code text, discount_percent integer, valid boolean)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT fc.code, fc.discount_percent, (fc.redeemed_at IS NULL) AS valid
  FROM public.friend_codes fc
  WHERE fc.code = upper(_code)
  LIMIT 1;
$$;

-- ============ Subscribe to membership (mock) ============
CREATE OR REPLACE FUNCTION public.activate_membership(_user_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  i int;
  new_code text;
BEGIN
  IF _user_id IS NULL THEN RAISE EXCEPTION 'user required'; END IF;

  UPDATE public.profiles
  SET is_member = true,
      member_since = COALESCE(member_since, now()),
      member_renews_at = now() + interval '30 days',
      priority_boosts_remaining = 2,
      priority_boosts_period_start = date_trunc('month', now())
  WHERE user_id = _user_id;

  -- Issue 3 friend codes if user has fewer than 3 unredeemed
  IF (SELECT count(*) FROM public.friend_codes WHERE owner_id = _user_id AND redeemed_at IS NULL) < 3 THEN
    FOR i IN 1..3 LOOP
      new_code := 'EKB-' || upper(substring(md5(random()::text || clock_timestamp()::text), 1, 6));
      INSERT INTO public.friend_codes (owner_id, code, discount_percent)
      VALUES (_user_id, new_code, 10);
    END LOOP;
  END IF;

  INSERT INTO public.subscription_events (user_id, event_type, amount, notes)
  VALUES (_user_id, 'subscribed', 6.70, 'Premium Membership activated (mock)');
END;
$$;

-- ============ Award cashback when order completes ============
-- Tiered rule: cheaper boost = higher %.
-- < €30 -> 10%, €30–€60 -> 8%, €60–€100 -> 6%, > €100 -> 4%
CREATE OR REPLACE FUNCTION public.award_cashback(_order_id uuid)
RETURNS numeric
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  o public.orders%ROWTYPE;
  is_member boolean;
  pct numeric;
  cashback numeric;
BEGIN
  SELECT * INTO o FROM public.orders WHERE id = _order_id;
  IF NOT FOUND OR o.cashback_settled THEN RETURN 0; END IF;
  IF o.user_id IS NULL THEN RETURN 0; END IF;

  SELECT p.is_member INTO is_member FROM public.profiles p WHERE p.user_id = o.user_id;
  IF NOT COALESCE(is_member, false) THEN
    UPDATE public.orders SET cashback_settled = true WHERE id = _order_id;
    RETURN 0;
  END IF;

  pct := CASE
    WHEN o.total_price < 30  THEN 0.10
    WHEN o.total_price < 60  THEN 0.08
    WHEN o.total_price < 100 THEN 0.06
    ELSE 0.04
  END;
  cashback := round(o.total_price * pct, 2);

  UPDATE public.orders
  SET cashback_awarded = cashback,
      cashback_settled = true
  WHERE id = _order_id;

  UPDATE public.profiles
  SET credit_balance = credit_balance + cashback
  WHERE user_id = o.user_id;

  INSERT INTO public.credit_ledger (user_id, delta, reason, order_id)
  VALUES (o.user_id, cashback, 'cashback_earned', _order_id);

  RETURN cashback;
END;
$$;

-- ============ Spend credits at checkout (called from edge logic / API) ============
CREATE OR REPLACE FUNCTION public.spend_credits(_user_id uuid, _amount numeric, _order_id uuid)
RETURNS numeric
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  bal numeric;
BEGIN
  IF _amount <= 0 THEN RETURN 0; END IF;
  SELECT credit_balance INTO bal FROM public.profiles WHERE user_id = _user_id FOR UPDATE;
  IF bal < _amount THEN RAISE EXCEPTION 'insufficient credits'; END IF;
  UPDATE public.profiles SET credit_balance = credit_balance - _amount WHERE user_id = _user_id;
  INSERT INTO public.credit_ledger (user_id, delta, reason, order_id)
  VALUES (_user_id, -_amount, 'credits_spent', _order_id);
  RETURN _amount;
END;
$$;

-- ============ Redeem friend code (atomic) ============
CREATE OR REPLACE FUNCTION public.redeem_friend_code(_code text, _redeemer uuid, _order_id uuid)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  fc public.friend_codes%ROWTYPE;
BEGIN
  SELECT * INTO fc FROM public.friend_codes WHERE code = upper(_code) FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'code not found'; END IF;
  IF fc.redeemed_at IS NOT NULL THEN RAISE EXCEPTION 'code already used'; END IF;
  IF fc.owner_id = _redeemer THEN RAISE EXCEPTION 'cannot redeem own code'; END IF;

  UPDATE public.friend_codes
  SET redeemed_at = now(), redeemed_by = _redeemer, redeemed_order_id = _order_id
  WHERE id = fc.id;

  RETURN fc.discount_percent;
END;
$$;

-- ============ updated_at trigger for profiles (no-op if already exists) ============
DROP TRIGGER IF EXISTS profiles_set_updated_at ON public.profiles;
CREATE TRIGGER profiles_set_updated_at
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
