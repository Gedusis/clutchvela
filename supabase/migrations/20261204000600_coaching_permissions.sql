revoke all on public.coaching_clips,public.coaching_notes,public.order_attachments,public.coaching_sessions from anon,authenticated;
grant select,insert on public.coaching_clips,public.coaching_notes,public.order_attachments,public.coaching_sessions to authenticated;
grant update(publication_consent) on public.coaching_clips to authenticated;
grant update(status,coach_id) on public.coaching_sessions to authenticated;
drop policy "Failed attachment cleanup" on storage.objects;
create policy "Failed attachment cleanup" on storage.objects for delete to authenticated using(
 bucket_id='order-attachments' and (storage.foldername(name))[2]=auth.uid()::text
 and exists(select 1 from public.orders o where o.id::text=(storage.foldername(name))[1])
 and not exists(select 1 from public.order_attachments a where a.storage_path=name)
);
