ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS closed_at timestamptz;

CREATE POLICY "Admins delete applications"
ON public.booster_applications
FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));