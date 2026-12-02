-- Existing referral and friend codes keep their stored values.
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
  ref_code := 'CV' || upper(substring(md5(NEW.id::text || random()::text), 1, 6));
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
    new_code := 'CV-' || upper(substring(md5(random()::text || clock_timestamp()::text), 1, 6));
    INSERT INTO public.friend_codes (owner_id, code, discount_percent)
    VALUES (_user_id, new_code, 10);
  END LOOP;

  INSERT INTO public.subscription_events (user_id, event_type, amount, notes)
  VALUES (_user_id, 'subscribed', price, 'Membership tier ' || _tier || ' activated');
END;
$$;
