
-- 1. Server-only functions: revoke from anon + authenticated (service_role keeps access)
REVOKE EXECUTE ON FUNCTION public.activate_membership(uuid) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.activate_membership(uuid, integer) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.renew_membership(uuid, integer, timestamptz, text) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.expire_membership(uuid, text, text) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.mark_membership_past_due(uuid, text) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.link_membership_subscription(uuid, text, text) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.set_membership_cancel_at_period_end(uuid, boolean) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.award_tokens(uuid, numeric, uuid, text) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.award_referral_credit(uuid) FROM anon, authenticated;

-- 2. Trigger-only helpers should never be callable through the API
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_updated_at_column() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.bump_support_thread() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.guard_booster_verification() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.protect_order_payment_fields() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.protect_profile_financial_fields() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.validate_message_sender_role() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.validate_order_progress() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.validate_review() FROM anon, authenticated;

-- 3. Signed-in-only functions: remove anonymous access (authenticated keeps it)
REVOKE EXECUTE ON FUNCTION public.claim_order(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.release_order(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.complete_order_with_payout(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.award_cashback(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.spend_credits(uuid, numeric, uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.redeem_tokens(text, text, numeric, jsonb) FROM anon;
REVOKE EXECUTE ON FUNCTION public.redeem_admin_code(text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.redeem_owner_monthly_code(text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.ensure_current_owner_code() FROM anon;
REVOKE EXECUTE ON FUNCTION public.create_invite_code(text, timestamptz, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.approve_booster_application(uuid, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.reject_booster_application(uuid, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.cancel_membership(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_order_credentials(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM anon;
