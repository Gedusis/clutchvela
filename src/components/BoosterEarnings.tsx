import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { usePayouts, totalCents } from "@/hooks/usePayouts";
import { useAuth } from "@/hooks/useAuth";
import { formatBilledAmount } from "@/lib/orderHelpers";
import { Wallet, TrendingUp, Clock, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/i18n/LocaleContext";

/** Booster earnings dashboard — shows pending/paid totals + recent payouts. */
export const BoosterEarnings = () => {
  const { t,language } = useLocale();
  const { user } = useAuth();
  const {rows,loading,failed,refresh} = usePayouts(false,user?.id);
  const pending = totalCents(rows.filter(row=>row.status==="pending"));
  const paid = totalCents(rows.filter(row=>row.status==="paid"));
  const eur = (amount:number)=>formatBilledAmount(amount,"EUR",language);
  const date = (value:string)=>new Date(value).toLocaleDateString(language,{dateStyle:"medium"});

  return (
    <section className="cv-earnings">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="flex items-center gap-2"><Wallet size={20} aria-hidden/>{t("earnings.title")}</h2>
        {!failed && <Button variant="outline" className="min-h-11" disabled={loading} onClick={refresh}>{t("adminDesign.refresh")}</Button>}
      </div>
      {loading ? <p className="cv-portal-empty" role="status">{t("common.loading")}</p> :
        failed ? <div role="alert" className="flex flex-wrap items-center gap-3">
          {t("workspace.noEarnings")}<Button variant="outline" className="min-h-11" onClick={refresh}>{t("common.tryAgain")}</Button>
        </div> : <>
      <div className="cv-earnings-summary">
        <Stat icon={Clock} label={t("earnings.pendingPayout")} value={eur(pending/100)} accent="text-accent" />
        <Stat icon={CheckCircle2} label={t("earnings.paidOut")} value={eur(paid/100)} accent="text-success" />
        <Stat icon={TrendingUp} label={t("earnings.lifetimeEarned")} value={eur((pending+paid)/100)} />
      </div>

      <h3 className="mt-6 font-semibold">{t("workspace.payoutHistory")}</h3>
      {rows.length===0 ? <p className="py-5 text-sm text-muted-foreground">{t("earnings.noEarnings")}</p> :
        <ul className="mt-2 divide-y divide-border border-y border-border text-sm">
          {rows.map(row=><li key={row.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3 tabular-nums">
            <div className="min-w-0 flex-1 basis-36">
              {row.order_number ? <Link className="context-link inline-flex min-h-11 items-center font-mono font-semibold"
                to={"/orders/"+row.order_id}>{row.order_number}</Link> :
                <span className="font-mono [overflow-wrap:anywhere]">{row.order_id}</span>}
              <p className="text-xs text-muted-foreground">{date(row.created_at)}</p>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-1 text-muted-foreground">
              <p>{t("earnings.colGross")} · {eur(row.gross_amount)}</p>
              <p>{t("earnings.colFee")} · {eur(row.platform_fee)}</p>
            </div>
            <div className="ml-auto text-right">
              <strong className="text-base">{eur(row.net_amount)}</strong>
              <p className={row.status==="paid"?"text-success":"text-accent"}>
                {t(row.status==="paid"?"earnings.statusPaid":"earnings.statusPending")}
                {row.paid_at && <time dateTime={row.paid_at}> · {date(row.paid_at)}</time>}
              </p>
            </div>
          </li>)}
        </ul>}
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
