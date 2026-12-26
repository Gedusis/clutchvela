import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { OrderRow } from "@/lib/orderHelpers";
import { isOrderId } from "@/lib/checkoutReturn";
import {boundedRead} from '@/lib/boundedRead';

/** A return URL is never proof of payment: only the authorized database row is. */
export function useCheckoutOrder(id: string | null | undefined, pollPending = true) {
  const [order, setOrder] = useState<OrderRow | null>(null);
  const [loading, setLoading] = useState(isOrderId(id));
  const [error, setError] = useState(false);
  const [polling, setPolling] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    let attempts = 0;
    const request=new AbortController();
    setOrder(null); setError(false); setPolling(false);
    if (!isOrderId(id)) { setLoading(false); return; }
    setLoading(true);
    async function refresh() {
      try {
        const { data, error: failure } = await boundedRead(signal=>supabase.from("order_receipts").select("*").eq("id", id!).abortSignal(signal).maybeSingle(),request.signal);
        if (failure) throw failure;
        if (!active) return;
        setOrder(data as OrderRow | null); setError(false); setLoading(false);
        const again = pollPending && data?.status === "pending" && ++attempts < 30;
        setPolling(again);
        if (again) timer = setTimeout(() => { void refresh(); }, 2000);
      } catch {
        if (active) { setError(true); setLoading(false); setPolling(false); }
      }
    }
    void refresh();
    return () => { active = false; clearTimeout(timer);request.abort(); };
  }, [id, pollPending, retry]);
  useEffect(()=>{if(!error)return;const reconnect=()=>setRetry(value=>value+1);window.addEventListener('online',reconnect);return()=>window.removeEventListener('online',reconnect);},[error]);
  return { order, loading, error, polling, refresh: () => setRetry(value => value + 1) };
}
