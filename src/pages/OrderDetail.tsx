import "@/styles/order-room.css";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { OrderRoute } from "@/components/OrderRoute";
import { subscribeWithSnapshot } from "@/lib/realtimeSnapshot";
import { boundedRead } from "@/lib/boundedRead";
import { OrderAttachments } from "@/components/OrderAttachments";
import { OrderCompletion } from "@/components/OrderCompletion";
import { OrderChat } from "@/components/OrderChat";
import { mergeOrderMessages } from "@/lib/orderChat";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useMarkAdminOrderViewed } from "@/hooks/useAdminOrderViews";
import { Header } from "@/components/sections/Header";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { CircleCheck, Star, ArrowLeft, ReceiptText, ChevronDown, Loader2, Lock, Eye, EyeOff } from "lucide-react";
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
  const [completion,setCompletion] = useState<OrderRow>();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasLogin,setHasLogin] = useState(false);
  const [creds, setCreds] = useState<{ username: string | null; password: string | null } | null>(null);
  const [showPwd, setShowPwd] = useState(false);
  const [credsLoading, setCredsLoading] = useState(false);
  const revealVersion = useRef(0);
  const [loadError,setLoadError] = useState(false);
  const [retry,setRetry] = useState(0);
  useMarkAdminOrderViewed(!loading && !loadError && order?.id === id ? order?.id : undefined);

  const customer = !!user && order?.user_id === user.id;
  const active = order?.status === "paid" || order?.status === "in_progress";
  const isAssignedBooster = !!user && isBooster && order?.booster_id === user.id;
  const canRevealCreds = hasLogin && order?.mode === "solo" && !order.closed_at &&
    ((active && (isAssignedBooster || isAdmin || customer)) ||
     (order.status === "pending" && (isAdmin || customer)));

  useEffect(() => {
    // Discard both the displayed login and any reveal still in flight.
    const invalidate = () => { revealVersion.current++; };
    const clear = () => {
      invalidate();
      setCreds(null);
      setShowPwd(false);
      setCredsLoading(false);
    };
    const onVisibility = () => { if (document.hidden) clear(); };
    if (!canRevealCreds) clear();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", clear);
    return () => {
      invalidate();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", clear);
    };
  }, [canRevealCreds]);

  useEffect(() => {
    if (!id || !user) return;
    let active = true;
    const controller = new AbortController();
    const loseAccess = (unavailable: boolean) => {
      active = false;
      controller.abort();
      setOrder(null);
      setMessages([]);
      setCompletion(undefined);
      setHasLogin(false);
      setLoading(false);
      setLoadError(unavailable);
      if (!unavailable) {
        toast({ title: t("orderDetail.orderNotFound"), variant: "destructive" });
        navigate("/dashboard", { replace: true });
      }
    };
    setOrder(null);
    setMessages([]);
    setLoading(true);
    setCreds(null);
    setHasLogin(false);
    setShowPwd(false);
    const load = async () => {
      try { const [{ data: o,error:orderError }, { data: m,error:messageError }] = await Promise.all([
        supabase.from("orders").select(sharedOrderFields).eq("id", id).maybeSingle(),
        supabase.from("order_messages").select("*").eq("order_id", id).order("created_at"),
      ]);
      if (!active) return;
      if(orderError || messageError) throw orderError || messageError;
      setLoadError(false);
      if (!o) return loseAccess(false);
      setOrder(previous => previous?.id===o.id && previous.updated_at>o.updated_at ? previous : o as OrderRow);
      setMessages(previous=>mergeOrderMessages(previous,m??[]));
      if (o.mode==="solo") {
        void Promise.resolve(supabase.rpc("order_has_login", {_order_id:o.id}))
          .then(({data,error})=>{ if(active && !error) setHasLogin(data===true); }).catch(()=>{});
      }
      setLoading(false);
      } catch {if(active) loseAccess(true);}
    };
    load();

    // RLS can stop delivering events when an assignment or role disappears.
    // Check access again without fetching the chat or credentials.
    let checking = false;
    const recheck = async () => {
      if (!active || checking || document.hidden) return;
      checking = true;
      try {
        const { data, error } = await boundedRead(signal => supabase.from("orders")
          .select(sharedOrderFields).eq("id", id).abortSignal(signal).maybeSingle(), controller.signal);
        if (!active) return;
        if (error) return loseAccess(true);
        if (!data) return loseAccess(false);
        setOrder(previous => previous && previous.updated_at < data.updated_at ? data as OrderRow : previous);
      } catch { if (active) loseAccess(true); }
      finally { checking = false; }
    };
    const timer = window.setInterval(recheck, isAdmin || isBooster ? 30000 : 60000);
    document.addEventListener("visibilitychange", recheck);
    window.addEventListener("focus", recheck);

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
    return () => {
      active=false;
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", recheck);
      window.removeEventListener("focus", recheck);
      supabase.removeChannel(ch);
    };
  }, [id, user, isAdmin, isBooster, navigate, toast, t,retry]);

  useEffect(() => {
    if (!loading && (where.hash.startsWith("#message-") || where.hash === "#order-chat")) {
      document.getElementById(where.hash.slice(1))?.scrollIntoView?.({ block: "center" });
    }
  }, [loading, where.hash]);

  if (loading) return <div role="status" aria-label={t("common.loading")} className="flex min-h-screen items-center justify-center bg-background"><Loader2 aria-hidden className="h-6 w-6 animate-spin text-accent" /></div>;
  if(loadError && !order) return <div className="min-h-screen bg-background"><Header/><main id="main-content" className="container py-16"><p role="alert" className="mb-5 text-muted-foreground">{t("experience.loadError")}</p><Button onClick={()=>setRetry(current=>current+1)}>{t("common.tryAgain")}</Button><Button asChild variant="outline" className="ml-3"><Link to="/dashboard">{t("orderDetail.backToDashboard")}</Link></Button></main></div>;
  if (!order) return null;

  const style = STATUS_STYLES[order.status] ?? STATUS_STYLES.pending;
  const canPostUpdate = active && !order.closed_at && (isAdmin || isAssignedBooster);
  const back = customer ? dashboardPath : isAdmin ? "/admin#orders" : "/boosters";
  const backLabel = customer ? "orderDetail.backToDashboard" : isAdmin ? "dashboard.admin" : "boostersPage.boosterPortal";
  const selection = new URLSearchParams(order.checkout_selection ?? "");
  const requestClip = user?.id===order.user_id && ["paid","in_progress"].includes(order.status) &&
    ["faceit","coaching"].includes(selection.get("service")??"") && selection.get("focus")==="analysis";
  const canReview = !!user && order.user_id === user.id && order.status === "completed";
  const loadCreds = async () => {
    if (!canRevealCreds || creds || credsLoading || document.hidden) return;
    const version = ++revealVersion.current;
    setCredsLoading(true);
    try {const { data,error } = await supabase.rpc("get_order_credentials", { _order_id: order.id });
    if (version !== revealVersion.current) return;
    if(error) throw error;
    const row = Array.isArray(data) ? data[0] : null;
    if (!row) { setHasLogin(false); return; }
    setCreds({ username: row?.account_username ?? null, password: row?.account_password ?? null });
    }catch(error){if (version === revealVersion.current) toast({title:t("common.error"),description:error instanceof Error?error.message:t("experience.loadError"),variant:"destructive"});}
    finally{if (version === revealVersion.current) setCredsLoading(false);}
  };

  return (
    <div className="min-h-screen bg-background">
      <Header variant="product" game={order.game}/>
      <main id="main-content" data-boost-game={order.game} className="cv-room container max-w-7xl pb-12 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <Link to={back} className="inline-flex min-h-11 items-center gap-2 rounded text-sm text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
            <ArrowLeft size={16} aria-hidden/> {t(backLabel)}
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-sm font-semibold text-muted-foreground">{order.order_number}</span>
            <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold",
                order.status==="completed"?"cv-room-complete":style.className)}>
              {order.status==="completed" && <CircleCheck size={15} aria-hidden/>}
              {t("orderFlow.status."+order.status)}
            </span>
          </div>
        </div>

        <div className="cv-room-summary">
          <OrderRoute order={order} prominent/>
          <div className="cv-room-total flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
            <div className="flex flex-wrap items-baseline gap-2 sm:block sm:text-right">
              <span className="text-sm text-muted-foreground">{t("common.total")}</span>
              <strong className="text-lg tracking-tight tabular-nums sm:block sm:text-2xl">{formatOrderTotal(order,language)}</strong>
            </div>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="cv-room-receipt min-h-11 rounded-xl px-3">
                  <ReceiptText aria-hidden/>{t("room.details")}<ChevronDown aria-hidden/>
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="max-w-[90vw] rounded-xl text-sm motion-reduce:animate-none">
                <h2 className="mb-3 font-semibold">{order.order_number}</h2>
                <dl className="space-y-2 [&>div]:flex [&>div]:justify-between [&>div]:gap-3 [&_dt]:text-muted-foreground">
                  <div><dt>{t("orderDetail.created")}</dt><dd>{new Date(order.created_at).toLocaleDateString(language,{dateStyle:"medium"})}</dd></div>
                  <div><dt>{t("orderDetail.addOns")}</dt><dd>{order.add_ons.length}</dd></div>
                  <div><dt>{t("orderDetail.priority")}</dt><dd>{t(order.priority ? "common.yes" : "common.no")}</dd></div>
                  <div className="border-t border-border pt-3 font-bold"><dt>{t("common.total")}</dt><dd>{formatOrderTotal(order,language)}</dd></div>
                </dl>
              </PopoverContent>
            </Popover>
          </div>
        </div>

        {customer && !active && <div className="mb-5">
          <OrderNextStep order={order} canReview={canReview}/>
        </div>}
        <div className="cv-room-jumps">
          <Button asChild variant="ghost" className="min-h-11 px-2"><a href="#order-chat">{t("orderDetail.orderChat")}</a></Button>
          <Button asChild variant="ghost" className="min-h-11 px-2"><a href="#order-details">{t("orderDetail.progressLabel")}</a></Button>
          <Button asChild variant="ghost" className="min-h-11 px-2"><a href="#order-files">{t("room.files")}</a></Button>
        </div>
        <div className="cv-room-grid">
          <div className="min-w-0">
            <OrderChat messages={messages} orderId={order.id} userId={user?.id ?? ""} admin={isAdmin}
              assigned={!!order.booster_id} requestClip={requestClip} hasLogin={hasLogin} anchor={where.hash}
              onUpdate={message=>setMessages(current=>mergeOrderMessages(current,[message]))}/>
            <OrderAttachments orderId={order.id}/>
          </div>
          <aside id="order-details" className="min-w-0 scroll-mt-24 space-y-4 [overflow-wrap:anywhere]">
            {customer && active && <OrderNextStep order={order} canReview={canReview}/>}
            {(active || order.status==="completed") && <OrderProgress
              orderId={order.id}
              key={order.booster_id ?? "unassigned"}
              boosterId={order.booster_id}
              progressPct={order.progress_pct ?? 0}
              etaAt={order.eta_at}
              status={order.status}
              canEdit={canPostUpdate && !!order.booster_id && !order.closed_at}
              onComplete={canPostUpdate ? ()=>setCompletion(order) : undefined}
              onUpdated={patch => setOrder(current => current && { ...current, ...patch })}
            />}
            {completion && <OrderCompletion order={completion} onCancel={()=>setCompletion(undefined)}
              onComplete={()=>{setCompletion(undefined); setRetry(current=>current+1);}}/>}
            {canReview && <OrderTip order={order} />}
            {user?.is_anonymous && customer && (active || canReview) && <Button asChild variant="outline" className="min-h-11"><Link to={"/checkout/success/"+order.id}>{t("orderFlow.saveEmail")}</Link></Button>}
            {canReview && (
              <div id="order-review" className="scroll-mt-24"><ReviewForm orderId={order.id} assigned={!!order.booster_id} /></div>
            )}
            {order.notes && (
              <div className="rounded-2xl border border-border bg-card p-5 text-sm">
                <div className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">{t("orderDetail.notes")}</div>
                <div className="text-foreground/90">{order.notes}</div>
              </div>
            )}

            {canRevealCreds && (
              <div className="rounded-2xl border border-accent/30 bg-card p-5 text-sm">
                <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-accent">
                  <Lock className="h-3.5 w-3.5" /> {t("orderDetail.accountLoginTitle")}
                </div>
                {!creds ? (
                  <Button variant="outline" size="sm" className="min-h-11" onClick={loadCreds} disabled={credsLoading}>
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
                          <button type="button" aria-label={t(showPwd ? "authFlow.hidePassword" : "authFlow.showPassword")} aria-pressed={showPwd} onClick={() => setShowPwd((s) => !s)} className="grid size-11 shrink-0 place-items-center rounded text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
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
            <OrderTimeline orderId={order.id} canUpdate={canPostUpdate} currentStatus={order.status}/>
            {isAdmin && order.status==="completed" && <Button asChild variant="outline" className="min-h-11 w-full">
              <Link to="/admin#reviews"><Star aria-hidden/>{t("boosterProfile.reviewsHeading")}</Link>
            </Button>}
            {customer && <div className="flex flex-wrap items-center gap-x-4">
              <Button asChild variant="outline" className="min-h-11"><Link to={"/configure?"+(order.checkout_selection||new URLSearchParams({game:order.game,service:"rank"}).toString())}>{t("experience.repeatOrder")}</Link></Button>
              {canReview && <a className="context-link py-3" href="#order-tip">{t("tips.title")}</a>}
              <Link className="context-link py-3" to={"/contact?"+new URLSearchParams({topic:"Order question",order:order.order_number})}>{t(active || canReview ? "access.help" : "journey.orderHelp")}</Link>
              {(active || canReview) && <Link className="context-link py-3" to="/refund-policy#stages">{t("footer.refundPolicy")}</Link>}
            </div>}
          </aside>
        </div>
      </main>
    </div>
  );
};

export default function OrderDetail() {const {id}=useParams();const {user}=useAuth();return <OrderDetailSession key={(user?.id||"guest")+":"+id}/>;}
