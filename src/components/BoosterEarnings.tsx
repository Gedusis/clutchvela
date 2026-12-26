import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { formatEUR } from "@/data/pricing";
import { Wallet, TrendingUp, Clock, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { boundedRead } from "@/lib/boundedRead";
import { useLocale } from "@/i18n/LocaleContext";

interface EarningRow {
  id: string;
  order_id: string;
  gross_amount: number;
  platform_fee: number;
  net_amount: number;
  status: string;
  created_at: string;
  paid_at: string | null;
}

/** Booster earnings dashboard — shows pending/paid totals + recent payouts. */
export const BoosterEarnings = () => {
  const { t,language } = useLocale();
  const { user } = useAuth();
  const [rows, setRows] = useState<EarningRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [failed,setFailed] = useState(false);
  const [retry,setRetry] = useState(0);
  const id = user?.id;
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    setLoading(true);
    setFailed(false);
    void boundedRead(signal=>supabase.from("booster_earnings")
      .select("id, order_id, gross_amount, platform_fee, net_amount, status, created_at, paid_at")
      .eq("booster_id",id).order("created_at",{ascending:false}).abortSignal(signal),controller.signal)
      .then(({data,error})=>{
        if(controller.signal.aborted) return;
        if(error) throw error;
        setRows(data ?? []);
      }).catch(()=>{if(!controller.signal.aborted) setFailed(true);})
      .finally(()=>{if(!controller.signal.aborted) setLoading(false);});
    return ()=>controller.abort();
  },[id,retry]);

  const pending = rows.filter((r) => r.status === "pending").reduce((s, r) => s + Number(r.net_amount), 0);
  const paid = rows.filter((r) => r.status === "paid").reduce((s, r) => s + Number(r.net_amount), 0);
  const lifetime = pending + paid;

  const statusLabel = (status: string) => {
    if (status === "paid") return t("earnings.statusPaid");
    if (status === "pending") return t("earnings.statusPending");
    return status;
  };

  return (
    <section className="cv-earnings">
      <h2 className="flex items-center gap-2"><Wallet size={20} aria-hidden/>{t("earnings.title")}</h2>
      {loading ? <p className="cv-portal-empty" role="status">{t("common.loading")}</p> :
        failed ? <div role="alert" className="flex flex-wrap items-center gap-3">
          {t("workspace.noEarnings")}<Button variant="outline" onClick={()=>setRetry(value=>value+1)}>{t("common.tryAgain")}</Button>
        </div> : <>
      <div className="cv-earnings-summary">
        <Stat icon={Clock} label={t("earnings.pendingPayout")} value={formatEUR(pending)} accent="text-accent" />
        <Stat icon={CheckCircle2} label={t("earnings.paidOut")} value={formatEUR(paid)} accent="text-success" />
        <Stat icon={TrendingUp} label={t("earnings.lifetimeEarned")} value={formatEUR(lifetime)} />
      </div>

      <div className="mt-4 overflow-x-auto" role="region" aria-label={t("workspace.payoutHistory")} tabIndex={0}>
        {rows.length === 0 ? (
          <div className="p-6 text-center text-sm text-muted-foreground">
            {t("earnings.noEarnings")}
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="border-b border-border bg-background/40 text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="p-3 text-left">{t("earnings.colDate")}</th>
                <th className="p-3 text-left">{t("earnings.colOrder")}</th>
                <th className="p-3 text-right">{t("earnings.colGross")}</th>
                <th className="p-3 text-right">{t("earnings.colFee")}</th>
                <th className="p-3 text-right">{t("earnings.colNet")}</th>
                <th className="p-3 text-left">{t("earnings.colStatus")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-border/50 last:border-0">
                  <td className="p-3 text-xs text-muted-foreground">{new Date(r.created_at).toLocaleDateString(language)}</td>
                  <td className="p-3 font-mono text-xs">{r.order_id.slice(0, 8)}</td>
                  <td className="p-3 text-right">{formatEUR(Number(r.gross_amount))}</td>
                  <td className="p-3 text-right text-muted-foreground">−{formatEUR(Number(r.platform_fee))}</td>
                  <td className="p-3 text-right font-bold text-success">{formatEUR(Number(r.net_amount))}</td>
                  <td className="p-3">
                    <span className={cn(
                      "rounded-md border px-2 py-1 text-xs font-semibold whitespace-nowrap",
                      r.status === "paid"
                        ? "border-success/30 bg-success/15 text-success"
                        : "border-accent/30 bg-accent/15 text-accent",
                    )}>{statusLabel(r.status)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      </>}
    </section>
  );
};

const Stat = ({ icon: Icon, label, value, accent = "text-foreground" }: { icon: React.ElementType; label: string; value: string; accent?: string }) => (
  <div>
    <div className="flex items-center justify-between">
      <div className="text-sm font-medium text-muted-foreground">{label}</div>
      <Icon className="h-4 w-4 text-muted-foreground" />
    </div>
    <div className={cn("mt-1 text-2xl font-bold tabular-nums tracking-tight", accent)}>{value}</div>
  </div>
);
