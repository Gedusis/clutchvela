import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { CalendarClock, Loader2, Save, CheckCircle2 } from "lucide-react";
import { useLocale } from "@/i18n/LocaleContext";

interface Props {
  orderId: string;
  progressPct: number;
  etaAt: string | null;
  status: string;
  canEdit: boolean;
  onUpdated: (patch: { progress_pct?: number; eta_at?: string | null; status?: string }) => void;
}

/** Combined ETA + progress card. Read-only for customers, editable for booster/admin. */
export const OrderProgress = ({ orderId, progressPct, etaAt, status, canEdit, onUpdated }: Props) => {
  const { toast } = useToast();
  const { t } = useLocale();
  const [pct, setPct] = useState(progressPct);
  const [eta, setEta] = useState(etaAt ? new Date(etaAt).toISOString().slice(0, 16) : "");
  const [saving, setSaving] = useState(false);
  const [completing, setCompleting] = useState(false);

  const isComplete = status === "completed";
  const etaDate = etaAt ? new Date(etaAt) : null;
  const etaLabel = etaDate
    ? etaDate > new Date()
      ? t("orderDetail.etaEstCompletion").replace("{value}", etaDate.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }))
      : t("orderDetail.etaPast")
    : t("orderDetail.etaNotSet");

  const save = async () => {
    setSaving(true);
    const patch: { progress_pct: number; eta_at: string | null; status?: "in_progress" } = {
      progress_pct: pct,
      eta_at: eta ? new Date(eta).toISOString() : null,
    };
    if (status === "paid" && pct > 0) patch.status = "in_progress";
    const { error } = await supabase.from("orders").update(patch).eq("id", orderId);
    setSaving(false);
    if (error) { toast({ title: t("orderDetail.toastCouldNotUpdate"), description: error.message, variant: "destructive" }); return; }
    toast({ title: t("orderDetail.toastProgressUpdated") });
    onUpdated(patch);
  };

  const complete = async () => {
    setCompleting(true);
    const { data, error } = await supabase.rpc("complete_order_with_payout", { _order_id: orderId });
    setCompleting(false);
    if (error) { toast({ title: t("orderDetail.toastCouldNotComplete"), description: error.message, variant: "destructive" }); return; }
    toast({ title: t("orderDetail.toastOrderCompletedTitle"), description: t("orderDetail.toastOrderCompletedDesc").replace("{value}", `€${Number(data ?? 0).toFixed(2)}`) });
    onUpdated({ status: "completed", progress_pct: 100 });
    setPct(100);
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="mb-3 flex items-center justify-between">
        <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{t("orderDetail.progressLabel")}</div>
        <div className="text-sm font-bold">{pct}%</div>
      </div>
      <Progress value={pct} aria-label={t("orderDetail.progressLabel")} className="h-2" />
      <div className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
        <CalendarClock className="h-3.5 w-3.5" /> {etaLabel}
      </div>

      {canEdit && !isComplete && (
        <div className="mt-4 space-y-3 border-t border-border pt-4">
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{t("orderDetail.updateProgress")}</label>
            <Slider value={[pct]} onValueChange={(v) => setPct(v[0])} min={0} max={100} step={5} className="mt-2" />
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{t("orderDetail.estimatedCompletion")}</label>
            <Input type="datetime-local" value={eta} onChange={(e) => setEta(e.target.value)} className="mt-1" />
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="hero" className="flex-1 gap-1.5" onClick={save} disabled={saving}>
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} {t("core.save")}
            </Button>
            <Button size="sm" variant="outline" className="gap-1.5" onClick={complete} disabled={completing}>
              {completing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />} {t("orderDetail.markComplete")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
