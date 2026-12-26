import {
  createContext,
  useContext,
  useEffect,
  useRef,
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
type Notice = {
  id: string;
  kind: string;
  details: Record<string, string | number>;
  path: string;
  created_at: string;
  read_at: string | null;
};
const db = supabase as SupabaseClient;
const Inbox = createContext<{
  rows: Notice[];
  error: boolean;
  markRead: () => Promise<void>;
}>({ rows: [], error: false, markRead: async () => {} });
const safePath = (path: string) =>
  /^\/orders\/[0-9a-f-]{36}$/.test(path) ||
  ["/admin#moderation", "/dashboard#support-tickets", "/coaching-studio#coaching-calendar"].includes(
    path,
  )
    ? path
    : "/dashboard";

function Provider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { t } = useLocale();
  const [rows, setRows] = useState<Notice[]>([]),
    [error, setError] = useState(false);
  const seen = useRef(new Set<string>());
  useEffect(() => {
    setRows([]);
    setError(false);
    seen.current.clear();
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
          if (seen.current.has(row.id)) return;
          seen.current.add(row.id);
          try {
            if (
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
    subscribeWithSnapshot(channel, refresh);
    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [user, t]);
  const markRead = async () => {
    if (!user) return;
    const ids = rows.filter((row) => !row.read_at).map((row) => row.id);
    if (!ids.length) return;
    const read_at = new Date().toISOString();
    const result = await db
      .from("user_notifications")
      .update({ read_at })
      .eq("user_id", user.id)
      .is("read_at", null)
      .select("id");
    if (result.error) setError(true);
    else
      setRows((current) =>
        current.map((row) =>
          result.data.some(item => item.id === row.id) ? { ...row, read_at } : row,
        ),
      );
  };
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
          onClick={markRead}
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
