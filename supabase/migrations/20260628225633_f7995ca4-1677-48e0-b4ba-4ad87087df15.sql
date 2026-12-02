
-- Migrate legacy status values and constrain to the new flow.
UPDATE public.token_redemptions SET status = 'requested' WHERE status IN ('pending', '');

ALTER TABLE public.token_redemptions ALTER COLUMN status SET DEFAULT 'requested';

DO $$ BEGIN
  ALTER TABLE public.token_redemptions
    ADD CONSTRAINT token_redemptions_status_check
    CHECK (status IN ('requested','fulfilled','delivered','rejected'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Allow owners (not just admins) to advance status, and broaden read for staff.
DROP POLICY IF EXISTS "Admins update redemptions" ON public.token_redemptions;
CREATE POLICY "Staff update redemptions" ON public.token_redemptions
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'admin'::app_role) OR public.has_role(auth.uid(),'owner'::app_role))
  WITH CHECK (public.has_role(auth.uid(),'admin'::app_role) OR public.has_role(auth.uid(),'owner'::app_role));

DROP POLICY IF EXISTS "Users read own redemptions" ON public.token_redemptions;
CREATE POLICY "Users and staff read redemptions" ON public.token_redemptions
  FOR SELECT TO authenticated USING (
    auth.uid() = user_id
    OR public.has_role(auth.uid(),'admin'::app_role)
    OR public.has_role(auth.uid(),'owner'::app_role)
    OR public.has_role(auth.uid(),'support'::app_role)
  );
