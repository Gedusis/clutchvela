import type { Tables } from "@/integrations/supabase/types";
export type ChatMessage = Tables<"order_messages">;

export function mergeOrderMessages(previous: ChatMessage[], incoming: ChatMessage[]) {
  const byId = new Map(previous.map(m => [m.id, m]));
  for (const m of incoming) {
    const current = byId.get(m.id);
    // PostgREST and Realtime serialize UTC offsets differently.
    if (!current || !current.edited_at || (m.edited_at && Date.parse(m.edited_at) >= Date.parse(current.edited_at))) byId.set(m.id,m);
  }
  return [...byId.values()].sort((a,b)=>Date.parse(a.created_at)-Date.parse(b.created_at) || a.id.localeCompare(b.id));
}

export function followOrderChat(log: HTMLElement) {
  return log.scrollHeight - log.clientHeight - log.scrollTop <= 64;
}
