import { SupportTickets } from "@/components/SupportTickets";
import { NotificationInbox } from "@/components/NotificationInbox";
import { SavedQuotes } from "@/components/SavedQuotes";
import { Link, useNavigate } from "react-router-dom";
import { useCustomerOrders } from "@/hooks/useCustomerOrders";
import { useAuth } from "@/hooks/useAuth";
import { Header } from "@/components/sections/Header";
import { Button } from "@/components/ui/button";
import { Loader2, Plus, ShieldCheck, Package } from "lucide-react";
import { STATUS_STYLES } from "@/lib/orderHelpers";
import { formatEUR } from "@/data/pricing";
import { cn } from "@/lib/utils";
import { MembershipPanel } from "@/components/MembershipPanel";
import { AdminCodeRedeem } from "@/components/AdminCodeRedeem";
import { ReferralPanel } from "@/components/ReferralPanel";
import { useLocale } from "@/i18n/LocaleContext";

const DashboardSession = () => {
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const { t } = useLocale();
  const { orders, loading, error, refresh } = useCustomerOrders(user?.id);

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main id="main-content" className="container py-10">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">{t("dashboard.title")}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{t("dashboard.subtitle")}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline"><Link to="/coaching-studio">{t("training.studio")}</Link></Button>
            {isAdmin && (
              <Button variant="outline" asChild className="gap-2">
                <Link to="/admin"><ShieldCheck className="h-4 w-4" /> {t("dashboard.admin")}</Link>
              </Button>
            )}
            <Button variant="hero" asChild className="gap-2">
              <Link to="/#calculator"><Plus className="h-4 w-4" /> {t("dashboard.newOrder")}</Link>
            </Button>
          </div>
        </div>

        <div className="mb-6">
          <MembershipPanel />
        </div>

        <div className="mb-6">
          <ReferralPanel />
        </div>

        {!isAdmin && (
          <div className="mb-6">
            <AdminCodeRedeem />
          </div>
        )}

        {loading ? (
          <div role="status" aria-label={t("common.loading")} className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-accent" /></div>
        ) : error ? (
          <div role="alert" className="rounded-2xl border border-border bg-card/60 p-8 text-center">
            <h2 className="text-lg font-bold">{t("orderFlow.ordersError")}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{t("orderFlow.ordersErrorHint")}</p>
            <Button type="button" variant="outline" className="mt-5" onClick={refresh}>{t("orderFlow.checkAgain")}</Button>
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card/40 p-14 text-center">
            <Package className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
            <h3 className="text-lg font-bold">{t("dashboard.noOrdersTitle")}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{t("dashboard.noOrdersSubtitle")}</p>
            <Button variant="hero" className="mt-5" onClick={() => navigate("/#calculator")}>{t("dashboard.startOrder")}</Button>
          </div>
        ) : (
          <div className="grid gap-3">
            {orders.map((o) => {
              const style = STATUS_STYLES[o.status] ?? STATUS_STYLES.pending;
              return (
                <Link
                  key={o.id}
                  to={`/orders/${o.id}`}
                  className="group flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5 transition-all hover:border-accent/50 hover:shadow-[var(--glow-accent)]"
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span className="font-mono font-semibold text-foreground">{o.order_number}</span>
                      <span>·</span>
                      <span className="capitalize">{o.game}</span>
                      <span>·</span>
                      <span>{o.region} · {o.mode}</span>
                    </div>
                    <div className="mt-1 text-base font-bold">
                      {o.from_rank} <span className="text-muted-foreground">→</span> {o.to_rank}
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className={cn("rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-wider", style.className)}>
                      {t("orderFlow.status." + o.status)}
                    </span>
                    <div className="text-xl font-extrabold text-success">{formatEUR(Number(o.total_price))}</div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
        <NotificationInbox />
        <SavedQuotes />
        <SupportTickets />
      </main>
    </div>
  );
};

export default function Dashboard() { const { user } = useAuth(); return <DashboardSession key={user?.id || "guest"} />; }
