ALTER TABLE public.token_redemptions DROP CONSTRAINT IF EXISTS token_redemptions_status_check;
ALTER TABLE public.token_redemptions ADD CONSTRAINT token_redemptions_status_check
  CHECK (status = ANY (ARRAY['requested'::text, 'awaiting_customer'::text, 'fulfilled'::text, 'delivered'::text, 'rejected'::text]));