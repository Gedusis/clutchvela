begin;

-- Keep the private file reference on its chat message. Signed URLs are generated on demand.
alter table public.order_messages add column completion_image text
  references public.order_attachments(storage_path) on delete set null;

-- Use the same game, role and region checks as new offers, even if an admin
-- already moved the order into progress. Never put it back in the queue.
create function public.admin_completion_boosters(_order_id uuid)
returns table(user_id uuid, display_name text)
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare o public.orders;
begin
  if auth.uid() is null or not public.has_role(auth.uid(),'admin') then
    raise exception 'Forbidden' using errcode='42501';
  end if;
  select * into o from public.orders where id=_order_id;
  if not found or o.status not in ('paid','in_progress') or o.paid_at is null
    or o.closed_at is not null or o.booster_id is not null then return; end if;
  o.status:='paid';
  return query select b.user_id,b.display_name::text from public.booster_profiles b
    where public.booster_offer_matches(b.user_id,o) order by b.display_name,b.user_id;
end $$;

create function public.admin_complete_order(_order_id uuid,_expected_booster uuid,_booster_id uuid,
  _manual boolean,_message text,_image_path text)
returns text language plpgsql security definer set search_path=public,pg_temp as $$
declare
  actor uuid:=auth.uid();
  o public.orders;
  reason text;
  body text:=btrim(_message);
begin
  if actor is null or not public.has_role(actor,'admin') then
    raise exception 'Forbidden' using errcode='42501';
  end if;
  select * into o from public.orders where id=_order_id for update;
  if not found or o.status not in ('paid','in_progress') or o.paid_at is null or o.closed_at is not null
     or o.booster_id is distinct from _expected_booster
     or exists(select from public.booster_earnings where order_id=o.id)
     or exists(select from public.order_status_events where order_id=o.id and status='completed')
     then return 'changed'; end if;
  if exists(select from public.order_holds where order_id=o.id and released_at is null) then return 'held'; end if;
  if _manual is distinct from (_booster_id is null)
     or (o.booster_id is not null and _booster_id is distinct from o.booster_id)
     then return 'changed'; end if;

  if not _manual and o.booster_id is null then
    perform 1 from public.booster_profiles b join public.booster_regions r using(user_id)
      join public.user_roles u using(user_id)
      where b.user_id=_booster_id and r.region=o.region and u.role='booster' for share of b,r,u;
    if not found or not exists(select from public.admin_completion_boosters(o.id) b where b.user_id=_booster_id)
      then return 'ineligible'; end if;
  end if;
  reason:=public.check_order_draft(o.id,body,'admin');
  if reason is not null then return reason; end if;

  if _image_path is not null then
    if _image_path !~ ('^'||o.id::text||'/'||actor::text||'/[a-f0-9-]{36}\.(png|jpg)$')
      or not exists(select from storage.objects s where s.bucket_id='order-attachments' and s.name=_image_path
        and s.metadata->>'mimetype' = case when right(_image_path,4)='.png' then 'image/png' else 'image/jpeg' end)
      then return 'image'; end if;
    insert into public.order_attachments(order_id,user_id,filename,storage_path)
      values(o.id,actor,'Completion-'||o.order_number||right(_image_path,4),_image_path);
  end if;
  insert into public.order_messages(order_id,sender_id,sender_role,message,completion_image)
    values(o.id,actor,'admin',body,_image_path);

  if _manual then
    -- Admin attests to work outside the marketplace. No guessed recipient or earnings.
    update public.orders set status='completed',progress_pct=100,updated_at=now() where id=o.id;
    insert into public.order_status_events(order_id,status,actor_id,actor_role,note)
      values(o.id,'completed',actor,'admin','Order completed');
    perform public.award_cashback(o.id);
    perform public.award_referral_credit(o.id);
  else
    if o.booster_id is null then
      update public.orders set booster_id=_booster_id where id=o.id;
    end if;
    perform public.complete_order_with_payout(o.id);
  end if;
  return 'completed';
end $$;

revoke all on function public.admin_completion_boosters(uuid),
  public.admin_complete_order(uuid,uuid,uuid,boolean,text,text) from public,anon,authenticated;
grant execute on function public.admin_completion_boosters(uuid),
  public.admin_complete_order(uuid,uuid,uuid,boolean,text,text) to authenticated;
commit;
