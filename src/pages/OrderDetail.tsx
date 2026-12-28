import { OrderRoute } from "@/components/OrderRoute";
import { subscribeWithSnapshot } from "@/lib/realtimeSnapshot";
import { OrderAttachments } from "@/components/OrderAttachments";
import { OrderChat } from "@/components/OrderChat";
import { mergeOrderMessages } from "@/lib/orderChat";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Header } from "@/components/sections/Header";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Loader2, Lock, Eye, EyeOff } from "lucide-react";
import { formatOrderTotal, sharedOrderFields, STATUS_STYLES, type OrderRow } from "@/lib/orderHelpers";
import type { Tables } from "@/integrations/supabase/types";
import { cn } from "@/lib/utils";
import { OrderTimeline } from "@/components/OrderTimeline";
import { ReviewForm } from "@/components/ReviewForm";
import { OrderTip } from "@/components/OrderTip";
import { OrderProgress } from "@/components/OrderProgress";
import {OrderNextStep} from '@/components/OrderWorkflow';
import { useLocale } from "@/i18n/LocaleContext";
import { dashboardReturnPath } from "@/lib/orderFilters";

type Msg = Tables<"order_messages">;

const OrderDetailSession = () => {
  const { id } = useParams();
  const { user, isAdmin, isBooster } = useAuth();
  const navigate = useNavigate();
  const where = useLocation();
  const dashboardPath = dashboardReturnPath(where.state?.dashboardSearch);
  const { toast } = useToast();
  const { t, language } = useLocale();
  const [order, setOrder] = useState<OrderRow | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasLogin,setHasLogin] = useState(false);
  const [creds, setCreds] = useState<{ username: string | null; password: string | null } | null>(null);
  const [showPwd, setShowPwd] = useState(false);
  const [credsLoading, setCredsLoading] = useState(false);
  const [loadError,setLoadError] = useState(false);
  const [retry,setRetry] = useState(0);

  useEffect(() => {
    if (!id || !user) return;
    let active = true;
    setOrder(null);
    setMessages([]);
    setLoading(true);
    setCreds(null);
    setShowPwd(false);
    const load = async () => {
      try { const [{ data: o,error:orderError }, { data: m,error:messageError }] = await Promise.all([
        supabase.from("orders").select(sharedOrderFields).eq("id", id).maybeSingle(),
        supabase.from("order_messages").select("*").eq("order_id", id).order("created_at"),
      ]);
      if (!active) return;
      if(orderError || messageError) throw orderError || messageError;
      setLoadError(false);
      if (!o) {
        toast({ title: t("orderDetail.orderNotFound"), variant: "destructive" });
        navigate("/dashboard");
        return;
      }
      setOrder(previous => previous?.id===o.id && previous.updated_at>o.updated_at ? previous : o as OrderRow);
      setMessages(previous=>mergeOrderMessages(previous,m??[]));
      if (o.mode==="solo") {
        void Promise.resolve(supabase.rpc("order_has_login", {_order_id:o.id}))
          .then(({data,error})=>{ if(active && !error) setHasLogin(data===true); }).catch(()=>{});
      }
      setLoading(false);
      } catch {if(active){setLoadError(true);setLoading(false);}}
    };
    load();

    const ch = supabase
      .channel(`order-${id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "order_messages", filter: `order_id=eq.${id}` }, (payload) => {
        const message = payload.new as Msg;
        if (active && message?.id) setMessages(prev=>mergeOrderMessages(prev,[message]));
      })
      .on("postgres_changes", {event:"UPDATE",schema:"public",table:"orders",filter:`id=eq.${id}`}, ({new:row}) => {
        if (active) setOrder(row as OrderRow);
      })
      ;
    subscribeWithSnapshot(ch,load);
    return () => { active=false; supabase.removeChannel(ch); };
  }, [id, user, navigate, toast, t,retry]);

  useEffect(() => {
    if (!loading && (where.hash.startsWith("#message-") || where.hash === "#order-chat")) {
      document.getElementById(where.hash.slice(1))?.scrollIntoView?.({ block: "center" });
    }
  }, [loading, where.hash]);

  if (loading) return <div role="status" aria-label={t("common.loading")} className="flex min-h-screen items-center justify-center bg-background"><Loader2 aria-hidden className="h-6 w-6 animate-spin text-accent" /></div>;
  if(loadError && !order) return <div className="min-h-screen bg-background"><Header/><main id="main-content" className="container py-16"><p role="alert" className="mb-5 text-muted-foreground">{t("experience.loadError")}</p><Button onClick={()=>setRetry(current=>current+1)}>{t("common.tryAgain")}</Button><Button asChild variant="outline" className="ml-3"><Link to="/dashboard">{t("orderDetail.backToDashboard")}</Link></Button></main></div>;
  if (!order) return null;

  const style = STATUS_STYLES[order.status] ?? STATUS_STYLES.pending;
  const canPostUpdate = !!user && (isAdmin || (isBooster && order.booster_id === user.id));
  const selection = new URLSearchParams(order.checkout_selection ?? "");
  const requestClip = user?.id===order.user_id && ["paid","in_progress"].includes(order.status) &&
    ["faceit","coaching"].includes(selection.get("service")??"") && selection.get("focus")==="analysis";
  const canReview = !!user && order.user_id === user.id && order.status === "completed";
  const isAssignedBooster = !!user && isBooster && order.booster_id === user.id;
  const canRevealCreds = (isAssignedBooster && order.mode === "solo") || isAdmin || order.user_id === user?.id;

  const loadCreds = async () => {
    if (creds || credsLoading) return;
    setCredsLoading(true);
    try {const { data,error } = await supabase.rpc("get_order_credentials", { _order_id: order.id });
    if(error) throw error;
    const row = Array.isArray(data) ? data[0] : null;
    setCreds({ username: row?.account_username ?? null, password: row?.account_password ?? null });
    }catch(error){toast({title:t("common.error"),description:error instanceof Error?error.message:t("experience.loadError"),variant:"destructive"});}
    finally{setCredsLoading(false);}
  };

  return (
    <div className="min-h-screen bg-background">
      <Header variant="product" game={order.game}/>
      <main id="main-content" data-boost-game={order.game} className="container max-w-6xl py-4 sm:py-7">
        <Link to={dashboardPath} className="mb-3 inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> {t("orderDetail.backToDashboard")}
        </Link>

        {order.user_id===user?.id&&<>
          <OrderNextStep order={order} canReview={canReview}/>
          <div className="mb-5 flex flex-wrap items-center gap-x-4">
            <span className="text-sm font-semibold">{order.order_number} · {t("orderFlow.status."+order.status)}</span>
            {canReview && <a className="context-link py-3" href="#order-tip">{t("tips.title")}</a>}
            <Link className="context-link py-3" to={"/contact?"+new URLSearchParams({topic:"Order question",order:order.order_number})}>{t(["paid","in_progress","completed"].includes(order.status)?"access.help":"journey.orderHelp")}</Link>
            {["paid","in_progress","completed"].includes(order.status) && <Link className="context-link py-3" to="/refund-policy#stages">{t("footer.refundPolicy")}</Link>}
          </div>
        </>}
        <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          {/* Chat */}
          <OrderChat messages={messages} orderId={order.id} userId={user?.id ?? ""} admin={isAdmin}
            requestClip={requestClip} hasLogin={hasLogin} anchor={where.hash}
            onUpdate={message=>setMessages(current=>mergeOrderMessages(current,[message]))}/>
          <aside className="space-y-4">
            <div className="rounded-2xl border border-border bg-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="break-all font-mono text-sm font-bold">{order.order_number}</div>
                <span className={cn("rounded-full border px-2.5 py-1 text-xs font-bold uppercase tracking-wider", style.className)}>
                  {t("orderFlow.status."+order.status)}
                </span>
              </div>
              <div className="mt-3 text-lg"><OrderRoute order={order}/></div>
              <ul className="mt-4 space-y-1.5 text-sm">
                <li className="flex justify-between"><span className="text-muted-foreground">{t("orderDetail.addOns")}</span><span>{order.add_ons.length}</span></li>
                <li className="flex justify-between"><span className="text-muted-foreground">{t("orderDetail.priority")}</span><span>{order.priority ? t("orderDetail.priorityYes") : t("orderDetail.priorityNo")}</span></li>
                <li className="flex justify-between"><span className="text-muted-foreground">{t("orderDetail.created")}</span><span>{new Date(order.created_at).toLocaleDateString(language)}</span></li>
              </ul>

              <div className="mt-4 border-t border-border pt-4">
                <div className="flex items-end justify-between">
                  <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{t("common.total")}</div>
                  <div className="text-2xl font-extrabold text-success">{formatOrderTotal(order,language)}</div>
                </div>
              </div>
            </div>

            {canReview && <OrderTip order={order} />}
            <OrderAttachments orderId={order.id}/>
            <OrderProgress
              orderId={order.id}
              progressPct={order.progress_pct ?? 0}
              etaAt={order.eta_at}
              status={order.status}
              canEdit={canPostUpdate}
              onUpdated={(patch) => setOrder({ ...order, ...patch } as OrderRow)}
            />
            <OrderTimeline
              orderId={order.id}
              canUpdate={canPostUpdate}
              currentStatus={order.status}
              onStatusChanged={(s) => setOrder({ ...order, status: s as OrderRow["status"] })}
            />
            <Button asChild variant="outline"><Link to={"/configure?"+(order.checkout_selection||new URLSearchParams({game:order.game,service:"rank"}).toString())}>{t("experience.repeatOrder")}</Link></Button>
            {user?.is_anonymous && order.user_id === user.id && ["paid","in_progress","completed"].includes(order.status) && <Button asChild variant="outline"><Link to={"/checkout/success/"+order.id}>{t("orderFlow.saveEmail")}</Link></Button>}
            {canReview && (
              <div id="order-review" className="scroll-mt-24"><ReviewForm orderId={order.id} boosterId={order.booster_id} customerName={user?.email?.split("@")[0] ?? null} /></div>
            )}
            {order.notes && (
              <div className="rounded-2xl border border-border bg-card p-5 text-sm">
                <div className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">{t("orderDetail.notes")}</div>
                <div className="text-foreground/90">{order.notes}</div>
              </div>
            )}

            {canRevealCreds && order.mode === "solo" && hasLogin && (
              <div className="rounded-2xl border border-accent/30 bg-card p-5 text-sm">
                <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-accent">
                  <Lock className="h-3.5 w-3.5" /> {t("orderDetail.accountLoginTitle")}
                </div>
                {!creds ? (
                  <Button variant="outline" size="sm" onClick={loadCreds} disabled={credsLoading}>
                    {credsLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : t("orderDetail.revealCredentials")}
                  </Button>
                ) : (
                  <div className="space-y-2">
                    <div>
                      <div className="text-xs uppercase tracking-wider text-muted-foreground">{t("orderDetail.usernameLabel")}</div>
                      <div className="font-mono text-foreground">{creds.username || <span className="text-muted-foreground">{t("orderDetail.notProvided")}</span>}</div>
                    </div>
                    <div>
                      <div className="text-xs uppercase tracking-wider text-muted-foreground">{t("orderDetail.passwordLabel")}</div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-foreground">
                          {creds.password ? (showPwd ? creds.password : "•".repeat(Math.min(12, creds.password.length))) : <span className="text-muted-foreground">{t("orderDetail.notProvided")}</span>}
                        </span>
                        {creds.password && (
                          <button type="button" aria-label={t(showPwd ? "authFlow.hidePassword" : "authFlow.showPassword")} aria-pressed={showPwd} onClick={() => setShowPwd((s) => !s)} className="text-muted-foreground hover:text-foreground">
                            {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-sm text-muted-foreground">{t("orderDetail.visibleTo")}</p>
                  </div>
                )}
              </div>
            )}
          </aside>
        </div>
      </main>
    </div>
  );
};

export default function OrderDetail() {const {id}=useParams();const {user}=useAuth();return <OrderDetailSession key={(user?.id||"guest")+":"+id}/>;}
