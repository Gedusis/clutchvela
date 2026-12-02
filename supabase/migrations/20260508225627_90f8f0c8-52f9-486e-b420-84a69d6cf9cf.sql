
-- Owner monthly codes
CREATE TABLE IF NOT EXISTS public.owner_monthly_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  year_month text NOT NULL UNIQUE,
  code text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid
);
ALTER TABLE public.owner_monthly_codes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners view monthly codes"
  ON public.owner_monthly_codes FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'owner'::public.app_role));

CREATE POLICY "Owners manage monthly codes"
  ON public.owner_monthly_codes FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'owner'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'owner'::public.app_role));

-- Invite code target role
ALTER TABLE public.admin_invite_codes
  ADD COLUMN IF NOT EXISTS target_role text NOT NULL DEFAULT 'admin';

-- Get-or-create current month's owner code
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
  IF expected IS NULL OR upper(_code) <> upper(expected) THEN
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

-- Generic invite-code redeemer (replaces previous admin-only version)
CREATE OR REPLACE FUNCTION public.redeem_admin_code(_code text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  rec public.admin_invite_codes%ROWTYPE;
  uid uuid := auth.uid();
  role_text text;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;

  SELECT * INTO rec FROM public.admin_invite_codes
   WHERE upper(code) = upper(_code) FOR UPDATE;

  IF NOT FOUND THEN RAISE EXCEPTION 'Invalid code'; END IF;
  IF rec.redeemed_at IS NOT NULL THEN RAISE EXCEPTION 'Code already used'; END IF;
  IF rec.expires_at IS NOT NULL AND rec.expires_at < now() THEN
    RAISE EXCEPTION 'Code expired';
  END IF;

  UPDATE public.admin_invite_codes
     SET redeemed_at = now(), redeemed_by = uid
   WHERE id = rec.id;

  role_text := COALESCE(rec.target_role, 'admin');
  IF role_text NOT IN ('admin','support','owner') THEN
    RAISE EXCEPTION 'Invalid role on code';
  END IF;

  EXECUTE format(
    'INSERT INTO public.user_roles (user_id, role) VALUES ($1, %L::public.app_role) ON CONFLICT DO NOTHING',
    role_text
  ) USING uid;

  RETURN true;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.redeem_admin_code(text) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.redeem_admin_code(text) TO authenticated;

-- Owner-create invite code
CREATE OR REPLACE FUNCTION public.create_invite_code(_target_role text, _expires_at timestamptz, _note text DEFAULT NULL)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  new_code text;
BEGIN
  IF NOT public.has_role(uid, 'owner'::public.app_role) THEN
    RAISE EXCEPTION 'Only owners can create invite codes';
  END IF;
  IF _target_role NOT IN ('admin','support','owner') THEN
    RAISE EXCEPTION 'Invalid target role';
  END IF;

  new_code := upper(_target_role) || '-' || upper(substring(md5(random()::text || clock_timestamp()::text), 1, 8));
  INSERT INTO public.admin_invite_codes (code, expires_at, note, created_by, target_role)
  VALUES (new_code, _expires_at, _note, uid, _target_role);
  RETURN new_code;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.create_invite_code(text, timestamptz, text) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.create_invite_code(text, timestamptz, text) TO authenticated;

-- Support / owner can access support tickets
DROP POLICY IF EXISTS "Support views threads" ON public.support_threads;
CREATE POLICY "Support views threads"
  ON public.support_threads FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'support'::public.app_role) OR public.has_role(auth.uid(), 'owner'::public.app_role));

DROP POLICY IF EXISTS "Support updates threads" ON public.support_threads;
CREATE POLICY "Support updates threads"
  ON public.support_threads FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'support'::public.app_role) OR public.has_role(auth.uid(), 'owner'::public.app_role));

DROP POLICY IF EXISTS "Support views messages" ON public.support_messages;
CREATE POLICY "Support views messages"
  ON public.support_messages FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'support'::public.app_role) OR public.has_role(auth.uid(), 'owner'::public.app_role));

DROP POLICY IF EXISTS "Support sends messages" ON public.support_messages;
CREATE POLICY "Support sends messages"
  ON public.support_messages FOR INSERT TO authenticated
  WITH CHECK (sender_id = auth.uid()
              AND (public.has_role(auth.uid(), 'support'::public.app_role)
                   OR public.has_role(auth.uid(), 'owner'::public.app_role)));
