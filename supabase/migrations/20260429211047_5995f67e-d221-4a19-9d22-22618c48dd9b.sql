-- 1. Add verification columns to booster_profiles
ALTER TABLE public.booster_profiles
  ADD COLUMN IF NOT EXISTS is_verified boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS verified_at timestamp with time zone;

-- 2. Trigger: only admins can change verification fields
CREATE OR REPLACE FUNCTION public.guard_booster_verification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (NEW.is_verified IS DISTINCT FROM OLD.is_verified
      OR NEW.verified_at IS DISTINCT FROM OLD.verified_at)
     AND NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Only admins can change verification status';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS booster_verification_guard ON public.booster_profiles;
CREATE TRIGGER booster_verification_guard
BEFORE UPDATE ON public.booster_profiles
FOR EACH ROW EXECUTE FUNCTION public.guard_booster_verification();

-- 3. Replace claim_order so only VERIFIED boosters can claim
DROP FUNCTION IF EXISTS public.claim_order(uuid);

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
         status = CASE WHEN status = 'pending' THEN 'paid'::order_status ELSE status END,
         updated_at = now()
   WHERE id = _order_id
     AND booster_id IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order is no longer available';
  END IF;

  INSERT INTO public.order_status_events (order_id, status, actor_id, actor_role, note)
  VALUES (_order_id, 'claimed', _uid, 'booster', 'Booster claimed the order');
END;
$$;