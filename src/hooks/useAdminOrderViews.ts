import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { loadInboxReads, saveInboxReads, type ReadReceipts } from "@/lib/supportInbox";

// Reuse the inbox's bounded, browser-local receipts, separate from support tickets.
function useOrderViewOwner() {
  const { user, isAdmin, isOwner } = useAuth();
  return user && (isAdmin || isOwner) ? "orders:" + user.id : null;
}

export function useAdminOrderViews() {
  const owner = useOrderViewOwner();
  const [views, setViews] = useState<{ owner: string; reads: ReadReceipts }>();
  useEffect(() => {
    if (!owner) return;
    const refresh = () => setViews({ owner, reads: loadInboxReads(owner) });
    refresh();
    // The order may have been opened in another tab or from a notification.
    window.addEventListener("storage", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, [owner]);
  return views?.owner === owner ? views.reads : null;
}

export function useMarkAdminOrderViewed(orderId?: string) {
  const owner = useOrderViewOwner();
  useEffect(() => {
    if (!owner || !orderId) return;
    const markVisible = () => {
      if (document.visibilityState !== "visible") return;
      const views = loadInboxReads(owner);
      if (!views[orderId]) {
        saveInboxReads(owner, { ...views, [orderId]: new Date().toISOString() });
      }
      document.removeEventListener("visibilitychange", markVisible);
    };
    document.addEventListener("visibilitychange", markVisible);
    markVisible();
    return () => document.removeEventListener("visibilitychange", markVisible);
  }, [owner, orderId]);
}
