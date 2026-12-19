begin;
create table public.account_listings (
 id uuid primary key default gen_random_uuid(),
 slug text unique not null check(slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug)<=90),
 title text not null check(length(trim(title)) between 1 and 120),
 game text not null default 'valorant' check(game='valorant'),
 region text, rank text, peak_rank text, peak_rr integer check(peak_rr>=0), last_act_rank text,
 level integer check(level>0), agents_owned integer check(agents_owned>=0), skins_count integer check(skins_count>=0),
 vp_balance integer check(vp_balance>=0),rp_balance integer check(rp_balance>=0),
 price_cents integer not null check(price_cents>0), currency text not null default 'eur' check(currency='eur'),
 status text not null default 'draft' check(status in ('draft','available','reserved','sold','hidden')),
 highlights text[] not null default '{}',description text not null default '',
 email_access_included boolean not null default false,warranty_days integer check(warranty_days>0),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),sold_at timestamptz,
 check(status not in ('available','reserved') or (nullif(trim(region),'') is not null and nullif(trim(rank),'') is not null and level is not null))
);
create table public.account_listing_images (
 listing_id uuid references public.account_listings on delete cascade,
 storage_path text primary key check(storage_path ~ '^[a-f0-9-]{36}/[a-f0-9-]{36}\.webp$' and split_part(storage_path,'/',1)=listing_id::text),
 sort_order integer not null check(sort_order>=0),alt text not null check(length(trim(alt))>0),is_cover boolean not null default false,
 unique(listing_id,sort_order)
);
create unique index listing_cover on public.account_listing_images(listing_id) where is_cover;
create table public.account_listing_skins (
 listing_id uuid references public.account_listings on delete cascade,
 name text check(length(trim(name))>0),weapon text,collection text,
 tier text check(tier in ('select','standard','deluxe','premium','ultra','exclusive')),is_featured boolean not null default false,
 primary key(listing_id,name)
);
do $$ declare tbl text;
begin
 foreach tbl in array array['account_listings','account_listing_images','account_listing_skins'] loop
 execute format('alter table public.%I enable row level security',tbl);
 execute format('revoke all on public.%I from public,anon,authenticated',tbl);
 execute format('grant select,insert,update,delete on public.%I to authenticated',tbl);
 execute format('create policy catalog_admin on public.%I for all to authenticated using(public.has_role(auth.uid(),''admin'')) with check(public.has_role(auth.uid(),''admin''))',tbl);
 end loop;
end $$;

-- Only these fields leave the admin boundary. Sold records keep routing and price only.
create view public.account_listings_public with (security_barrier=true,security_invoker=false) as
 select a.slug,a.status,a.price_cents,a.currency,a.game,a.created_at,
 case when a.status!='sold' then jsonb_build_object(
 'title',a.title,'region',a.region,'rank',a.rank,'peak_rank',a.peak_rank,'peak_rr',a.peak_rr,'last_act_rank',a.last_act_rank,
 'level',a.level,'agents_owned',a.agents_owned,'skins_count',a.skins_count,'vp_balance',a.vp_balance,'rp_balance',a.rp_balance,
 'highlights',a.highlights,'description',a.description,'email_access_included',a.email_access_included,'warranty_days',a.warranty_days,
 'images',coalesce((select jsonb_agg(to_jsonb(i)-'listing_id' order by sort_order) from account_listing_images i where listing_id=a.id),'[]'),
 'skins',coalesce((select jsonb_agg(to_jsonb(s)-'listing_id' order by is_featured desc,name) from account_listing_skins s where listing_id=a.id),'[]'))
 end as details from public.account_listings a where status in ('available','reserved','sold');
revoke all on public.account_listings_public from public,anon,authenticated;
grant select on public.account_listings_public to anon,authenticated;

-- Private bucket with anonymous SELECT only for attached, live photos. Never expose a permanent public URL.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('account-photos','account-photos',false,5242880,array['image/webp']);
create function public.catalog_photo_visible(path text) returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select exists(select from account_listing_images i join account_listings a on i.listing_id=a.id
   where i.storage_path=path and a.status in ('available','reserved'))
$$;
create policy catalog_photo_read on storage.objects for select to anon,authenticated
 using(bucket_id='account-photos' and public.catalog_photo_visible(name));
create policy catalog_photo_admin on storage.objects for all to authenticated
 using(bucket_id='account-photos' and public.has_role(auth.uid(),'admin'))
 with check(bucket_id='account-photos' and public.has_role(auth.uid(),'admin') and name ~ '^[a-f0-9-]{36}/[a-f0-9-]{36}\.webp$');

-- Replace a whole draft atomically. Reject stale edits so an old form cannot relist a sold account.
create function public.save_account_listing(payload jsonb) returns void language plpgsql security invoker set search_path=public,pg_temp as $$
declare a account_listings%rowtype; prior account_listings%rowtype;
begin
 if auth.uid() is null or not public.has_role(auth.uid(),'admin') then raise exception 'Forbidden' using errcode='42501'; end if;
 a:=jsonb_populate_record(null::account_listings,payload);
 select * into prior from account_listings where id=a.id for update;
 if prior.updated_at is distinct from a.updated_at then raise exception 'Refresh listing'; end if;
 a.created_at:=coalesce(prior.created_at,now()); a.updated_at:=now();
 a.sold_at:=case when a.status='sold' then coalesce(prior.sold_at,now()) end;
 if prior.id is null then insert into account_listings select a.*;
 else
 update account_listings set (slug,title,region,rank,peak_rank,peak_rr,last_act_rank,level,agents_owned,skins_count,vp_balance,rp_balance,price_cents,status,highlights,description,email_access_included,warranty_days,updated_at,sold_at)=
 (a.slug,a.title,a.region,a.rank,a.peak_rank,a.peak_rr,a.last_act_rank,a.level,a.agents_owned,a.skins_count,a.vp_balance,a.rp_balance,a.price_cents,a.status,a.highlights,a.description,a.email_access_included,a.warranty_days,a.updated_at,a.sold_at) where id=a.id;
 end if;
 delete from account_listing_images where listing_id=a.id;
 insert into account_listing_images select a.id,x.storage_path,x.sort_order,x.alt,x.is_cover
 from jsonb_to_recordset(payload->'images') x(storage_path text,sort_order int,alt text,is_cover boolean);
 if a.status in ('available','reserved') and not exists(select from account_listing_images where listing_id=a.id and is_cover)
 then raise exception 'Missing cover'; end if;
 delete from account_listing_skins where listing_id=a.id;
 insert into account_listing_skins select a.id,x.name,x.weapon,x.collection,x.tier,x.is_featured
 from jsonb_to_recordset(payload->'skins') x(name text,weapon text,collection text,tier text,is_featured boolean);
end $$;
revoke all on function public.save_account_listing(jsonb) from public,anon;
grant execute on function public.save_account_listing(jsonb) to authenticated;
commit;
-- Rollback after exporting listings and emptying account-photos via Storage API:
-- drop policy catalog_photo_read on storage.objects;
-- drop policy catalog_photo_admin on storage.objects;
-- delete from storage.buckets where id='account-photos';
-- drop function public.catalog_photo_visible(text),public.save_account_listing(jsonb);
-- drop view public.account_listings_public;
-- drop table public.account_listing_images,public.account_listing_skins,public.account_listings;
