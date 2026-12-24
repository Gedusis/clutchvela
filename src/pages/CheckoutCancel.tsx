import {CopyValue} from "@/components/CopyValue";
import {isOrderId} from "@/lib/checkoutReturn";
import { Link, useSearchParams } from "react-router-dom";
import { Header } from "@/components/sections/Header";
import { Button } from "@/components/ui/button";
import { XCircle, ArrowLeft } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useCheckoutOrder } from "@/hooks/useCheckoutOrder";
import { cachedCalculatorPath, calculatorReturnPath } from "@/lib/checkoutReturn";
import { useLocale } from "@/i18n/LocaleContext";
import {BUNDLES} from '@/data/pricing';

function CheckoutCancelSession({ id }: { id: string | null }) {
  const { t } = useLocale();
  const { user } = useAuth();
  const { order, loading, error, refresh } = useCheckoutOrder(user ? id : null, false);
  const returnPath = order?.checkout_selection ? calculatorReturnPath(order.checkout_selection) : cachedCalculatorPath(id);
  const game = order?.game || BUNDLES.find(bundle=>returnPath.split('?')[0]==='/bundles/'+bundle.id)?.game || new URLSearchParams(returnPath.split("?")[1]?.split("#")[0]).get("game");
  return (
    <div data-boost-game={game === "cs2" ? "cs2" : "valorant"} className="min-h-screen bg-background">
      <Header variant="product" game={game==="cs2"?"cs2":"valorant"}/>
      <main id="main-content" className="container max-w-2xl py-16">
        <section className="rounded-3xl border border-border bg-card/70 p-6 text-center sm:p-10">
          <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-full bg-accent/10 text-accent"><XCircle className="h-9 w-9" /></div>
          <h1 className="text-3xl font-extrabold tracking-tight">{t("checkoutCancel.title")}</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t("orderFlow.cancelHint")}</p>
          <p className="my-4 text-sm">{t('orderGuide.cancel')}</p>
          {isOrderId(id)&&<CopyValue value={order?.order_number||id} label={t('orderGuide.reference')}/>}
          {loading && <p role="status" className="mt-4 text-sm text-muted-foreground">{t("common.loading")}</p>}
          {error && <div role="alert" className="mt-4 text-sm"><p>{t("orderFlow.restoreError")}</p><Button type="button" variant="outline" className="mt-3" onClick={refresh}>{t("orderFlow.checkAgain")}</Button></div>}
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Button asChild variant={order?"hero":"outline"}><Link to={returnPath}><ArrowLeft className="mr-1 h-4 w-4" />{t(returnPath.startsWith('/bundles/')?'checkoutContinuity.backBundle':"checkoutCancel.backToCalculator")}</Link></Button>
            {order && <Button asChild variant="outline"><Link to={`/orders/${order.id}`}>{t("checkoutSuccess.openOrder")}</Link></Button>}
            {user&&<Button asChild variant="outline"><Link to="/dashboard">{t("checkoutCancel.goToDashboard")}</Link></Button>}
            <Button asChild variant={order?"outline":"hero"}><Link to={"/contact?topic=Checkout+support"+(order?"&order="+encodeURIComponent(order.order_number):"")}>{t('orderFlow.support')}</Link></Button>
          </div>
        </section>
      </main>
    </div>
  );
}
export default function CheckoutCancel() { const [params] = useSearchParams(); const { user } = useAuth(); const id = params.get("order"); return <CheckoutCancelSession key={(user?.id || "guest") + ":" + id} id={id} />; }
