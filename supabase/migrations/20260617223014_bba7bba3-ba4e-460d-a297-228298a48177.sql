
ALTER TABLE public.support_threads
  ADD COLUMN IF NOT EXISTS ticket_type text NOT NULL DEFAULT 'support'
  CHECK (ticket_type IN ('support','contact'));

ALTER TABLE public.support_threads
  ADD COLUMN IF NOT EXISTS guest_name text,
  ADD COLUMN IF NOT EXISTS guest_email text;

ALTER TABLE public.support_threads ALTER COLUMN user_id DROP NOT NULL;

GRANT INSERT ON public.support_threads TO anon;
GRANT INSERT ON public.support_messages TO anon;

DROP POLICY IF EXISTS "anon can create contact tickets" ON public.support_threads;
CREATE POLICY "anon can create contact tickets"
ON public.support_threads
FOR INSERT
TO anon
WITH CHECK (ticket_type = 'contact' AND user_id IS NULL);

DROP POLICY IF EXISTS "anon can post first contact message" ON public.support_messages;
CREATE POLICY "anon can post first contact message"
ON public.support_messages
FOR INSERT
TO anon
WITH CHECK (
  sender_role = 'customer'
  AND EXISTS (
    SELECT 1 FROM public.support_threads t
    WHERE t.id = thread_id AND t.ticket_type = 'contact' AND t.user_id IS NULL
  )
);
