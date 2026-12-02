
-- Allow customers to close their own support threads
CREATE POLICY "Users close own thread"
  ON public.support_threads FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid() AND status IN ('open','closed'));

-- Allow staff (admin/owner/support) to delete threads
CREATE POLICY "Staff delete threads"
  ON public.support_threads FOR DELETE
  USING (
    has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'owner'::app_role)
    OR has_role(auth.uid(), 'support'::app_role)
  );

-- Allow staff to delete messages
CREATE POLICY "Staff delete messages"
  ON public.support_messages FOR DELETE
  USING (
    has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'owner'::app_role)
    OR has_role(auth.uid(), 'support'::app_role)
  );

-- Cascade message deletes when thread is deleted, so a single thread delete cleans up
ALTER TABLE public.support_messages
  DROP CONSTRAINT IF EXISTS support_messages_thread_id_fkey;
ALTER TABLE public.support_messages
  ADD CONSTRAINT support_messages_thread_id_fkey
  FOREIGN KEY (thread_id) REFERENCES public.support_threads(id) ON DELETE CASCADE;
