import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Database, Tables } from "@/integrations/supabase/types";
import { boundedRead } from "@/lib/boundedRead";

export type PayoutRow = Database["public"]["Functions"]["admin_booster_payouts"]["Returns"][number];
type Earning = Tables<"my_booster_earnings">;

export function totalCents(rows: {net_amount: number}[]) {
  return rows.reduce((sum,row) => sum + Math.round(Number(row.net_amount) * 100),0);
}

// A single PostgREST response can be capped. Read every page before displaying money.
const pageSize = 250;
export function usePayouts<Admin extends boolean>(admin: Admin, userId?: string) {
  type Row = Admin extends true ? PayoutRow : Earning;
  const [snapshot, setSnapshot] = useState<{rows: Row[]; owner: string; failed?: boolean}>();
  const [version,setVersion] = useState(0);
  const refresh = () => { setSnapshot(undefined); setVersion(value=>value+1); };
  useEffect(()=>{
    if (!userId) return;
    const controller = new AbortController();
    async function read(owner: string) {
      const rows: Row[] = [];
      try {
        for (;;) {
          const start = rows.length;
          const result = await boundedRead<{data: (PayoutRow | Earning)[] | null; error: unknown}>(signal => {
            const request = admin ? supabase.rpc("admin_booster_payouts")
              : supabase.from("my_booster_earnings").select("*").eq("booster_id",owner);
            return request.order("id").range(start,start+pageSize-1).abortSignal(signal);
          },controller.signal);
          if (result.error || !result.data) throw new Error();
          rows.push(...result.data as Row[]);
          if (result.data.length < pageSize) break;
        }
        if (new Set(rows.map(row=>row.id)).size !== rows.length) throw new Error();
        rows.sort((a,b)=>(b.paid_at ?? b.created_at).localeCompare(a.paid_at ?? a.created_at));
        if (!controller.signal.aborted) setSnapshot({owner, rows});
      } catch {
        if (!controller.signal.aborted) setSnapshot({owner, rows:[], failed:true});
      }
    }
    void read(userId);
    return ()=>controller.abort();
  },[userId,admin,version]);
  const current = snapshot?.owner === userId ? snapshot : undefined;
  return {rows:current?.rows ?? [],loading:!current,failed:current?.failed,refresh};
}
