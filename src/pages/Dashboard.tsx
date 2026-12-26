import { OrderTracker } from "@/components/OrderTracker";
import { SupportTickets } from "@/components/SupportTickets";
import { NotificationInbox } from "@/components/NotificationInbox";
import { SavedQuotes } from "@/components/SavedQuotes";
import { CustomerOrderList } from "@/components/CustomerOrderList";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useCustomerOrders } from "@/hooks/useCustomerOrders";
import { useAuth } from "@/hooks/useAuth";
import { Header } from "@/components/sections/Header";
import { Button } from "@/components/ui/button";
import "@/styles/dashboard.css";
import { Plus, ShieldCheck, Package, Bell, Bookmark, MessagesSquare, Settings } from "lucide-react";
import { MembershipPanel } from "@/components/MembershipPanel";
import { AdminCodeRedeem } from "@/components/AdminCodeRedeem";
import { ReferralPanel } from "@/components/ReferralPanel";
import { useLocale } from "@/i18n/LocaleContext";

const DashboardSession = () => {
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useLocale();
  const { orders, loading, error, refresh } = useCustomerOrders(user?.id);

  const activeOrders = orders.filter(item=>!item.closed_at && ["paid","in_progress"].includes(item.status));
  const active = activeOrders[0];
  return (
    <div className="min-h-screen bg-background">
      <Header variant="product" game={active?.game}/>
      <main id="main-content" className="container cv-workspace max-w-6xl py-6 sm:py-10">
        <div className="cv-dash-heading">
          <div>
            <h1>{t("dashboard.title")}</h1>
            <p>{t("dashboard.subtitle")}</p>
          </div>
          <div className="cv-dash-actions">
            {isAdmin && <Button variant="outline" asChild><Link to="/admin"><ShieldCheck aria-hidden/>{t("dashboard.admin")}</Link></Button>}
            <Button asChild variant={active?"outline":"default"}><Link to="/configure"><Plus aria-hidden/>{t("dashboard.newOrder")}</Link></Button>
          </div>
        </div>
        <nav className="cv-dash-links" aria-label={t("dashboard.title")}>
          {user&&!user.is_anonymous&&<Link to={{search:location.search,hash:"#notifications"}}><Bell aria-hidden/>{t("finish.notifications")}</Link>}
          <Link to={{search:location.search,hash:"#saved-quotes"}}><Bookmark aria-hidden/>{t("experience.savedQuotes")}</Link>
          <Link to={{search:location.search,hash:"#support-tickets"}}><MessagesSquare aria-hidden/>{t("experience.supportTickets")}</Link>
          <Link to="/coaching">{t("coachingPage.nav")}</Link>
          <Link to="/account"><Settings aria-hidden/>{t("accountSettings.title")}</Link>
        </nav>

        {!loading && !error && active && <OrderTracker orders={activeOrders} search={location.search}/>}
        {loading ? (
          <div role="status" aria-label={t("common.loading")} className="space-y-3 motion-safe:animate-pulse"><div className="h-28 rounded-2xl bg-card"/><div className="h-16 rounded-xl bg-muted"/><div className="h-16 rounded-xl bg-muted"/></div>
        ) : error ? (
          <div role="alert" className="rounded-2xl border border-border bg-card/60 p-8 text-center">
            <h2 className="text-lg font-bold">{t("orderFlow.ordersError")}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{t("orderFlow.ordersErrorHint")}</p>
            <Button type="button" variant="outline" className="mt-5" onClick={refresh}>{t("orderFlow.checkAgain")}</Button>
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card/60 px-5 py-10 text-center">
            <Package className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
            <h3 className="text-lg font-bold">{t("dashboard.noOrdersTitle")}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{t("dashboard.noOrdersSubtitle")}</p>
            <Button className="mt-5 min-h-11" onClick={() => navigate("/configure")}>{t("dashboard.startOrder")}</Button>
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
