create table public.coaching_clips (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 title text not null check(length(title) between 1 and 120),
 game text not null check(game in ('valorant','cs2')),
 storage_path text not null unique,
 created_at timestamptz not null default now(),
 check(storage_path like user_id::text || '/%' and storage_path !~ '[.][.]')
);
alter table public.coaching_clips enable row level security;
create policy "Clip participants read" on public.coaching_clips for select to authenticated using (
 user_id=auth.uid() or public.has_role(auth.uid(),'admin') or public.has_role(auth.uid(),'support')
);
create policy "Customers submit their clips" on public.coaching_clips for insert to authenticated with check(user_id=auth.uid());
create table public.coaching_notes (
 id uuid primary key default gen_random_uuid(),
 clip_id uuid not null references public.coaching_clips(id) on delete cascade,
 sender_id uuid not null default auth.uid() references auth.users(id),
 at_seconds numeric not null check(at_seconds>=0 and at_seconds<=7200),
 message text not null check(length(trim(message)) between 1 and 1000),
 created_at timestamptz not null default now()
);
alter table public.coaching_notes enable row level security;
create policy "Clip participants read notes" on public.coaching_notes for select to authenticated using (
 exists(select 1 from public.coaching_clips c where c.id=clip_id)
);
create policy "Clip participants add notes" on public.coaching_notes for insert to authenticated with check (
 sender_id=auth.uid() and exists(select 1 from public.coaching_clips c where c.id=clip_id)
);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('coaching-clips','coaching-clips',false,52428800,array['video/mp4','video/webm','video/quicktime'])
on conflict(id) do nothing;
create policy "Private coaching clip upload" on storage.objects for insert to authenticated with check(
 bucket_id='coaching-clips' and (storage.foldername(name))[1]=auth.uid()::text
);
create policy "Private coaching clip read" on storage.objects for select to authenticated using(
 bucket_id='coaching-clips' and ((storage.foldername(name))[1]=auth.uid()::text or public.has_role(auth.uid(),'admin') or public.has_role(auth.uid(),'support'))
);
create policy "Clean up own failed upload" on storage.objects for delete to authenticated using(
 bucket_id='coaching-clips' and (storage.foldername(name))[1]=auth.uid()::text
 and not exists(select 1 from public.coaching_clips c where c.storage_path=name)
);
grant select,insert on public.coaching_clips,public.coaching_notes to authenticated;
