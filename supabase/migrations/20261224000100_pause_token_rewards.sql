-- Both order settlement and membership events call this function. Preserve
-- its signature while the shop is paused. Existing balances and history stay intact.
create or replace function public.award_tokens(
  _user_id uuid, _amount_eur numeric, _order_id uuid, _reason text
) returns numeric
language sql
security invoker
set search_path = ''
as $$ select 0::numeric $$;

-- Older clients must not be able to spend a balance or open a new request.
revoke execute on function public.redeem_tokens(text, text, numeric, jsonb)
  from public, anon, authenticated, service_role;
revoke insert on public.token_redemptions from public, anon, authenticated;
