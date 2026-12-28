import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { subscribeWithSnapshot } from "@/lib/realtimeSnapshot";
import { useToast } from "@/hooks/use-toast";
import { Activity, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLocale } from "@/i18n/LocaleContext";

interface Event {
  id: string;
  status: string;
  note: string | null;
  actor_role: string | null;
  created_at: string;
}

const roles: Record<string, string> = {
  admin: "orderDetail.roleAdmin", booster: "orderDetail.roleBooster",
  customer: "orderDetail.roleCustomer", staff: "room.staff", system: "orderStatus.system",
};

function eventText(event: Event, t: (key: string) => string) {
  const { status, note } = event;
  if (status === "claimed") return { title: t("room.claimed") };
  if (status === "paid" && note === "Order released back to queue") return { title: t("room.released") };
  if (status === "paid" && note === "Stripe payment confirmed") return { title: t("room.paid") };
  const title = ["pending", "paid", "in_progress", "completed", "cancelled", "refunded"].includes(status)
    ? t("orderFlow.status." + status) : status.replace(/_/g, " ");
  return { title, note: status === "completed" && note === "Order completed" ? null : note };
}

export const OrderTimeline = ({ orderId, canUpdate, currentStatus }: {
  orderId: string;
  canUpdate: boolean;
  currentStatus: string;
}) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const { t, language } = useLocale();
  const [events, setEvents] = useState<Event[]>([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let active = true;
    function merge(rows: Event[]) {
      if (!active) return;
      setEvents(previous => {
        const unique = new Map([...previous, ...rows].map(row => [row.id, row]));
        return [...unique.values()].sort((a,b) => Date.parse(b.created_at) - Date.parse(a.created_at));
      });
    }
    async function load() {
      try {
        const { data, error } = await supabase.from("order_status_events").select("id, status, note, actor_role, created_at")
          .eq("order_id", orderId).order("created_at", { ascending: false });
        if (error) throw error;
        if (active) setFailed(false);
        merge(data ?? []);
      } catch { if (active) setFailed(true); }
    }
    void load();
    const channel = supabase.channel("status-" + orderId)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "order_status_events", filter: "order_id=eq." + orderId },
        payload => merge([payload.new as Event]));
    subscribeWithSnapshot(channel, load);
    return () => { active = false; void supabase.removeChannel(channel); };
  }, [orderId, refresh]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!user || busy || !canUpdate || !note.trim()) return;
    setBusy(true);
    try {
      const { error } = await supabase.rpc("record_order_status", {
        _order_id: orderId, _status: currentStatus, _note: note.trim(),
      });
      if (error) throw error;
      setNote("");
      setRefresh(count => count + 1);
      toast({ title: t("orderStatus.statusUpdatedTitle") });
    } catch {
      toast({ title: t("orderStatus.updateFailedTitle"), description: t("room.failed"), variant: "destructive" });
    } finally { setBusy(false); }
  }

  return <section className="cv-room-panel">
    <h2 className="mb-5 flex items-center gap-2 text-lg font-semibold tracking-tight">
      <Activity aria-hidden className="size-5 text-accent"/>{t("orderStatus.title")}
    </h2>
    {failed && <div role="alert" className="mb-3 text-sm">
      <p>{t("experience.loadError")}</p>
      <Button variant="outline" className="mt-2 min-h-11" onClick={()=>setRefresh(count=>count+1)}>{t("common.tryAgain")}</Button>
    </div>}
    {!events.length && !failed && <p className="text-sm text-muted-foreground">{t("orderStatus.noUpdates")}</p>}
    <ol className="max-h-80 overflow-y-auto pl-2 pr-1">
      {events.map((event,index) => {
        const { title, note: content } = eventText(event, t);
        return <li key={event.id} className="relative border-l border-border pb-5 pl-5 text-sm last:border-transparent last:pb-0">
          <span aria-hidden className={cn("absolute -left-1.5 top-1 size-3 rounded-full ring-4 ring-card", index === 0 ? "bg-accent" : "bg-muted-foreground")}/>
          <strong className="text-[.9375rem] font-semibold">{title}</strong>
          <div className="mt-0.5 text-[.8125rem] leading-5 text-muted-foreground">
            <span className="capitalize">{t(roles[event.actor_role ?? ""] ?? "orderStatus.system")}</span>
            {" · "}<time dateTime={event.created_at}>{new Date(event.created_at).toLocaleString(language,{dateStyle:"medium",timeStyle:"short"})}</time>
          </div>
          {content && <p dir="auto" className="mt-1 whitespace-pre-wrap leading-relaxed">{content}</p>}
        </li>;
      })}
    </ol>
    {canUpdate && <form onSubmit={submit} className="mt-5 border-t border-border pt-4">
      <label className="text-sm font-semibold">{t("orderStatus.postUpdate")}
        <Textarea value={note} onChange={event => setNote(event.target.value)} readOnly={busy}
          placeholder={t("room.note")} maxLength={500} className="mt-2 resize-y text-base font-normal sm:text-sm"/>
      </label>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-xs tabular-nums text-muted-foreground">{note.length} / 500</span>
        <Button type="submit" className="min-h-11" variant="outline" disabled={busy || !note.trim()}>
          {busy && <Loader2 aria-hidden className="motion-safe:animate-spin"/>}{t("orderStatus.post")}
        </Button>
      </div>
    </form>}
  </section>;
};
