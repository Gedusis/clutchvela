
-- ============================================================================
-- 1) Lock down sensitive SECURITY DEFINER functions
-- ============================================================================
REVOKE EXECUTE ON FUNCTION public.activate_membership(uuid, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.activate_membership(uuid)          FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.award_cashback(uuid)               FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.award_referral_credit(uuid)        FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.spend_credits(uuid, numeric, uuid) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.activate_membership(uuid, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.activate_membership(uuid)          TO service_role;
GRANT EXECUTE ON FUNCTION public.award_cashback(uuid)               TO service_role;
GRANT EXECUTE ON FUNCTION public.award_referral_credit(uuid)        TO service_role;
GRANT EXECUTE ON FUNCTION public.spend_credits(uuid, numeric, uuid) TO service_role;

-- Internal auth guard for activate_membership (defence in depth)
CREATE OR REPLACE FUNCTION public.activate_membership(_user_id uuid, _tier integer DEFAULT 2)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  i int;
  new_code text;
  codes_count int;
  priority_n int;
  price numeric;
BEGIN
  IF _user_id IS NULL THEN RAISE EXCEPTION 'user required'; END IF;
  IF _tier NOT IN (1,2,3) THEN RAISE EXCEPTION 'invalid tier'; END IF;
  IF auth.uid() IS NOT NULL
     AND auth.uid() <> _user_id
     AND NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'not allowed';
  END IF;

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

  WHILE (SELECT count(*) FROM public.friend_codes
         WHERE owner_id = _user_id AND redeemed_at IS NULL) < codes_count LOOP
    new_code := 'EKB-' || upper(substring(md5(random()::text || clock_timestamp()::text), 1, 6));
    INSERT INTO public.friend_codes (owner_id, code, discount_percent)
    VALUES (_user_id, new_code, 10);
  END LOOP;

  INSERT INTO public.subscription_events (user_id, event_type, amount, notes)
  VALUES (_user_id, 'subscribed', price, 'Membership tier ' || _tier || ' activated');
END;
$$;

CREATE OR REPLACE FUNCTION public.spend_credits(_user_id uuid, _amount numeric, _order_id uuid)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE bal numeric;
BEGIN
  IF _amount <= 0 THEN RETURN 0; END IF;
  IF auth.uid() IS NOT NULL
     AND auth.uid() <> _user_id
     AND NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'not allowed';
  END IF;
  SELECT credit_balance INTO bal FROM public.profiles WHERE user_id = _user_id FOR UPDATE;
  IF bal < _amount THEN RAISE EXCEPTION 'insufficient credits'; END IF;
  UPDATE public.profiles SET credit_balance = credit_balance - _amount WHERE user_id = _user_id;
  INSERT INTO public.credit_ledger (user_id, delta, reason, order_id)
  VALUES (_user_id, -_amount, 'credits_spent', _order_id);
  RETURN _amount;
END;
$$;

-- ============================================================================
-- 2) Orders: require user_id, restrict client-set price / payment fields
-- ============================================================================
UPDATE public.orders SET user_id = '00000000-0000-0000-0000-000000000000' WHERE user_id IS NULL;
ALTER TABLE public.orders ALTER COLUMN user_id SET NOT NULL;

DROP POLICY IF EXISTS "Users insert own orders" ON public.orders;
CREATE POLICY "Users insert own orders"
ON public.orders FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

-- Tighten boosters update policy to add a WITH CHECK
DROP POLICY IF EXISTS "Boosters update assigned orders" ON public.orders;
CREATE POLICY "Boosters update assigned orders"
ON public.orders FOR UPDATE TO authenticated
USING (auth.uid() = booster_id)
WITH CHECK (auth.uid() = booster_id);

CREATE OR REPLACE FUNCTION public.protect_order_payment_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  is_admin boolean := uid IS NOT NULL AND public.has_role(uid, 'admin'::app_role);
  is_booster boolean := uid IS NOT NULL AND public.has_role(uid, 'booster'::app_role);
BEGIN
  IF uid IS NULL OR is_admin THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.status := 'pending'::order_status;
    NEW.paid_at := NULL;
    NEW.cashback_awarded := 0;
    NEW.cashback_settled := false;
    NEW.booster_id := NULL;
    NEW.booster_payout := 0;
    NEW.progress_pct := 0;
    RETURN NEW;
  END IF;

  -- UPDATE
  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status::text = 'paid' THEN
    RAISE EXCEPTION 'Only the payment webhook can mark orders as paid';
  END IF;
  IF NEW.total_price IS DISTINCT FROM OLD.total_price
     OR NEW.base_price IS DISTINCT FROM OLD.base_price
     OR NEW.member_discount IS DISTINCT FROM OLD.member_discount
     OR NEW.friend_code_discount IS DISTINCT FROM OLD.friend_code_discount
     OR NEW.friend_code_used IS DISTINCT FROM OLD.friend_code_used
     OR NEW.credits_applied IS DISTINCT FROM OLD.credits_applied
     OR NEW.cashback_awarded IS DISTINCT FROM OLD.cashback_awarded
     OR NEW.cashback_settled IS DISTINCT FROM OLD.cashback_settled
     OR NEW.paid_at IS DISTINCT FROM OLD.paid_at
     OR NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.order_number IS DISTINCT FROM OLD.order_number THEN
    RAISE EXCEPTION 'Price/payment fields cannot be modified by clients';
  END IF;

  IF is_booster AND NOT is_admin THEN
    IF NEW.booster_payout IS DISTINCT FROM OLD.booster_payout
       OR NEW.priority IS DISTINCT FROM OLD.priority
       OR NEW.account_username IS DISTINCT FROM OLD.account_username
       OR NEW.account_password IS DISTINCT FROM OLD.account_password
       OR NEW.contact_email IS DISTINCT FROM OLD.contact_email
       OR NEW.discord_handle IS DISTINCT FROM OLD.discord_handle
       OR NEW.from_rank IS DISTINCT FROM OLD.from_rank
       OR NEW.to_rank IS DISTINCT FROM OLD.to_rank
       OR NEW.game IS DISTINCT FROM OLD.game THEN
      RAISE EXCEPTION 'Boosters can only update progress and status fields';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_order_payment_fields ON public.orders;
CREATE TRIGGER protect_order_payment_fields
BEFORE INSERT OR UPDATE ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.protect_order_payment_fields();

-- ============================================================================
-- 3) Hide account_password from boosters/other authenticated users
-- ============================================================================
REVOKE SELECT (account_password), UPDATE (account_password) ON public.orders FROM authenticated, anon;
GRANT  SELECT (account_password), UPDATE (account_password) ON public.orders TO service_role;

-- Order owner & admins can fetch the password through this helper
CREATE OR REPLACE FUNCTION public.get_order_credentials(_order_id uuid)
RETURNS TABLE (account_username text, account_password text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'auth required'; END IF;
  RETURN QUERY
    SELECT o.account_username, o.account_password
    FROM public.orders o
    WHERE o.id = _order_id
      AND (o.user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role));
END;
$$;
REVOKE EXECUTE ON FUNCTION public.get_order_credentials(uuid) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.get_order_credentials(uuid) TO authenticated, service_role;

-- ============================================================================
-- 4) Profiles: protect financial fields from self-update
-- ============================================================================
CREATE OR REPLACE FUNCTION public.protect_profile_financial_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  is_admin boolean := uid IS NOT NULL AND public.has_role(uid, 'admin'::app_role);
BEGIN
  IF uid IS NULL OR is_admin THEN
    RETURN NEW;
  END IF;
  IF NEW.credit_balance              IS DISTINCT FROM OLD.credit_balance
     OR NEW.is_member                IS DISTINCT FROM OLD.is_member
     OR NEW.membership_tier          IS DISTINCT FROM OLD.membership_tier
     OR NEW.member_since             IS DISTINCT FROM OLD.member_since
     OR NEW.member_renews_at         IS DISTINCT FROM OLD.member_renews_at
     OR NEW.priority_boosts_remaining IS DISTINCT FROM OLD.priority_boosts_remaining
     OR NEW.priority_boosts_period_start IS DISTINCT FROM OLD.priority_boosts_period_start
     OR NEW.referral_credits_earned  IS DISTINCT FROM OLD.referral_credits_earned
     OR NEW.referred_by              IS DISTINCT FROM OLD.referred_by
     OR NEW.referred_count           IS DISTINCT FROM OLD.referred_count
     OR NEW.referral_code            IS DISTINCT FROM OLD.referral_code
     OR NEW.email                    IS DISTINCT FROM OLD.email
     OR NEW.user_id                  IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'These profile fields cannot be modified directly';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_profile_financial_fields ON public.profiles;
CREATE TRIGGER protect_profile_financial_fields
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.protect_profile_financial_fields();

-- ============================================================================
-- 5) Validate sender_role on messages
-- ============================================================================
CREATE OR REPLACE FUNCTION public.validate_message_sender_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN
    NEW.sender_role := 'customer';
    NEW.sender_id := NULL;
    RETURN NEW;
  END IF;

  IF NEW.sender_role NOT IN ('customer','booster','admin','support','owner','system') THEN
    RAISE EXCEPTION 'invalid sender_role';
  END IF;
  IF NEW.sender_role = 'system' THEN
    RAISE EXCEPTION 'system messages are server-only';
  END IF;
  IF NEW.sender_role = 'admin'   AND NOT public.has_role(uid, 'admin'::app_role)   THEN RAISE EXCEPTION 'not admin'; END IF;
  IF NEW.sender_role = 'support' AND NOT (public.has_role(uid, 'support'::app_role) OR public.has_role(uid, 'admin'::app_role)) THEN RAISE EXCEPTION 'not support'; END IF;
  IF NEW.sender_role = 'booster' AND NOT (public.has_role(uid, 'booster'::app_role) OR public.has_role(uid, 'admin'::app_role)) THEN RAISE EXCEPTION 'not booster'; END IF;
  IF NEW.sender_role = 'owner'   AND NOT public.has_role(uid, 'owner'::app_role)   THEN RAISE EXCEPTION 'not owner'; END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS validate_order_message_sender_role ON public.order_messages;
CREATE TRIGGER validate_order_message_sender_role
BEFORE INSERT ON public.order_messages
FOR EACH ROW EXECUTE FUNCTION public.validate_message_sender_role();

DROP TRIGGER IF EXISTS validate_support_message_sender_role ON public.support_messages;
CREATE TRIGGER validate_support_message_sender_role
BEFORE INSERT ON public.support_messages
FOR EACH ROW EXECUTE FUNCTION public.validate_message_sender_role();

-- ============================================================================
-- 6) Storage DELETE policy for rank-proofs (file owner only)
-- ============================================================================
DROP POLICY IF EXISTS "Owners can delete own rank-proofs" ON storage.objects;
CREATE POLICY "Owners can delete own rank-proofs"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'rank-proofs' AND owner = auth.uid());
