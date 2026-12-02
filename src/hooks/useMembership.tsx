import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export interface MembershipSnapshot {
  isMember: boolean;
  membershipTier: number;
  memberSince: string | null;
  renewsAt: string | null;
  creditBalance: number;
  priorityRemaining: number;
  tokenBalance: number;
}

export interface FriendCode {
  id: string;
  code: string;
  discount_percent: number;
  redeemed_at: string | null;
}

export interface CreditEntry {
  id: string;
  delta: number;
  reason: string;
  order_id: string | null;
  created_at: string;
}

const empty: MembershipSnapshot = {
  isMember: false,
  membershipTier: 0,
  memberSince: null,
  renewsAt: null,
  creditBalance: 0,
  priorityRemaining: 0,
  tokenBalance: 0,
};

export function useMembership() {
  const { user } = useAuth();
  const [snapshot, setSnapshot] = useState<MembershipSnapshot>(empty);
  const [codes, setCodes] = useState<FriendCode[]>([]);
  const [ledger, setLedger] = useState<CreditEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!user) {
      setSnapshot(empty);
      setCodes([]);
      setLedger([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const [{ data: profile }, { data: codeRows }, { data: ledgerRows }] = await Promise.all([
      supabase
        .from("profiles")
        .select("is_member, membership_tier, member_since, member_renews_at, credit_balance, priority_boosts_remaining, token_balance")
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("friend_codes")
        .select("id, code, discount_percent, redeemed_at")
        .eq("owner_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("credit_ledger")
        .select("id, delta, reason, order_id, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

    setSnapshot({
      isMember: !!profile?.is_member,
      membershipTier: Number((profile as any)?.membership_tier ?? 0),
      memberSince: profile?.member_since ?? null,
      renewsAt: profile?.member_renews_at ?? null,
      creditBalance: Number(profile?.credit_balance ?? 0),
      priorityRemaining: Number(profile?.priority_boosts_remaining ?? 0),
      tokenBalance: Number((profile as any)?.token_balance ?? 0),
    });
    setCodes((codeRows ?? []) as FriendCode[]);
    setLedger((ledgerRows ?? []) as CreditEntry[]);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { ...snapshot, codes, ledger, loading, refresh };
}