CREATE OR REPLACE FUNCTION public.ensure_current_owner_code()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  ym text := to_char(now(), 'YYYY-MM');
  existing text;
  fresh text;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(),'owner') THEN RAISE EXCEPTION 'Owner required'; END IF;
  SELECT code INTO existing FROM public.owner_monthly_codes WHERE year_month = ym;
  IF existing IS NOT NULL THEN RETURN existing; END IF;

  fresh := 'OWN-' || upper(substring(md5(random()::text || clock_timestamp()::text || ym), 1, 10));
  INSERT INTO public.owner_monthly_codes (year_month, code, created_by)
  VALUES (ym, fresh, auth.uid())
  ON CONFLICT (year_month) DO UPDATE SET code = public.owner_monthly_codes.code
  RETURNING code INTO fresh;
  RETURN fresh;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.ensure_current_owner_code() FROM anon, public;

-- Redeem owner monthly code
CREATE OR REPLACE FUNCTION public.redeem_owner_monthly_code(_code text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  ym text := to_char(now(), 'YYYY-MM');
  expected text;
  uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  SELECT code INTO expected FROM public.owner_monthly_codes WHERE year_month = ym;
  IF expected IS NULL OR upper(_code) IS DISTINCT FROM upper(expected) THEN
    RAISE EXCEPTION 'Invalid owner code';
  END IF;

  INSERT INTO public.user_roles (user_id, role) VALUES (uid, 'owner'::public.app_role)
  ON CONFLICT DO NOTHING;
  INSERT INTO public.user_roles (user_id, role) VALUES (uid, 'admin'::public.app_role)
  ON CONFLICT DO NOTHING;
  RETURN true;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.redeem_owner_monthly_code(text) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.redeem_owner_monthly_code(text) TO authenticated;


grant execute on function public.ensure_current_owner_code() to authenticated, service_role;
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
  SELECT cost,label INTO _tokens,_reward_label FROM (VALUES
    ('cs2-random-skin',100,'1 random CS2 skin'),
    ('cs2-5-random-skins',250,'5 random CS2 skins'),
    ('cs2-higher-tier-skin',500,'1 higher-tier CS2 skin'),
    ('cs2-premium-skin-100',750,'1 high-tier CS2 skin (up to €100)'),
    ('cs2-knife',1000,'1 random CS2 knife skin'),
    ('val-bp-or-1000vp',100,'Battle Pass or 1000 VP'),
    ('val-skin-choice',250,'1 Valorant skin of your choice'),
    ('val-5000vp',500,'5000 Valorant Points'),
    ('val-new-bundle',750,'1 new Valorant bundle — free'),
    ('val-11000vp-gift',1000,'11,000 VP gift card')
  ) AS catalog(id,cost,label) WHERE id=_reward_id;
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


CREATE OR REPLACE FUNCTION public.protect_profile_financial_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $function$
DECLARE
  uid uuid := auth.uid();
  is_admin boolean := uid IS NOT NULL AND public.has_role(uid, 'admin'::app_role);
BEGIN
  IF current_user = pg_get_userbyid((SELECT relowner FROM pg_class WHERE oid='public.profiles'::regclass)) OR uid IS NULL OR is_admin THEN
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
     OR NEW.stripe_customer_id       IS DISTINCT FROM OLD.stripe_customer_id
     OR NEW.stripe_subscription_id   IS DISTINCT FROM OLD.stripe_subscription_id
     OR NEW.membership_status        IS DISTINCT FROM OLD.membership_status
     OR NEW.membership_cancel_at_period_end IS DISTINCT FROM OLD.membership_cancel_at_period_end
     OR NEW.user_id                  IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'These profile fields cannot be modified directly';
  END IF;
  RETURN NEW;
END;
$function$;

