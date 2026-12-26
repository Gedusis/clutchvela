-- Fresh Supabase projects no longer grant Data API access by default.
-- Limit direct writes to the fields used by the app. Existing RLS policies and
-- triggers still determine which rows a user or member of staff may change.
begin;

grant select on public.orders, public.profiles, public.user_roles,
  public.friend_codes, public.referrals, public.credit_ledger,
  public.booster_earnings, public.admin_invite_codes to authenticated;
grant update (display_name) on public.profiles to authenticated;
grant update (status, progress_pct, eta_at, closed_at) on public.orders to authenticated;
grant update (is_active, is_verified, verified_at), delete on public.booster_profiles to authenticated;
grant delete on public.user_roles to authenticated;

grant select, insert on public.order_messages, public.support_messages,
  public.support_threads to authenticated;
grant update (assigned_to, status), delete on public.support_threads to authenticated;
grant select (id, rating, comment, display_name, created_at, booster_id)
  on public.reviews to anon, authenticated;
grant select (order_id), insert on public.reviews to authenticated;

-- Only the payment RPCs may create an order or settle it. Edge handlers
-- also need to look up existing sessions, discounts and membership state.
grant select on public.orders, public.profiles, public.friend_codes,
  public.user_roles to service_role;
grant insert, update on public.user_roles to service_role;

commit;
