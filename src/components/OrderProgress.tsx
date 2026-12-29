import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { CalendarClock, Loader2, Save, CheckCircle2, SlidersHorizontal } from "lucide-react";
import { useLocale } from "@/i18n/LocaleContext";

interface Props {
  orderId: string;
  progressPct: number;
  etaAt: string | null;
  status: string;
  boosterId: string | null;
  canEdit: boolean;
  onAdminComplete?: () => void;
  onUpdated: (patch: { progress_pct?: number; eta_at?: string | null; status?: "completed" | "in_progress" }) => void;
}

// A datetime-local field stores wall time. Use the offset at the ETA, including DST.
function localTime(iso: string | null) {
  if (!iso) return "";
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export const OrderProgress = ({ orderId, boosterId, progressPct, etaAt, status, canEdit, onAdminComplete, onUpdated }: Props) => {
  const { toast } = useToast();
  const { t, language } = useLocale();
  const [draft, setDraft] = useState<{ pct: number; eta: string; initialPct: number; initialEta: string }>();
  const [busy, setBusy] = useState(false);
  const completed = status === "completed";
  const editable = canEdit && boosterId && (status === "paid" || status === "in_progress");
  const editing = editable && draft;
  const pct = completed ? 100 : editing ? editing.pct : progressPct;

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!draft || !boosterId || !editable || busy) return;
    const patch: { progress_pct?: number; eta_at?: string | null; status?: "in_progress" } = {};
    if (draft.pct !== draft.initialPct) {
      patch.progress_pct = draft.pct;
      if (status === "paid" && draft.pct > 0) patch.status = "in_progress";
    }
    if (draft.eta !== draft.initialEta) patch.eta_at = draft.eta ? new Date(draft.eta).toISOString() : null;
    if (!Object.keys(patch).length) return;
    setBusy(true);
    try {
      const { error } = await supabase.from("orders").update(patch).eq("id", orderId)
        .eq("booster_id", boosterId).eq("status", status).select("id").single();
      if (error) throw error;
      onUpdated(patch);
      setDraft(undefined);
      toast({ title: t("orderDetail.toastProgressUpdated") });
    } catch {
      toast({ title: t("orderDetail.toastCouldNotUpdate"), description: t("room.failed"), variant: "destructive" });
    } finally { setBusy(false); }
  }

  async function complete() {
    if (!editable || busy) return;
    setBusy(true);
    try {
      const { error } = await supabase.rpc("complete_order_with_payout", { _order_id: orderId });
      if (error) throw error;
      onUpdated({ status: "completed", progress_pct: 100 });
      toast({ title: t("orderDetail.toastOrderCompletedTitle") });
    } catch {
      toast({ title: t("orderDetail.toastCouldNotComplete"), description: t("room.failed"), variant: "destructive" });
    } finally { setBusy(false); }
  }

  return <section className="cv-room-panel">
    <div className="mb-3 flex items-center justify-between gap-2">
      <h2 className="text-lg font-semibold tracking-tight">{t("orderDetail.progressLabel")}</h2>
      <strong className="text-2xl tracking-tight tabular-nums">{pct}%</strong>
    </div>
    {editing ? <form onSubmit={save} className="space-y-3">
      <input type="range" min={0} max={100} step={5} aria-label={t("orderDetail.progressLabel")} value={editing.pct}
        className="block h-11 w-full cursor-pointer rounded accent-primary hover:brightness-110 focus-visible:ring-2 focus-visible:ring-ring"
        disabled={busy} onChange={event => setDraft({ ...editing, pct: event.target.valueAsNumber })}/>
      <label className="block text-sm font-medium">
        {t("orderDetail.estimatedCompletion")}
        <Input type="datetime-local" value={editing.eta} disabled={busy}
          onChange={event => setDraft({ ...editing, eta: event.target.value })} className="mt-2 min-h-11 min-w-0 max-w-full [color-scheme:dark]"/>
      </label>
      <p className="text-sm text-muted-foreground">{t("room.local")} · {Intl.DateTimeFormat().resolvedOptions().timeZone}</p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="min-h-11 flex-1" disabled={busy || (editing.pct===editing.initialPct && editing.eta===editing.initialEta)}>
          {busy ? <Loader2 aria-hidden className="motion-safe:animate-spin"/> : <Save aria-hidden/>}{t("common.save")}
        </Button>
        <Button type="button" className="min-h-11" variant="outline" disabled={busy} onClick={() => setDraft(undefined)}>{t("common.cancel")}</Button>
      </div>
    </form> : <>
      <Progress value={pct} aria-label={t("orderDetail.progressLabel")} className="h-2.5 motion-reduce:[&>div]:transition-none"/>
      {!completed && <div className="mt-4 flex items-start gap-2 text-sm text-muted-foreground">
        <CalendarClock className="mt-0.5 size-4 shrink-0" aria-hidden/>
        {etaAt ? <div>
          <p>{t(Date.parse(etaAt)<Date.now() ? "workflow.overdue" : "orderDetail.estimatedCompletion")}</p>
          <time className="font-medium text-foreground" dateTime={etaAt}>{new Date(etaAt).toLocaleString(language,{dateStyle:"medium",timeStyle:"short"})}</time>
        </div> : t("orderDetail.etaNotSet")}
      </div>}
      {(editable || onAdminComplete) && <div className="mt-5 flex flex-wrap gap-2">
        {editable && <Button className="h-auto min-h-11 flex-1 whitespace-normal px-3" disabled={busy}
          onClick={() => setDraft({ pct, eta: localTime(etaAt), initialPct: pct, initialEta: localTime(etaAt) })}>
          <SlidersHorizontal aria-hidden/>{t("orderDetail.updateProgress")}
        </Button>}
        {onAdminComplete ? <Button variant="outline" className="h-auto min-h-11 flex-1 whitespace-normal px-3"
          disabled={busy} onClick={onAdminComplete}><CheckCircle2 aria-hidden/>{t("orderDetail.markComplete")}</Button> :
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button className="h-auto min-h-11 flex-1 whitespace-normal px-3" disabled={busy} variant="outline">
              {busy ? <Loader2 aria-hidden className="motion-safe:animate-spin"/> : <CheckCircle2 aria-hidden/>}{t("orderDetail.markComplete")}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent className="max-w-[min(28rem,92vw)] rounded-xl motion-reduce:animate-none">
            <AlertDialogHeader>
              <AlertDialogTitle>{t("room.confirm")}</AlertDialogTitle>
              <AlertDialogDescription>{t("room.confirmBody")}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="gap-2">
              <AlertDialogCancel className="min-h-11">{t("common.cancel")}</AlertDialogCancel>
              <AlertDialogAction className="min-h-11" onClick={complete}>{t("orderDetail.markComplete")}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>}
      </div>}
    </>}
  </section>;
};
