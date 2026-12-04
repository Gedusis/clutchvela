create function public.record_order_status(_order_id uuid,_status text,_note text default null)
returns void language plpgsql security definer set search_path=public as $$
declare o public.orders; staff boolean;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 select * into o from public.orders where id=_order_id for update;
 if not found then raise exception 'Order unavailable'; end if;
 staff:=public.has_role(auth.uid(),'admin');
 if not staff and (o.booster_id is distinct from auth.uid() or not exists(select 1 from booster_profiles where user_id=auth.uid() and is_verified)) then raise exception 'Not allowed'; end if;
 if _status='completed' then perform public.complete_order_with_payout(_order_id); return; end if;
 if o.status not in ('paid','in_progress') or _status not in ('paid','in_progress','cancelled') or (_status='paid' and o.status<>'paid') or (_status='cancelled' and not staff) then raise exception 'Invalid order transition'; end if;
 if length(coalesce(_note,''))>500 then raise exception 'Note too long'; end if;
 update public.orders set status=_status::order_status,updated_at=now() where id=_order_id;
 insert into order_status_events(order_id,status,note,actor_id,actor_role)
 values(_order_id,_status,nullif(trim(_note),''),auth.uid(),case when staff then 'admin' else 'booster' end);
end $$;
revoke all on function public.record_order_status(uuid,text,text) from public;
grant execute on function public.record_order_status(uuid,text,text) to authenticated;
