-- Run via node supabase/tests/payment-holds.mjs in an isolated migrated PGlite database only.
create temp table actors as select gen_random_uuid() buyer,gen_random_uuid() staff,gen_random_uuid() owner_id,gen_random_uuid() oid;
insert into auth.users(id,email,email_confirmed_at)
select uid,uid||'@example.invalid',now() from actors,unnest(array[buyer,staff,owner_id]) uid;
insert into user_roles(user_id,role) select staff,'booster' from actors;
insert into user_roles(user_id,role) select owner_id,'admin' from actors;
insert into booster_profiles(user_id,display_name,is_verified) select staff,'Fixture',true from actors;
insert into booster_regions(user_id,region,approved_by) select staff,'EU',owner_id from actors;
select reserve_checkout(buyer,jsonb_build_object('id',id,'session',id,'game','cs2','from_rank','A','to_rank','B',
 'from_index',0,'to_index',1,'region','EU','mode','solo','addons','[]'::jsonb,'priority',false,'base',10,'total',10,
 'tier',0,'member_discount',0,'friend_discount',0,'credits',0,'waived',false,'selection','fixture','country','LT','contact_email','test@example.invalid'))
from actors,unnest(array[oid,gen_random_uuid()]) id;
select settle_checkout(oid,oid::text,buyer,1000,'eur','pi_a',false) from actors;
