import type { RealtimeChannel } from "@supabase/supabase-js";

/** Recover changes made while the database stream is starting or reconnecting. */
export function subscribeWithSnapshot(
  channel: RealtimeChannel,
  refresh: () => void | PromiseLike<unknown>,
) {
  return channel
    .on("system", {}, (payload) => {
      if (payload.status === "ok") void refresh();
    })
    .subscribe((status) => {
      if (status === "SUBSCRIBED") void refresh();
    });
}
