import {
  useContext,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Link } from "react-router-dom";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Bell } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useLocale } from "@/i18n/LocaleContext";
import { subscribeWithSnapshot } from "@/lib/realtimeSnapshot";
import { Button } from "@/components/ui/button";
import { Inbox, isBoosterNotice, safePath, type Notice } from "@/hooks/useAdminAlerts";
import { toast } from "sonner";

const db = supabase as SupabaseClient;

function Provider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { t } = useLocale();
  const [rows, setRows] = useState<Notice[]>([]),
    [error, setError] = useState(false);
  useEffect(() => {
    const seen=new Set<string>();
    setRows([]);
    setError(false);
    if (!user || user.is_anonymous) return;
    let active = true;
    const refresh = async () => {
      const { data, error } = await db
        .from("user_notifications")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(50);
      if (!active) return;
      if (error) setError(true);
      else {
        setError(false);
        setRows((current) =>
          [
            ...new Map(
              [
                ...(data || []),
                ...current.filter(
                  (row) => !data?.some((next) => next.id === row.id),
                ),
              ].map((row) => [row.id, row]),
            ).values(),
          ]
            .sort((a, b) => b.created_at.localeCompare(a.created_at))
            .slice(0, 50),
        );
      }
    };
    void refresh();
    const channel = supabase
      .channel("notification-inbox-" + user.id)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "user_notifications",
          filter: "user_id=eq." + user.id,
        },
        async ({ new: value }) => {
          if (!active) return;
          const row = value as Notice;
          setRows((current) =>
            [row, ...current.filter((item) => item.id !== row.id)].slice(0, 50),
          );
          if (seen.has(row.id)) return;
          seen.add(row.id);
          if (isBoosterNotice(row.kind)) {
            if (row.kind==="boostAvailable") window.dispatchEvent(new Event("cv-offers"));
            toast(t("finish."+row.kind,row.details),{id:row.id,duration:8000,action:{
              label:t("boosterAlerts.view"),onClick:()=>window.location.assign(safePath(row.path)),
            }});
            return;
          }
          try {
            if (
              ["orderStatus","orderProgress","sessionUpdate","supportReply","buyerPaused","boosterPaused"].includes(row.kind) &&
              "Notification" in window &&
              Notification.permission === "granted" &&
              localStorage.getItem("cv-alerts:" + user.id) === "enabled"
            ) {
              const worker = await navigator.serviceWorker.getRegistration("/");
              if (worker && active)
                await worker.showNotification("ClutchVela", {
                  body: t("finish." + row.kind, row.details),
                  tag: row.id,
                  data: { path: safePath(row.path) },
                });
            }
          } catch {
            /* The persistent inbox still works when browser alerts are unavailable. */
          }
        },
      );
    channel.on("postgres_changes",{
      event:"UPDATE", schema:"public",table:"user_notifications",filter:"user_id=eq."+user.id,
    },({new:value})=>{
      if (!active) return;
      const row=value as Notice;
      setRows(current=>current.map(item=>item.id===row.id?row:item));
      if (row.kind==="boostTaken" || row.kind==="boostUnavailable") {
        toast.dismiss(row.id);
        window.dispatchEvent(new Event("cv-offers"));
      }
    });
    subscribeWithSnapshot(channel, refresh);
    return () => {
      active = false;
      seen.forEach(id=>toast.dismiss(id));
      void supabase.removeChannel(channel);
    };
  }, [user, t]);
  const markRead = useCallback(async (path?:string, noticeId?:string) => {
    if (!user) return;
    const ids = rows.filter((row) => !row.read_at).map((row) => row.id);
    if (!ids.length) return;
    const read_at = new Date().toISOString();
    const query = db
      .from("user_notifications")
      .update({ read_at })
      .eq("user_id", user.id)
      .is("read_at", null);
    const result = await (noticeId ? query.eq("id",noticeId) : path ? query.eq("path",path) : query).select("id");
    if (result.error) setError(true);
    else if(result.data.length)
      setRows((current) =>
        current.map((row) =>
          result.data.some(item => item.id === row.id) ? { ...row, read_at } : row,
        ),
      );
  },[rows,user]);
  return (
    <Inbox.Provider value={{ rows, error, markRead }}>
      {children}
    </Inbox.Provider>
  );
}
export function NotificationProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  // Guest checkout creates an anonymous identity while its request is in flight.
  // Keep the routed tree mounted during that transition; registered accounts stay isolated.
  return <Provider key={user&&!user.is_anonymous?user.id:"guest"}>{children}</Provider>;
}

export function NotificationInbox() {
  const { rows, error, markRead } = useContext(Inbox);
  const { user } = useAuth();
  const { t, language } = useLocale();
  const [permission, setPermission] = useState("");
  const [alerts, setAlerts] = useState(() => {
    try { return Boolean(user && localStorage.getItem("cv-alerts:" + user.id) === "enabled" && "Notification" in window && Notification.permission === "granted"); } catch { return false; }
  });
  if (!user || user.is_anonymous) return null;
  return (
    <section
      id="notifications"
      className="my-8 rounded-2xl border border-border bg-card/70 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-xl font-bold">
          <Bell size={20} className="text-accent" />
          {t("finish.notifications")}
          <span className="rounded-full bg-secondary px-2 py-1 text-sm">
            {rows.filter((row) => !row.read_at).length}
          </span>
        </h2>
        <Button
          variant="outline"
          disabled={!rows.some((row) => !row.read_at)}
          onClick={()=>void markRead()}
        >
          {t("finish.markRead")}
        </Button>
      </div>
      {error && (
        <p role="alert" className="my-3 text-sm text-destructive">
          {t("experience.loadError")}
        </p>
      )}
      <div className="mt-4 max-h-80 space-y-2 overflow-auto">
        {!rows.length && !error && (
          <p className="py-4 text-sm text-muted-foreground">
            {t("finish.noNotifications")}
          </p>
        )}
        {rows.map((row) => (
          <Link
            key={row.id}
            to={safePath(row.path)}
            onClick={()=>void markRead(undefined,row.id)}
            className={
              "block rounded-xl border p-4 transition hover:border-accent/50 " +
              (row.read_at ? "border-border" : "border-accent/30 bg-accent/5")
            }
          >
            <p className="text-sm font-semibold">
              {t("finish." + row.kind, row.details)}
            </p>
            <time
              dateTime={row.created_at}
              className="mt-2 block text-sm text-muted-foreground"
            >
              {new Date(row.created_at).toLocaleString(language)}
            </time>
          </Link>
        ))}
      </div>
      {"Notification" in window && "serviceWorker" in navigator && (
        <Button
          variant="ghost"
          className="mt-4 h-auto min-h-11 whitespace-normal text-left"
          onClick={async () => {
            try {
              if (alerts) { localStorage.removeItem("cv-alerts:" + user.id); setAlerts(false); setPermission(""); return; }
              const access = await Notification.requestPermission();
              if (access === "granted") {
                await navigator.serviceWorker.register("/notifications-sw.js");
                await navigator.serviceWorker.ready;
                localStorage.setItem("cv-alerts:" + user.id, "enabled");
                setAlerts(true);
                setPermission("browserEnabled");
              } else setPermission("browserDenied");
            } catch {
              setPermission("browserDenied");
            }
          }}
        >
          {t(alerts ? "finish.browserDisable" : "finish.browserAlerts")}
        </Button>
      )}
      {permission && (
        <p role="status" className="mt-2 text-sm text-muted-foreground">
          {t("finish." + permission)}
        </p>
      )}
    </section>
  );
}
