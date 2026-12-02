
-- Referral program: unique codes, tracking, and credit rewards

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS referral_code text UNIQUE,
  ADD COLUMN IF NOT EXISTS referred_by uuid,
  ADD COLUMN IF NOT EXISTS referral_credits_earned numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS referred_count integer NOT NULL DEFAULT 0;

-- Generate referral codes for existing profiles
UPDATE public.profiles
SET referral_code = 'EKB' || upper(substring(md5(user_id::text || random()::text), 1, 6))
WHERE referral_code IS NULL;

-- Referrals tracking table
CREATE TABLE IF NOT EXISTS public.referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id uuid NOT NULL,
  referred_user_id uuid NOT NULL,
  order_id uuid,
  credit_amount numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'signup', -- signup | earned
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Referrer views own referrals"
ON public.referrals FOR SELECT TO authenticated
USING (referrer_id = auth.uid() OR referred_user_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins manage referrals"
ON public.referrals FOR ALL TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Update handle_new_user to generate code + record referral
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  ref_code text;
  ref_input text;
  referrer uuid;
BEGIN
  ref_code := 'EKB' || upper(substring(md5(NEW.id::text || random()::text), 1, 6));
  ref_input := NEW.raw_user_meta_data->>'ref';

  IF ref_input IS NOT NULL AND length(ref_input) > 0 THEN
    SELECT user_id INTO referrer FROM public.profiles
      WHERE upper(referral_code) = upper(ref_input) LIMIT 1;
    IF referrer = NEW.id THEN referrer := NULL; END IF;
  END IF;

  INSERT INTO public.profiles (user_id, email, display_name, referral_code, referred_by)
  VALUES (NEW.id, NEW.email,
          COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
          ref_code, referrer);

  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'customer');

  IF referrer IS NOT NULL THEN
    INSERT INTO public.referrals (referrer_id, referred_user_id, status)
    VALUES (referrer, NEW.id, 'signup');
    UPDATE public.profiles SET referred_count = referred_count + 1 WHERE user_id = referrer;
  END IF;

  RETURN NEW;
END;
$$;

-- Award referral credit (5% of order total) to referrer when referred user's order completes
CREATE OR REPLACE FUNCTION public.award_referral_credit(_order_id uuid)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  o public.orders%ROWTYPE;
  referrer uuid;
  pct numeric := 0.05;
  credit numeric;
BEGIN
  SELECT * INTO o FROM public.orders WHERE id = _order_id;
  IF NOT FOUND OR o.user_id IS NULL THEN RETURN 0; END IF;

  -- Already credited?
  IF EXISTS (SELECT 1 FROM public.referrals WHERE order_id = _order_id AND status = 'earned') THEN
    RETURN 0;
  END IF;

  SELECT referred_by INTO referrer FROM public.profiles WHERE user_id = o.user_id;
  IF referrer IS NULL THEN RETURN 0; END IF;

  credit := round(o.total_price * pct, 2);

  UPDATE public.profiles
    SET credit_balance = credit_balance + credit,
        referral_credits_earned = referral_credits_earned + credit
    WHERE user_id = referrer;

  INSERT INTO public.credit_ledger (user_id, delta, reason, order_id)
  VALUES (referrer, credit, 'referral_earned', _order_id);

  INSERT INTO public.referrals (referrer_id, referred_user_id, order_id, credit_amount, status)
  VALUES (referrer, o.user_id, _order_id, credit, 'earned');

  RETURN credit;
END;
$$;

-- Hook into order completion: extend complete_order_with_payout to also award referral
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

  gross := COALESCE(o.booster_payout, round(o.total_price * (1 - fee_pct), 2));
  fee := round(o.total_price * fee_pct, 2);
  net := gross;

  UPDATE public.orders
     SET status = 'completed', progress_pct = 100, updated_at = now()
   WHERE id = _order_id;

  INSERT INTO public.booster_earnings (booster_id, order_id, gross_amount, platform_fee, net_amount)
  VALUES (o.booster_id, _order_id, o.total_price, fee, net)
  ON CONFLICT (order_id) DO NOTHING;

  PERFORM public.award_referral_credit(_order_id);

  RETURN net;
END $$;
