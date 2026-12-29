begin;

-- Keep the shared validator unchanged for support and all participant messages.
-- Only a nested server insert with no sender can carry this reserved role.
-- A settlement may still have the original request's user ID in auth.uid().
create or replace trigger validate_order_message_sender_role
before insert on public.order_messages
for each row when (new.sender_role is distinct from 'order_welcome'
  or new.sender_id is not null or pg_trigger_depth() = 0 or current_user in ('anon','authenticated'))
execute function public.validate_message_sender_role();

create unique index order_chat_one_welcome on public.order_messages(order_id)
  where sender_role='order_welcome';

create function cv_access.post_order_welcome() returns trigger
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
begin
  -- Store readable text for older clients. The chat renders the viewer's locale.
  insert into public.order_messages(order_id,sender_id,sender_role,message,created_at)
  values(new.id,null,'order_welcome','Welcome to ClutchVela! Your payment is confirmed. We’ll share updates here. Need help? Select “Ask admin” before sending your message.',new.paid_at)
  on conflict (order_id) where sender_role='order_welcome' do nothing;
  return new;
end $$;
revoke all on function cv_access.post_order_welcome() from public,anon,authenticated;

-- The initial payment transition is distinct from releasing a booster back to the queue.
create trigger post_order_welcome after update of paid_at on public.orders
for each row when (old.status='pending' and new.status='paid'
  and old.paid_at is null and new.paid_at is not null)
execute function cv_access.post_order_welcome();

commit;
