-- 1. Order ETA + progress
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS eta_at timestamptz,
  ADD COLUMN IF NOT EXISTS progress_pct integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS booster_payout numeric NOT NULL DEFAULT 0;

-- Validation trigger for progress_pct (0..100)
CREATE OR REPLACE FUNCTION public.validate_order_progress()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.progress_pct < 0 OR NEW.progress_pct > 100 THEN
    RAISE EXCEPTION 'progress_pct must be between 0 and 100';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_validate_order_progress ON public.orders;
CREATE TRIGGER trg_validate_order_progress
  BEFORE INSERT OR UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.validate_order_progress();

-- 2. Booster earnings ledger
CREATE TABLE IF NOT EXISTS public.booster_earnings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booster_id uuid NOT NULL,
  order_id uuid NOT NULL,
  gross_amount numeric NOT NULL DEFAULT 0,
  platform_fee numeric NOT NULL DEFAULT 0,
  net_amount numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending', -- pending | paid
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz,
  UNIQUE (order_id)
);

ALTER TABLE public.booster_earnings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Boosters view own earnings"
  ON public.booster_earnings FOR SELECT
  TO authenticated
  USING (booster_id = auth.uid());

CREATE POLICY "Admins manage earnings"
  ON public.booster_earnings FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

-- 3. Helper to complete an order and write earnings
CREATE OR REPLACE FUNCTION public.complete_order_with_payout(_order_id uuid)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  o public.orders%ROWTYPE;
  fee_pct numeric := 0.30; -- platform takes 30%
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

  RETURN net;
END $$;