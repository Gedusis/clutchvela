-- ============================================================
-- 1. ADMIN INVITE CODES
-- ============================================================
CREATE TABLE public.admin_invite_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  redeemed_at TIMESTAMPTZ,
  redeemed_by UUID,
  expires_at TIMESTAMPTZ,
  note TEXT
);

ALTER TABLE public.admin_invite_codes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage invite codes"
  ON public.admin_invite_codes FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

-- Seed a bootstrap code so the project owner can self-promote.
INSERT INTO public.admin_invite_codes (code, note)
VALUES ('EKB-OWNER-2026', 'Initial bootstrap code — share with project owner');

-- Redeem function: any authenticated user may call; assigns admin role on success.
CREATE OR REPLACE FUNCTION public.redeem_admin_code(_code TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  rec public.admin_invite_codes%ROWTYPE;
  uid UUID := auth.uid();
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

  INSERT INTO public.user_roles (user_id, role)
  VALUES (uid, 'admin'::app_role)
  ON CONFLICT DO NOTHING;

  RETURN TRUE;
END $$;

-- ============================================================
-- 2. BOOSTER APPLICATIONS
-- ============================================================
CREATE TYPE public.booster_application_status AS ENUM ('pending','approved','rejected');

CREATE TABLE public.booster_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  display_name TEXT NOT NULL,
  peak_rank TEXT NOT NULL,
  main_games TEXT[] NOT NULL DEFAULT '{}',
  languages TEXT[] NOT NULL DEFAULT '{}',
  pitch TEXT NOT NULL,
  proof_url TEXT,
  status public.booster_application_status NOT NULL DEFAULT 'pending',
  reviewer_id UUID,
  reviewer_note TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_booster_applications_status ON public.booster_applications(status);
CREATE INDEX idx_booster_applications_user ON public.booster_applications(user_id);

ALTER TABLE public.booster_applications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own application"
  ON public.booster_applications FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users insert own application"
  ON public.booster_applications FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admins update applications"
  ON public.booster_applications FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER trg_booster_applications_updated
BEFORE UPDATE ON public.booster_applications
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Approve function: grants booster role + creates verified profile in one step.
CREATE OR REPLACE FUNCTION public.approve_booster_application(_application_id UUID, _note TEXT DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  app public.booster_applications%ROWTYPE;
  uid UUID := auth.uid();
BEGIN
  IF NOT public.has_role(uid, 'admin'::app_role) THEN
    RAISE EXCEPTION 'admin only';
  END IF;

  SELECT * INTO app FROM public.booster_applications WHERE id = _application_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'application not found'; END IF;
  IF app.status <> 'pending' THEN RAISE EXCEPTION 'already reviewed'; END IF;

  UPDATE public.booster_applications
     SET status = 'approved', reviewer_id = uid, reviewer_note = _note, reviewed_at = now()
   WHERE id = _application_id;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (app.user_id, 'booster'::app_role)
  ON CONFLICT DO NOTHING;

  INSERT INTO public.booster_profiles
    (user_id, display_name, peak_rank, main_games, languages, is_verified, verified_at, is_active)
  VALUES
    (app.user_id, app.display_name, app.peak_rank, app.main_games, app.languages, true, now(), true)
  ON CONFLICT DO NOTHING;
END $$;

CREATE OR REPLACE FUNCTION public.reject_booster_application(_application_id UUID, _note TEXT DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'admin only';
  END IF;
  UPDATE public.booster_applications
     SET status = 'rejected', reviewer_id = auth.uid(), reviewer_note = _note, reviewed_at = now()
   WHERE id = _application_id AND status = 'pending';
END $$;

-- ============================================================
-- 3. RANK PROOF STORAGE BUCKET
-- ============================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('rank-proofs', 'rank-proofs', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Users upload own rank proofs"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'rank-proofs' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users view own rank proofs"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'rank-proofs' AND (auth.uid()::text = (storage.foldername(name))[1] OR public.has_role(auth.uid(), 'admin'::app_role)));

CREATE POLICY "Users update own rank proofs"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'rank-proofs' AND auth.uid()::text = (storage.foldername(name))[1]);
