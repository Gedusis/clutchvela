
ALTER VIEW public.public_stats SET (security_invoker = true);

REVOKE EXECUTE ON FUNCTION public.claim_order(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.release_order(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_order(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.release_order(UUID) TO authenticated;
