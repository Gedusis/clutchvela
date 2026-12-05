-- Evidence is private, bounded and immutable after submission. Existing files are retained.
revoke all on public.booster_applications from anon;
grant select,insert,update,delete on public.booster_applications to authenticated;
update storage.buckets set public=false,file_size_limit=5242880,
 allowed_mime_types=array['image/png','image/jpeg'] where id='rank-proofs';

drop policy "Users update own rank proofs" on storage.objects;
drop policy "Owners can delete own rank-proofs" on storage.objects;
create policy "Owners clean up unsubmitted rank proofs" on storage.objects for delete to authenticated
using(bucket_id='rank-proofs' and (storage.foldername(name))[1]=auth.uid()::text
 and not exists(select 1 from public.booster_applications a where a.proof_url=name));

-- Restrictive: cannot be bypassed by another permissive INSERT policy.
create policy "Applications require staff review and owned evidence" on public.booster_applications
as restrictive for insert to authenticated with check(
 coalesce(auth.jwt()->>'is_anonymous','false')<>'true'
 and status='pending' and reviewer_id is null and reviewer_note is null and reviewed_at is null
 and (proof_url is null or (
  proof_url like auth.uid()::text || '/%' and proof_url !~ '[.][.]'
  and exists(select 1 from storage.objects o where o.bucket_id='rank-proofs' and o.name=proof_url)
 ))
);
