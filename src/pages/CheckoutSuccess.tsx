import { useLocale } from "@/i18n/LocaleContext";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Header } from "@/components/sections/Header";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Mail, MessageCircle, ArrowRight, Loader2 } from "lucide-react";
import { formatEUR } from "@/data/pricing";
import type { OrderRow } from "@/lib/orderHelpers";

const CheckoutSuccess = () => {
  const { id } = useParams();
  const {t}=useLocale();
  const {user} = useAuth();
  const [linkStatus,setLinkStatus] = useState("");
  async function saveGuestOrder(email:string) {
    setLinkStatus("Sending…");
    const {error}=await supabase.auth.updateUser({email},{emailRedirectTo:location.origin + "/reset-password"});
    setLinkStatus(error ? "Email linking is unavailable. Contact support with your order number." : "Check your email to confirm the address and choose a password.");
  }
  const [order, setOrder] = useState<OrderRow | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    if (sessionStorage.getItem("cv-checkout-id") === id) sessionStorage.removeItem("cv-checkout-id");
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    let attempts = 0;
    async function refresh() {
      const {data} = await supabase.from("orders").select("*").eq("id",id!).maybeSingle();
      if (!active) return;
      setOrder(data as OrderRow | null);
      setLoading(false);
      if (data?.status === "pending" && ++attempts < 30) timer=setTimeout(refresh,2000);
    }
    void refresh();
    return () => {active=false;clearTimeout(timer);};
  }, [id]);

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main id="main-content" className="container max-w-2xl py-16">
        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-accent" /></div>
        ) : !order || !["paid","in_progress","completed"].includes(order.status) ? (
          <div className="text-center"><h1>{order?.status === "pending" ? "Waiting for payment confirmation" : "Order unavailable"}</h1><Link to="/dashboard">View your orders</Link></div>
        ) : (
          <div className="rounded-3xl border border-success/30 bg-gradient-to-br from-success/10 via-card to-card p-10 text-center">
            <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-full bg-success/20 text-success">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight">Order confirmed!</h1>
            <p className="mt-2 text-muted-foreground">
              Thanks{order ? <> — your order <span className="font-mono font-bold text-foreground">{order.order_number}</span> is in the queue.</> : "."}
            </p>
            {order && (
              <div className="mx-auto mt-6 grid max-w-sm gap-3 text-sm">
                <div className="flex items-center justify-between rounded-xl border border-border bg-card/60 p-3">
                  <span className="text-muted-foreground">Boost</span>
                  <span className="font-bold">{order.from_rank} → {order.to_rank}</span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-border bg-card/60 p-3">
                  <span className="text-muted-foreground">Total paid</span>
                  <span className="font-extrabold text-success">{formatEUR(Number(order.total_price))}</span>
                </div>
              </div>
            )}
            <div className="mt-6 rounded-xl border border-border bg-background/30 p-5 text-left">
              <h2 className="mb-3 font-semibold">{t("experience.nextSteps")}</h2>
              <ol className="list-decimal space-y-2 pl-5 text-sm text-muted-foreground">{["stepAssigned","stepChat","stepTrack"].map(key=><li key={key}>{t("experience."+key)}</li>)}</ol>
            </div>
            {user?.is_anonymous && <div className="mt-6"><Button variant="outline" disabled={Boolean(linkStatus)} onClick={()=>saveGuestOrder(order.contact_email)}>Save this order to my email</Button>{linkStatus && <p role="status">{linkStatus}</p>}</div>}
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              {order && (
                <Button asChild variant="hero">
                  <Link to={`/orders/${order.id}`}>Open order <ArrowRight className="ml-1 h-4 w-4" /></Link>
                </Button>
              )}
              <Button asChild variant="outline"><Link to="/dashboard">Go to dashboard</Link></Button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default CheckoutSuccess;