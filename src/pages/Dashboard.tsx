import { OrderRoute } from "@/components/OrderRoute";
import { formatOrderTotal } from "@/lib/orderHelpers";
import { SupportTickets } from "@/components/SupportTickets";
import { NotificationInbox } from "@/components/NotificationInbox";
import { SavedQuotes } from "@/components/SavedQuotes";
import { CustomerOrderList } from "@/components/CustomerOrderList";
import { Link, useNavigate } from "react-router-dom";
import { useCustomerOrders } from "@/hooks/useCustomerOrders";
import { useAuth } from "@/hooks/useAuth";
import { Header } from "@/components/sections/Header";
import { Button } from "@/components/ui/button";
import { Loader2, Plus, ShieldCheck, Package } from "lucide-react";
import { MembershipPanel } from "@/components/MembershipPanel";
import { AdminCodeRedeem } from "@/components/AdminCodeRedeem";
import { ReferralPanel } from "@/components/ReferralPanel";
import { useLocale } from "@/i18n/LocaleContext";

const DashboardSession = () => {
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const { t, language } = useLocale();
  const { orders, loading, error, refresh } = useCustomerOrders(user?.id);

  const active = orders.find(item=>!item.closed_at && ["paid","in_progress"].includes(item.status));
  return (
    <div className="min-h-screen bg-background">
      <Header variant="product" game={active?.game}/>
      <main id="main-content" className="container max-w-6xl py-6 sm:py-10">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">{t("dashboard.title")}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{t("dashboard.subtitle")}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline"><Link to="/account">{t("accountSettings.title")}</Link></Button>
            <Button asChild variant="outline"><Link to="/coaching">{t("coachingPage.nav")}</Link></Button>
            {isAdmin && (
              <Button variant="outline" asChild className="gap-2">
                <Link to="/admin"><ShieldCheck className="h-4 w-4" /> {t("dashboard.admin")}</Link>
              </Button>
            )}
            <Button variant={active?"outline":"hero"} asChild className="min-h-11 gap-2">
              <Link to="/configure"><Plus className="h-4 w-4" /> {t("dashboard.newOrder")}</Link>
            </Button>
          </div>
        </div>

        {!loading && !error && active && <section data-boost-game={active.game} className="mb-7 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-accent/30 bg-card p-5">
          <div><h2 className="font-semibold text-accent">{t("access.active")} · {active.order_number}</h2>
          <p className="my-2 text-lg"><OrderRoute order={active}/></p>
          <p className="text-sm">{t("orderFlow.status."+active.status)} · {formatOrderTotal(active,language)}</p></div>
          <Button asChild variant="hero"><Link to={"/orders/"+active.id}>{t("checkoutSuccess.openOrder")}</Link></Button>
        </section>}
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
            <Button variant="hero" className="mt-5" onClick={() => navigate("/configure")}>{t("dashboard.startOrder")}</Button>
          </div>
        ) : (
          <CustomerOrderList key={user?.id} orders={orders} owner={user?.id} />
        )}
        <NotificationInbox />
        <SavedQuotes key={user?.id} />
        <SupportTickets />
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
      </main>
    </div>
  );
};

export default function Dashboard() { const { user } = useAuth(); return <DashboardSession key={user?.id || "guest"} />; }
