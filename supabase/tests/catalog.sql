-- Disposable database only. Run after migrations with paymentDatabase().
begin;
insert into auth.users(id) values ('11111111-1111-4111-8111-111111111111'),('22222222-2222-4222-8222-222222222222');
insert into user_roles(user_id,role) values('11111111-1111-4111-8111-111111111111','admin');
grant usage on schema auth to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
select save_account_listing('{"id":"33333333-3333-4333-8333-333333333333","title":"private","slug":"proof","game":"valorant","currency":"eur","price_cents":30000,"status":"draft","highlights":[],"description":"","email_access_included":false,"images":[],"skins":[]}');
insert into account_listings(title,slug,status,region,rank,level,price_cents) select 'private',s,s,'EU','Gold',10,30000 from unnest(array['hidden','sold','available','reserved']) s;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
do $$begin
 if exists(select from account_listings) then raise exception 'private rows'; end if;
 begin perform save_account_listing('{}'); raise exception 'write allowed'; exception when insufficient_privilege then null; end;
 begin insert into account_listings(title,slug,price_cents) values('x','x',1); raise exception 'insert allowed'; exception when insufficient_privilege then null; end;
end$$;
set local role anon;
do $$begin
 if (select count(*) from account_listings_public)<>3 or exists(select from account_listings_public where status='sold' and details is not null) then raise exception 'redaction'; end if;
end$$;
rollback;