-- Guest checkout identities must register before using the coaching upload service.
create policy "Registered clip uploaders" on public.coaching_clips as restrictive
for insert to authenticated with check(coalesce(auth.jwt()->>'is_anonymous','false')<>'true');

create policy "Registered session requesters" on public.coaching_sessions as restrictive
for insert to authenticated with check(coalesce(auth.jwt()->>'is_anonymous','false')<>'true');

create policy "Registered coaching storage uploaders" on storage.objects as restrictive
for insert to authenticated with check(bucket_id<>'coaching-clips' or coalesce(auth.jwt()->>'is_anonymous','false')<>'true');
