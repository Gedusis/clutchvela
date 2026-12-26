import { OrderRoute } from "@/components/OrderRoute";
import {CopyValue} from "@/components/CopyValue";
import {formatOrderTotal} from "@/lib/orderHelpers";
import {isOrderId} from "@/lib/checkoutReturn";
import { useLocale } from "@/i18n/LocaleContext";
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useCheckoutOrder } from "@/hooks/useCheckoutOrder";
import { Header } from "@/components/sections/Header";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Clock3, ArrowRight, Loader2 } from "lucide-react";
import "@/styles/receipt-admin.css";
import { readSessionValue, writeSessionValue } from "@/lib/supportState";
import {clearConfirmedCheckoutDetails} from '@/lib/checkoutDetails';

function CheckoutSuccessSession() {
  const { id } = useParams();
  const { t, language } = useLocale();
  const { user } = useAuth();
  const { order, loading, error, polling, refresh } = useCheckoutOrder(id);
  const [linkState, setLinkState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const linkLock = useRef(false);
  const confirmed = Boolean(order && ["paid", "in_progress", "completed"].includes(order.status));

  useEffect(() => {
    if(confirmed&&id)clearConfirmedCheckoutDetails(id);
    if (confirmed && readSessionValue("cv-checkout-id") === id) {
      writeSessionValue("cv-checkout-id", "");
      writeSessionValue("cv-checkout-hash", "");
    }
  }, [confirmed, id]);

  async function saveGuestOrder() {
    if (linkLock.current || !order?.contact_email) return;
    linkLock.current = true;
    setLinkState("sending");
    try {
      const { error } = await supabase.auth.updateUser({ email: order.contact_email }, { emailRedirectTo: location.origin + "/reset-password" });
      if (error) throw error;
      setLinkState("sent");
    } catch { setLinkState("error"); }
    finally { linkLock.current = false; }
  }

  return (
    <div data-boost-game={order?.game === "cs2" ? "cs2" : "valorant"} className="min-h-screen bg-background">
      <Header variant="product" game={order?.game==="cs2"?"cs2":"valorant"}/>
      <main id="main-content" className="container max-w-2xl py-16">
        {loading ? <div role="status" aria-label={t("common.loading")} className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-accent" /></div>
          : error || !confirmed ? (
            <section className="rounded-3xl border border-border bg-card/70 p-6 text-center sm:p-10">
              <Clock3 className="mx-auto mb-4 h-10 w-10 text-accent" aria-hidden />
              <h1 className="text-2xl font-extrabold">{t(error ? "orderFlow.checkError" : order?.status === "pending" ? "orderFlow.waiting" : order ? "orderFlow.status." + order.status : "orderFlow.unavailable")}</h1>
              <p role="status" className="mt-3 text-sm leading-relaxed text-muted-foreground">{t(error ? "orderFlow.checkErrorHint" : order?.status === "pending" ? polling ? "orderFlow.waitingHint" : "orderFlow.waitingLong" : order ? "orderFlow.viewCurrent" : "orderFlow.unavailableHint")}</p>
              {isOrderId(id)&&<div className="mt-4"><CopyValue label={t('orderGuide.reference')} value={order?.order_number||id}/></div>}
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                {order && order.status!=="pending" && <Button asChild><Link to={"/orders/"+order.id}>{t("checkoutSuccess.openOrder")}</Link></Button>}
                <Button type="button" variant={polling||error?"hero":"outline"} onClick={refresh}>{t("orderFlow.checkAgain")}</Button>
                {!polling&&<Button asChild variant={error?"outline":"hero"}><Link to={"/contact?topic=Checkout+support"+(order?.order_number?"&order="+encodeURIComponent(order.order_number):"")}>{t("orderFlow.support")}</Link></Button>}
              </div>
            </section>
          ) : order && (
            <section className="cv-receipt p-6 text-center sm:p-10">
              <div className="cv-receipt-check mx-auto mb-6 grid h-16 w-16 place-items-center rounded-full bg-success/15 text-success"><CheckCircle2 className="h-9 w-9" /></div>
              <h1 className="text-3xl font-extrabold tracking-tight">{t("checkoutSuccess.orderConfirmed")}</h1>
              <p className="mt-2 text-muted-foreground">{t("orderFlow.confirmedBody").replace("{value}", order.order_number)}</p>
              <CopyValue label={t('orderGuide.reference')} value={order.order_number}/>
              <dl className="mt-7 grid gap-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card/60 p-3"><dt className="text-muted-foreground">{t("productFlow.service")}</dt><dd className="text-left sm:text-right"><OrderRoute order={order}/></dd></div>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card/60 p-3"><dt className="text-muted-foreground">{t("checkoutSuccess.totalPaid")}</dt><dd className="text-xl font-extrabold tabular-nums text-foreground">{formatOrderTotal(order,language)}</dd></div>
              </dl>
              <div className="mt-6 rounded-xl border border-border bg-background/30 p-5 text-left">
                <h2 className="mb-3 font-semibold">{t("experience.nextSteps")}</h2>
                <ol className="cv-receipt-steps list-decimal space-y-3 pl-5 text-sm leading-relaxed text-muted-foreground">{["stepAssigned", "stepChat", "stepTrack"].map(key => <li key={key}>{t("experience." + key)}</li>)}</ol>
              </div>
              {user?.is_anonymous && <div className="mt-6">
                <Button type="button" variant="outline" disabled={linkState === "sending" || linkState === "sent"} onClick={() => void saveGuestOrder()}>{t(linkState === "sending" ? "orderFlow.linking" : "orderFlow.saveEmail")}</Button>
                {linkState === "sent" && <p role="status" className="mt-3 text-sm text-muted-foreground">{t("orderFlow.linkSent")}</p>}
                {linkState === "error" && <p role="alert" className="mt-3 text-sm text-destructive">{t("orderFlow.linkError")}</p>}
              </div>}
              <div className="mt-7 flex flex-wrap justify-center gap-3">
                <Button asChild variant="hero"><Link to={`/orders/${order.id}`}>{t("checkoutSuccess.openOrder")} <ArrowRight className="ml-1 h-4 w-4" /></Link></Button>
                <Button asChild variant="outline"><Link to="/dashboard">{t("checkoutSuccess.goToDashboard")}</Link></Button>
              </div>
            </section>
          )}
      </main>
    </div>
  );
}
export default function CheckoutSuccess() { const { id } = useParams(); const { user } = useAuth(); return <CheckoutSuccessSession key={(user?.id || "guest") + ":" + id} />; }
