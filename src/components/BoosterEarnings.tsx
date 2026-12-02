import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { formatEUR } from "@/data/pricing";
import { Wallet, TrendingUp, Clock, CheckCircle2, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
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
  const { t } = useLocale();
  const { user } = useAuth();
  const [rows, setRows] = useState<EarningRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase
        .from("booster_earnings")
        .select("id, order_id, gross_amount, platform_fee, net_amount, status, created_at, paid_at")
        .eq("booster_id", user.id)
        .order("created_at", { ascending: false });
      setRows((data ?? []) as EarningRow[]);
      setLoading(false);
    })();
  }, [user]);

  const pending = rows.filter((r) => r.status === "pending").reduce((s, r) => s + Number(r.net_amount), 0);
  const paid = rows.filter((r) => r.status === "paid").reduce((s, r) => s + Number(r.net_amount), 0);
  const lifetime = pending + paid;

  const statusLabel = (status: string) => {
    if (status === "paid") return t("earnings.statusPaid");
    if (status === "pending") return t("earnings.statusPending");
    return status;
  };

  return (
    <section className="mt-10">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-muted-foreground">
        <Wallet className="h-4 w-4" /> {t("earnings.title")}
      </h2>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat icon={Clock} label={t("earnings.pendingPayout")} value={formatEUR(pending)} accent="text-accent" />
        <Stat icon={CheckCircle2} label={t("earnings.paidOut")} value={formatEUR(paid)} accent="text-success" />
        <Stat icon={TrendingUp} label={t("earnings.lifetimeEarned")} value={formatEUR(lifetime)} />
      </div>

      <div className="mt-4 overflow-x-auto rounded-2xl border border-border bg-card">
        {loading ? (
          <div className="flex justify-center p-8"><Loader2 className="h-5 w-5 animate-spin text-accent" /></div>
        ) : rows.length === 0 ? (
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
                  <td className="p-3 text-xs text-muted-foreground">{new Date(r.created_at).toLocaleDateString()}</td>
                  <td className="p-3 font-mono text-xs">{r.order_id.slice(0, 8)}</td>
                  <td className="p-3 text-right">{formatEUR(Number(r.gross_amount))}</td>
                  <td className="p-3 text-right text-muted-foreground">−{formatEUR(Number(r.platform_fee))}</td>
                  <td className="p-3 text-right font-bold text-success">{formatEUR(Number(r.net_amount))}</td>
                  <td className="p-3">
                    <span className={cn(
                      "rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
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
    </section>
  );
};

const Stat = ({ icon: Icon, label, value, accent = "text-foreground" }: { icon: React.ElementType; label: string; value: string; accent?: string }) => (
  <div className="rounded-2xl border border-border bg-card p-4">
    <div className="flex items-center justify-between">
      <div className="text-xs uppercase text-muted-foreground">{label}</div>
      <Icon className="h-4 w-4 text-muted-foreground" />
    </div>
    <div className={cn("mt-1 text-2xl font-bold", accent)}>{value}</div>
  </div>
);
