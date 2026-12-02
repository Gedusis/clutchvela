REVOKE ALL ON FUNCTION public.link_membership_subscription(uuid, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.renew_membership(uuid, integer, timestamptz, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.expire_membership(uuid, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.mark_membership_past_due(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_membership_cancel_at_period_end(uuid, boolean) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.link_membership_subscription(uuid, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.renew_membership(uuid, integer, timestamptz, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.expire_membership(uuid, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.mark_membership_past_due(uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.set_membership_cancel_at_period_end(uuid, boolean) TO service_role;