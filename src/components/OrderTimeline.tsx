import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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

const STATUS_OPTIONS = ["in_progress", "completed"];

const statusOptionLabel = (status: string, t: (path: string) => string): string => {
  if (status === "paid") return t("orderStatus.statusPaid");
  if (status === "in_progress") return t("orderStatus.statusInProgress");
  if (status === "completed") return t("orderStatus.statusCompleted");
  if (status === "cancelled") return t("orderStatus.statusCancelled");
  return status.replace("_", " ");
};

/** Order status timeline + booster/admin update form. */
export const OrderTimeline = ({
  orderId,
  canUpdate,
  currentStatus,
  onStatusChanged,
}: {
  orderId: string;
  canUpdate: boolean;
  currentStatus: string;
  onStatusChanged?: (s: string) => void;
}) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const { t } = useLocale();
  const [events, setEvents] = useState<Event[]>([]);
  const [status, setStatus] = useState(currentStatus);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase
      .from("order_status_events")
      .select("id, status, note, actor_role, created_at")
      .eq("order_id", orderId)
      .order("created_at")
      .then(({ data }) => setEvents((data ?? []) as Event[]));

    const ch = supabase
      .channel(`status-${orderId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "order_status_events", filter: `order_id=eq.${orderId}` }, (p) => {
        setEvents((prev) => [...prev, p.new as Event]);
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [orderId]);

  const submit = async () => {
    if (!user) return;
    setBusy(true);
    if(status === "completed") {
      const {error}=await supabase.rpc("complete_order_with_payout",{_order_id:orderId});
      setBusy(false);
      if(error) toast({title:t("orderStatus.updateFailedTitle"),description:error.message,variant:"destructive"});
      else onStatusChanged?.(status);
      return;
    }
    const { error: e1 } = await supabase
      .from("orders")
      .update({ status: status as "paid" | "in_progress" | "completed" | "cancelled" })
      .eq("id", orderId);
    if (e1) { setBusy(false); toast({ title: t("orderStatus.updateFailedTitle"), description: e1.message, variant: "destructive" }); return; }
    const { error: e2 } = await supabase.from("order_status_events").insert({
      order_id: orderId,
      status,
      note: note.trim() ? note.trim().slice(0, 500) : null,
      actor_id: user.id,
      actor_role: "booster",
    });
    setBusy(false);
    if (e2) { toast({ title: t("orderStatus.couldNotLogEventTitle"), description: e2.message, variant: "destructive" }); return; }
    setNote("");
    toast({ title: t("orderStatus.statusUpdatedTitle") });
    onStatusChanged?.(status);

  };

  return (
    <div className="rounded-2xl border border-border bg-card/60 p-5">
      <div className="mb-4 flex items-center gap-2 border-b border-border pb-3">
        <Activity className="h-5 w-5 text-accent" />
        <h2 className="font-bold">{t("orderStatus.title")}</h2>
      </div>
      <ol className="relative space-y-4 border-l-2 border-border pl-5">
        {events.length === 0 && (
          <li className="text-sm text-muted-foreground">{t("orderStatus.noUpdates")}</li>
        )}
        {events.map((e) => (
          <li key={e.id} className="relative">
            <span className={cn("absolute -left-[27px] grid h-4 w-4 place-items-center rounded-full border-2 border-background", e.status === "completed" ? "bg-success" : e.status === "in_progress" ? "bg-primary" : "bg-muted")} />
            <div className="text-xs uppercase tracking-wider text-muted-foreground">{e.actor_role ?? t("orderStatus.system")} · {new Date(e.created_at).toLocaleString()}</div>
            <div className="text-sm font-bold capitalize">{statusOptionLabel(e.status, t)}</div>
            {e.note && <div className="text-sm text-foreground/90">{e.note}</div>}
          </li>
        ))}
      </ol>

      {canUpdate && (
        <div className="mt-5 space-y-3 border-t border-border pt-4">
          <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{t("orderStatus.postUpdate")}</div>
          <div className="flex flex-wrap gap-2">
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent>{STATUS_OPTIONS.map((opt) => <SelectItem key={opt} value={opt}>{statusOptionLabel(opt, t)}</SelectItem>)}</SelectContent>
            </Select>
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("orderStatus.notePlaceholder")} maxLength={500} className="flex-1" />
            <Button variant="hero" onClick={submit} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : t("orderStatus.post")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};