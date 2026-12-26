import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { sharedOrderFields, type OrderRow } from "@/lib/orderHelpers";
import { subscribeWithSnapshot } from "@/lib/realtimeSnapshot";

export function newestOrders(snapshot: OrderRow[], current: OrderRow[]) {
  const rows = new Map(snapshot.map(row => [row.id, row]));
  for (const row of current) {
    const fetched = rows.get(row.id);
    if (!fetched || row.updated_at > fetched.updated_at) rows.set(row.id, row);
  }
  return [...rows.values()].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function useCustomerOrders(userId: string | undefined) {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => { setOrders([]); }, [userId]);
  useEffect(() => {
    if (!userId) { setOrders([]); setLoading(false); return; }
    let active = true;
    let readVersion = 0;
    const refresh = async () => {
      const version = ++readVersion;
      try {
        const { data, error: failure } = await supabase.from("orders").select(sharedOrderFields).eq("user_id", userId).order("created_at", { ascending: false });
        if (failure) throw failure;
        if (active && version === readVersion) { setOrders(current => newestOrders((data ?? []) as OrderRow[], current)); setError(false); }
      } catch { if (active && version === readVersion) setError(true); }
      finally { if (active && version === readVersion) setLoading(false); }
    };
    setLoading(true); setError(false);
    void refresh();
    const channel = supabase.channel("dashboard-" + userId).on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: "user_id=eq." + userId }, payload => {
      if (!active) return;
      if (payload.eventType === "DELETE") setOrders(current => current.filter(row => row.id !== payload.old.id));
      else setOrders(current => newestOrders([payload.new as OrderRow], current));
    });
    subscribeWithSnapshot(channel, refresh);
    return () => { active = false; void supabase.removeChannel(channel); };
  }, [userId, retry]);
  return { orders, loading, error, refresh: () => setRetry(value => value + 1) };
}
