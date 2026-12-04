create function public.published_order_reviews(_game text default null,_service text default null)
returns table(id uuid,rating integer,comment text,display_name text,created_at timestamptz,game text,service text)
language sql stable security definer set search_path=public as $$
 select r.id,r.rating,r.comment,r.display_name,r.created_at,o.game::text,
 coalesce(substring(o.checkout_selection from '(?:^|&)service=([^&]+)'),'rank')
 from reviews r join orders o on o.id=r.order_id
 where o.status='completed' and (_game is null or o.game::text=_game)
 and (_service is null or coalesce(substring(o.checkout_selection from '(?:^|&)service=([^&]+)'),'rank')=_service)
 order by r.created_at desc limit 100
$$;
revoke all on function public.published_order_reviews(text,text) from public;
grant execute on function public.published_order_reviews(text,text) to anon,authenticated;
