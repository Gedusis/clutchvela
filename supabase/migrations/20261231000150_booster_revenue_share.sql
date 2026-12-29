CREATE OR REPLACE FUNCTION public.complete_order_with_payout(_order_id uuid)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  o public.orders%ROWTYPE;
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

  IF o.booster_id IS DISTINCT FROM auth.uid() AND NOT has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Not assigned'; END IF;
  IF o.status='completed' THEN RETURN (SELECT net_amount FROM booster_earnings WHERE order_id=o.id); END IF;
  IF o.status NOT IN ('paid','in_progress') THEN RAISE EXCEPTION 'Order not active'; END IF;
  -- Use the EUR order total before processing fees. Preserve an explicit payout
  -- and assign the remainder to the platform so the two amounts always balance.
  net := COALESCE(NULLIF(o.booster_payout, 0), round(o.total_price * 0.60, 2));
  fee := o.total_price - net;

  UPDATE public.orders
     SET status = 'completed', progress_pct = 100, updated_at = now()
   WHERE id = _order_id;

  INSERT INTO public.booster_earnings (booster_id, order_id, gross_amount, platform_fee, net_amount)
  VALUES (o.booster_id, _order_id, o.total_price, fee, net)
  ON CONFLICT (order_id) DO NOTHING;

  INSERT INTO order_status_events(order_id,status,actor_id,actor_role,note) VALUES(o.id,'completed',auth.uid(),'staff','Order completed');
  PERFORM public.award_cashback(_order_id);
  PERFORM public.award_referral_credit(_order_id);

  RETURN net;
END $$;
