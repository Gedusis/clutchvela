
-- 1. BOOSTER PROFILES (public)
CREATE TABLE public.booster_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  avatar_url TEXT,
  bio TEXT,
  languages TEXT[] NOT NULL DEFAULT '{}',
  main_games TEXT[] NOT NULL DEFAULT '{}',
  peak_rank TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.booster_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active boosters"
ON public.booster_profiles FOR SELECT
USING (is_active = true OR has_role(auth.uid(), 'admin'));

CREATE POLICY "Boosters edit own profile"
ON public.booster_profiles FOR UPDATE
TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Boosters insert own profile"
ON public.booster_profiles FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid() AND has_role(auth.uid(), 'booster'));

CREATE POLICY "Admins manage booster profiles"
ON public.booster_profiles FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'admin'))
WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE TRIGGER booster_profiles_updated
BEFORE UPDATE ON public.booster_profiles
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 2. REVIEWS
CREATE TABLE public.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL UNIQUE,
  user_id UUID NOT NULL,
  booster_id UUID,
  rating INTEGER NOT NULL,
  comment TEXT,
  display_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

-- Use trigger (not CHECK) for clarity & consistency with project rules
CREATE OR REPLACE FUNCTION public.validate_review()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.rating < 1 OR NEW.rating > 5 THEN
    RAISE EXCEPTION 'rating must be between 1 and 5';
  END IF;
  IF NEW.comment IS NOT NULL AND length(NEW.comment) > 1000 THEN
    RAISE EXCEPTION 'comment too long';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER reviews_validate
BEFORE INSERT OR UPDATE ON public.reviews
FOR EACH ROW EXECUTE FUNCTION public.validate_review();

CREATE POLICY "Anyone can view reviews"
ON public.reviews FOR SELECT USING (true);

CREATE POLICY "Customers post review for own completed order"
ON public.reviews FOR INSERT
TO authenticated
WITH CHECK (
  user_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id = order_id
      AND o.user_id = auth.uid()
      AND o.status = 'completed'
  )
);

CREATE POLICY "Admins manage reviews"
ON public.reviews FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'admin'))
WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE INDEX idx_reviews_booster ON public.reviews(booster_id);
CREATE INDEX idx_reviews_created ON public.reviews(created_at DESC);

-- 3. SUPPORT CHAT (site-wide)
CREATE TABLE public.support_threads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  guest_email TEXT,
  subject TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.support_threads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own threads"
ON public.support_threads FOR SELECT
TO authenticated
USING (user_id = auth.uid() OR has_role(auth.uid(), 'admin'));

CREATE POLICY "Users create own thread"
ON public.support_threads FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admins update threads"
ON public.support_threads FOR UPDATE
TO authenticated
USING (has_role(auth.uid(), 'admin'));

CREATE TABLE public.support_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id UUID NOT NULL,
  sender_id UUID,
  sender_role TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Participants view thread messages"
ON public.support_messages FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.support_threads t
    WHERE t.id = thread_id
      AND (t.user_id = auth.uid() OR has_role(auth.uid(), 'admin'))
  )
);

CREATE POLICY "Participants send messages"
ON public.support_messages FOR INSERT
TO authenticated
WITH CHECK (
  sender_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.support_threads t
    WHERE t.id = thread_id
      AND (t.user_id = auth.uid() OR has_role(auth.uid(), 'admin'))
  )
);

CREATE INDEX idx_support_messages_thread ON public.support_messages(thread_id, created_at);

-- bump thread last_message_at on new message
CREATE OR REPLACE FUNCTION public.bump_support_thread()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  UPDATE public.support_threads
  SET last_message_at = now(), status = 'open'
  WHERE id = NEW.thread_id;
  RETURN NEW;
END $$;
CREATE TRIGGER support_messages_bump
AFTER INSERT ON public.support_messages
FOR EACH ROW EXECUTE FUNCTION public.bump_support_thread();

-- 4. ORDER STATUS TIMELINE
CREATE TABLE public.order_status_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL,
  status TEXT NOT NULL,
  note TEXT,
  actor_id UUID,
  actor_role TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.order_status_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Order participants view events"
ON public.order_status_events FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id = order_id
      AND (o.user_id = auth.uid() OR o.booster_id = auth.uid() OR has_role(auth.uid(), 'admin'))
  )
);

CREATE POLICY "Boosters/admins add events"
ON public.order_status_events FOR INSERT
TO authenticated
WITH CHECK (
  actor_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id = order_id
      AND (o.booster_id = auth.uid() OR has_role(auth.uid(), 'admin'))
  )
);

CREATE INDEX idx_status_events_order ON public.order_status_events(order_id, created_at);

-- 5. CLAIM / RELEASE ORDER RPCs (boosters self-assign)
CREATE OR REPLACE FUNCTION public.claim_order(_order_id UUID)
RETURNS public.orders
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid UUID := auth.uid();
  o public.orders%ROWTYPE;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'auth required'; END IF;
  IF NOT (public.has_role(uid, 'booster') OR public.has_role(uid, 'admin')) THEN
    RAISE EXCEPTION 'must be a booster';
  END IF;

  SELECT * INTO o FROM public.orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'order not found'; END IF;
  IF o.booster_id IS NOT NULL THEN RAISE EXCEPTION 'order already claimed'; END IF;
  IF o.status NOT IN ('paid','pending') THEN RAISE EXCEPTION 'order not claimable'; END IF;

  UPDATE public.orders
  SET booster_id = uid, status = 'in_progress', updated_at = now()
  WHERE id = _order_id
  RETURNING * INTO o;

  INSERT INTO public.order_status_events (order_id, status, note, actor_id, actor_role)
  VALUES (_order_id, 'in_progress', 'Booster claimed the order', uid, 'booster');

  RETURN o;
END $$;

CREATE OR REPLACE FUNCTION public.release_order(_order_id UUID)
RETURNS public.orders
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid UUID := auth.uid();
  o public.orders%ROWTYPE;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'auth required'; END IF;
  SELECT * INTO o FROM public.orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'order not found'; END IF;
  IF NOT (o.booster_id = uid OR public.has_role(uid, 'admin')) THEN
    RAISE EXCEPTION 'not allowed';
  END IF;

  UPDATE public.orders
  SET booster_id = NULL, status = 'paid', updated_at = now()
  WHERE id = _order_id
  RETURNING * INTO o;

  INSERT INTO public.order_status_events (order_id, status, note, actor_id, actor_role)
  VALUES (_order_id, 'paid', 'Order released back to queue', uid, COALESCE((SELECT 'admin' WHERE public.has_role(uid,'admin')), 'booster'));

  RETURN o;
END $$;

-- 6. Public stats view (for landing-page counters)
CREATE OR REPLACE VIEW public.public_stats AS
SELECT
  (SELECT count(*) FROM public.orders WHERE status IN ('completed','in_progress','paid')) AS orders_total,
  (SELECT count(*) FROM public.orders WHERE status = 'completed') AS orders_completed,
  (SELECT count(*) FROM public.booster_profiles WHERE is_active = true) AS active_boosters,
  (SELECT COALESCE(round(avg(rating)::numeric, 2), 4.8) FROM public.reviews) AS avg_rating,
  (SELECT count(*) FROM public.reviews) AS reviews_count;
GRANT SELECT ON public.public_stats TO anon, authenticated;
