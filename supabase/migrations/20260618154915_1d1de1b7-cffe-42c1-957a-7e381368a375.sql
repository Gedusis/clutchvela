
-- 1. Token balance on profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS token_balance numeric(12,2) NOT NULL DEFAULT 0;

-- 2. Update financial-fields trigger to also protect token_balance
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
     OR NEW.token_balance            IS DISTINCT FROM OLD.token_balance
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

-- 3. Token ledger
CREATE TABLE IF NOT EXISTS public.token_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  delta numeric(12,2) NOT NULL,
  reason text NOT NULL,
  order_id uuid,
  redemption_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.token_ledger TO authenticated;
GRANT ALL ON public.token_ledger TO service_role;
ALTER TABLE public.token_ledger ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users read own token ledger" ON public.token_ledger;
CREATE POLICY "Users read own token ledger" ON public.token_ledger
  FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.has_role(auth.uid(),'admin'::app_role));

-- 4. Token redemptions
CREATE TABLE IF NOT EXISTS public.token_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reward_id text NOT NULL,
  reward_label text NOT NULL,
  tokens_spent numeric(12,2) NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  delivery_info jsonb NOT NULL DEFAULT '{}'::jsonb,
  admin_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.token_redemptions TO authenticated;
GRANT ALL ON public.token_redemptions TO service_role;
ALTER TABLE public.token_redemptions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users read own redemptions" ON public.token_redemptions;
CREATE POLICY "Users read own redemptions" ON public.token_redemptions
  FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.has_role(auth.uid(),'admin'::app_role));
DROP POLICY IF EXISTS "Admins update redemptions" ON public.token_redemptions;
CREATE POLICY "Admins update redemptions" ON public.token_redemptions
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin'::app_role));

CREATE TRIGGER token_redemptions_set_updated_at
  BEFORE UPDATE ON public.token_redemptions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 5. Award tokens (called from Stripe webhook only)
CREATE OR REPLACE FUNCTION public.award_tokens(_user_id uuid, _amount_eur numeric, _order_id uuid, _reason text)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  tokens numeric;
BEGIN
  IF _user_id IS NULL OR _amount_eur IS NULL OR _amount_eur <= 0 THEN RETURN 0; END IF;
  tokens := round(_amount_eur * 0.10, 2);
  UPDATE public.profiles SET token_balance = token_balance + tokens WHERE user_id = _user_id;
  INSERT INTO public.token_ledger (user_id, delta, reason, order_id)
  VALUES (_user_id, tokens, COALESCE(_reason,'earned'), _order_id);
  RETURN tokens;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.award_tokens(uuid,numeric,uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.award_tokens(uuid,numeric,uuid,text) TO service_role;

-- 6. Redeem a reward (user-initiated)
CREATE OR REPLACE FUNCTION public.redeem_tokens(
  _reward_id text,
  _reward_label text,
  _tokens numeric,
  _delivery_info jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  bal numeric;
  new_id uuid;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'auth required'; END IF;
  IF _tokens IS NULL OR _tokens <= 0 THEN RAISE EXCEPTION 'invalid amount'; END IF;
  SELECT token_balance INTO bal FROM public.profiles WHERE user_id = uid FOR UPDATE;
  IF bal IS NULL OR bal < _tokens THEN RAISE EXCEPTION 'insufficient tokens'; END IF;

  UPDATE public.profiles SET token_balance = token_balance - _tokens WHERE user_id = uid;

  INSERT INTO public.token_redemptions (user_id, reward_id, reward_label, tokens_spent, delivery_info)
  VALUES (uid, _reward_id, _reward_label, _tokens, COALESCE(_delivery_info,'{}'::jsonb))
  RETURNING id INTO new_id;

  INSERT INTO public.token_ledger (user_id, delta, reason, redemption_id)
  VALUES (uid, -_tokens, 'reward_redeemed', new_id);

  RETURN new_id;
END;
$$;
GRANT EXECUTE ON FUNCTION public.redeem_tokens(text,text,numeric,jsonb) TO authenticated;

-- 7. Allow the assigned booster to read order credentials
CREATE OR REPLACE FUNCTION public.get_order_credentials(_order_id uuid)
RETURNS TABLE(account_username text, account_password text)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'auth required'; END IF;
  RETURN QUERY
    SELECT o.account_username, o.account_password
    FROM public.orders o
    WHERE o.id = _order_id
      AND (
        o.user_id = auth.uid()
        OR public.has_role(auth.uid(), 'admin'::app_role)
        OR (o.booster_id = auth.uid() AND o.mode = 'solo')
      );
END;
$$;
