import { supabase } from "@/integrations/supabase/client";

const rpc = supabase.rpc.bind(supabase) as (name: "online_booster_count" | "touch_booster_presence") => PromiseLike<{data:unknown,error:unknown}>;
export function touchPresence() { return rpc("touch_booster_presence"); }
const listeners = new Set<(count:number|null)=>void>();
let timer: number;
let count:number|null = null;
let pending = false;
async function refresh() {
  if (pending) return;
  pending = true;
  try {
    const result = await rpc("online_booster_count");
    count = !result.error && typeof result.data === "number" ? result.data : null;
  } catch { count = null; }
  finally { pending = false; }
  listeners.forEach(listener => listener(count));
}
export function watchPresence(listener:(count:number|null)=>void) {
  listeners.add(listener);
  listener(count);
  if (listeners.size === 1) {
    void refresh();
    timer = window.setInterval(refresh,60000);
  }
  return () => { listeners.delete(listener); if (!listeners.size) clearInterval(timer); };
}
