import { useEffect, useState, useCallback,useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import {boundedRead} from '@/lib/boundedRead';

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
  const uid=user?.id??null;
  const [state,setState]=useState<{owner:string|null;snapshot:MembershipSnapshot;codes:FriendCode[];ledger:CreditEntry[];loading:boolean;error:boolean}>({owner:null,snapshot:empty,codes:[],ledger:[],loading:false,error:false});
  const version=useRef(0),request=useRef<AbortController|null>(null);
  const activeOwner=useRef(uid);activeOwner.current=uid;

  const refresh = useCallback(async () => {
    if(activeOwner.current!==uid)return;
    const current=++version.current;request.current?.abort();
    const controller=new AbortController();request.current=controller;
    const initial={owner:uid,snapshot:empty,codes:[],ledger:[],loading:Boolean(uid),error:false};setState(initial);
    if(!uid)return;
    try{
    const results = await boundedRead(signal=>Promise.all([
      supabase
        .from("profiles")
        .select("is_member, membership_tier, member_since, member_renews_at, credit_balance, priority_boosts_remaining, token_balance")
        .eq("user_id", uid)
        .maybeSingle().abortSignal(signal),
      supabase
        .from("friend_codes")
        .select("id, code, discount_percent, redeemed_at")
        .eq("owner_id", uid)
        .order("created_at", { ascending: false }).limit(100).abortSignal(signal),
      supabase
        .from("credit_ledger")
        .select("id, delta, reason, order_id, created_at")
        .eq("user_id", uid)
        .order("created_at", { ascending: false })
        .limit(20).abortSignal(signal),
    ]),controller.signal);
    if(current!==version.current)return;
    if(results.some(result=>result.error))throw Error('Membership read failed');
    const [{data:profile},{data:codeRows},{data:ledgerRows}]=results;
    setState({owner:uid,snapshot:{
      isMember: !!profile?.is_member,
      membershipTier: Number(profile?.membership_tier ?? 0),
      memberSince: profile?.member_since ?? null,
      renewsAt: profile?.member_renews_at ?? null,
      creditBalance: Number(profile?.credit_balance ?? 0),
      priorityRemaining: Number(profile?.priority_boosts_remaining ?? 0),
      tokenBalance: Number(profile?.token_balance ?? 0),
    },codes:(codeRows??[]) as FriendCode[],ledger:(ledgerRows??[]) as CreditEntry[],loading:false,error:false});
    }catch{if(current===version.current)setState({...initial,loading:false,error:true});}
  }, [uid]);

  useEffect(() => {
    void refresh();
    return ()=>{version.current++;request.current?.abort();};
  }, [refresh]);
  useEffect(()=>{const online=()=>{if(state.owner===uid&&state.error)void refresh();};window.addEventListener('online',online);return()=>window.removeEventListener('online',online);},[refresh,state.owner,state.error,uid]);

  const current=state.owner===uid?state:{snapshot:empty,codes:[],ledger:[],loading:Boolean(uid),error:false};
  return { ...current.snapshot,codes:current.codes,ledger:current.ledger,loading:current.loading,error:current.error,refresh };
}
