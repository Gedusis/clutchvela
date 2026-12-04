create table public.order_attachments(
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null references public.orders(id) on delete cascade,
 user_id uuid not null default auth.uid() references auth.users(id),
 filename text not null check(length(filename) between 1 and 200),
 storage_path text not null unique,
 created_at timestamptz not null default now(),
 check(storage_path like order_id::text || '/' || user_id::text || '/%' and storage_path !~ '[.][.]')
);
alter table public.order_attachments enable row level security;
create policy "Order participants read attachments" on public.order_attachments for select to authenticated using(exists(select 1 from public.orders o where o.id=order_id));
create policy "Order participants add attachments" on public.order_attachments for insert to authenticated with check(user_id=auth.uid() and exists(select 1 from public.orders o where o.id=order_id));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('order-attachments','order-attachments',false,10485760,array['image/png','image/jpeg','application/pdf']) on conflict(id) do nothing;
create policy "Order attachment upload" on storage.objects for insert to authenticated with check(bucket_id='order-attachments' and (storage.foldername(name))[2]=auth.uid()::text and exists(select 1 from public.orders o where o.id::text=(storage.foldername(name))[1]));
create policy "Order attachment read" on storage.objects for select to authenticated using(bucket_id='order-attachments' and exists(select 1 from public.order_attachments a where a.storage_path=name));
create policy "Failed attachment cleanup" on storage.objects for delete to authenticated using(bucket_id='order-attachments' and (storage.foldername(name))[2]=auth.uid()::text and not exists(select 1 from public.order_attachments a where a.storage_path=name));
grant select,insert on public.order_attachments to authenticated;
