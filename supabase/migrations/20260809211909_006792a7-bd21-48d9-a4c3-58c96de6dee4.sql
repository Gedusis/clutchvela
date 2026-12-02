ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS stripe_customer_id text,
  ADD COLUMN IF NOT EXISTS stripe_subscription_id text,
  ADD COLUMN IF NOT EXISTS membership_status text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS membership_cancel_at_period_end boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_profiles_stripe_customer ON public.profiles (stripe_customer_id);
CREATE INDEX IF NOT EXISTS idx_profiles_stripe_subscription ON public.profiles (stripe_subscription_id);

-- protect new financial/billing fields from client-side edits
CREATE OR REPLACE FUNCTION public.protect_profile_financial_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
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

-- link a stripe customer/subscription to a user (server only)
CREATE OR REPLACE FUNCTION public.link_membership_subscription(
  _user_id uuid,
  _customer_id text,
  _subscription_id text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE public.profiles
     SET stripe_customer_id = COALESCE(_customer_id, stripe_customer_id),
         stripe_subscription_id = COALESCE(_subscription_id, stripe_subscription_id)
   WHERE user_id = _user_id;
END;
$function$;

-- renew / extend an active subscription period after a successful invoice
CREATE OR REPLACE FUNCTION public.renew_membership(
  _user_id uuid,
  _tier integer,
  _period_end timestamptz,
  _subscription_id text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  priority_n int;
BEGIN
  IF _user_id IS NULL THEN RAISE EXCEPTION 'user required'; END IF;
  IF _tier NOT IN (1,2,3) THEN RAISE EXCEPTION 'invalid tier'; END IF;
  priority_n := CASE _tier WHEN 1 THEN 1 WHEN 2 THEN 2 ELSE 3 END;

  UPDATE public.profiles
     SET is_member = true,
         membership_tier = _tier,
         membership_status = 'active',
         member_since = COALESCE(member_since, now()),
         member_renews_at = COALESCE(_period_end, now() + interval '30 days'),
         priority_boosts_remaining = priority_n,
         priority_boosts_period_start = date_trunc('month', now()),
         stripe_subscription_id = COALESCE(_subscription_id, stripe_subscription_id)
   WHERE user_id = _user_id;

  INSERT INTO public.subscription_events (user_id, event_type, amount, notes)
  VALUES (_user_id, 'renewed', NULL, 'Subscription period renewed (tier ' || _tier || ')');
END;
$function$;

-- mark subscription as ending at period end (benefits stay until then)
CREATE OR REPLACE FUNCTION public.set_membership_cancel_at_period_end(
  _user_id uuid,
  _cancel boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE public.profiles
     SET membership_cancel_at_period_end = COALESCE(_cancel, false),
         membership_status = CASE WHEN COALESCE(_cancel,false) THEN 'cancelling' ELSE 'active' END
   WHERE user_id = _user_id;

  INSERT INTO public.subscription_events (user_id, event_type, amount, notes)
  VALUES (_user_id,
          CASE WHEN COALESCE(_cancel,false) THEN 'cancel_scheduled' ELSE 'cancel_reverted' END,
          0,
          CASE WHEN COALESCE(_cancel,false)
               THEN 'Membership will end at the current period end'
               ELSE 'Cancellation reverted, membership continues' END);
END;
$function$;

-- end membership: subscription deleted, unpaid, or payment failed past retries
CREATE OR REPLACE FUNCTION public.expire_membership(
  _user_id uuid,
  _status text DEFAULT 'cancelled',
  _note text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE public.profiles
     SET is_member = false,
         membership_tier = 0,
         membership_status = COALESCE(_status, 'cancelled'),
         membership_cancel_at_period_end = false,
         member_renews_at = NULL,
         priority_boosts_remaining = 0,
         stripe_subscription_id = NULL
   WHERE user_id = _user_id;

  INSERT INTO public.subscription_events (user_id, event_type, amount, notes)
  VALUES (_user_id, COALESCE(_status,'cancelled'), 0, COALESCE(_note, 'Membership ended'));
END;
$function$;

-- flag payment problems without immediately revoking (Stripe retries)
CREATE OR REPLACE FUNCTION public.mark_membership_past_due(_user_id uuid, _note text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE public.profiles
     SET membership_status = 'past_due'
   WHERE user_id = _user_id;

  INSERT INTO public.subscription_events (user_id, event_type, amount, notes)
  VALUES (_user_id, 'payment_failed', 0, COALESCE(_note, 'Recurring payment failed'));
END;
$function$;