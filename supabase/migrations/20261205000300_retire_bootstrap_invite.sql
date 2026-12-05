-- A historical bootstrap invite was committed with the original project.
-- Retire only that known seed; existing staff roles and legitimate invitations are unchanged.
update public.admin_invite_codes set expires_at=least(coalesce(expires_at,now()),now())
where upper(code)='EKB-OWNER-2026';
