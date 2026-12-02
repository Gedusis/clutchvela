
DO $$
DECLARE f record;
BEGIN
  FOR f IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', f.sig);
  END LOOP;
END $$;

-- Signed-in users
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_order(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.release_order(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.complete_order_with_payout(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.award_cashback(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.spend_credits(uuid, numeric, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.redeem_tokens(text, text, numeric, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.redeem_admin_code(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.redeem_owner_monthly_code(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ensure_current_owner_code() TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_invite_code(text, timestamptz, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.approve_booster_application(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reject_booster_application(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_membership(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_order_credentials(uuid) TO authenticated;

-- Guest checkout needs friend-code lookup/redemption
GRANT EXECUTE ON FUNCTION public.lookup_friend_code(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.redeem_friend_code(text, uuid, uuid) TO anon, authenticated;
