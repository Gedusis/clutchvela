-- Continuation after mixed refund/dispute events. Assertions must fail if a guard is missing.
do $$
declare a actors%rowtype; h uuid; cmd text;
begin
 select * into a from actors;
 select id into strict h from order_holds where released_at is null;
 perform set_config('request.jwt.claim.sub',a.staff::text,false);
 if exists(select from available_boosts() where id=a.oid) then raise exception 'Visible held work'; end if;
 if exists(select from order_payment_issues) then raise exception 'Visible issues'; end if;
 begin
   perform review_payment_hold(h,'release','invalid');
   raise exception 'Unauthorized release';
 exception when insufficient_privilege then null; end;
 begin
   perform claim_order(a.oid);
   raise exception 'Claim allowed';
 exception when sqlstate '55000' then null; end;
 perform set_config('request.jwt.claim.sub',a.owner_id::text,false);
 perform review_payment_hold(h,'release','manual review');
 if not exists(select from orders where id=a.oid and status='paid') then raise exception 'Release changed status'; end if;
 perform set_config('request.jwt.claim.sub',a.staff::text,false);
 perform claim_order(a.oid);
 insert into booster_earnings(booster_id,order_id,gross_amount,platform_fee,net_amount) values(a.staff,a.oid,10,3,7);
 insert into order_holds(order_id,reason,source_object_id) values(a.oid,'dispute','fixture') returning id into h;
 foreach cmd in array array['select complete_order_with_payout($1)','select release_order($1)',
   'select record_order_status($1,''in_progress'')','update orders set progress_pct=50 where id=$1',
   'update booster_earnings set status=''paid'' where order_id=$1'] loop
   begin
     execute cmd using a.oid;
     raise exception 'Guard missing %',cmd;
   exception when sqlstate '55000' then null; end;
 end loop;
 perform set_config('request.jwt.claim.sub',a.owner_id::text,false);
 perform review_payment_hold(h,'release','approved');
end $$;
