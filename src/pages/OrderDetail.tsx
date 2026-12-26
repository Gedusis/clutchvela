import { OrderRoute } from "@/components/OrderRoute";
import { subscribeWithSnapshot } from "@/lib/realtimeSnapshot";
import { OrderAttachments } from "@/components/OrderAttachments";
import { ReportMessage } from "@/components/ReportMessage";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Header } from "@/components/sections/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Loader2, Send, MessageCircle, Lock, Eye, EyeOff } from "lucide-react";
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
import { readSessionValue, writeSessionValue } from "@/lib/supportState";

type Msg = Tables<"order_messages">;

// Keep likely secrets out of tab storage while typing. The server checks every send.
const sensitiveDraft = /@|\[at\]|\(at\)|(?:\d[\s().-]*){6}|password|passcode|passwd|passwort|mot de passe|contraseña|otp|2fa|mfa|\bpwd\b|discord|telegram|whatsapp|paypal|iban|cvv/i;

const roleLabel = (role: string, t: (path: string) => string): string => {
  if (role === "admin") return t("orderDetail.roleAdmin");
  if (role === "booster") return t("orderDetail.roleBooster");
  if (role === "customer") return t("orderDetail.roleCustomer");
  return role;
};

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
  const draftKey = "cv-order-draft:" + JSON.stringify([user?.id, id]);
  const [draft, setDraft] = useState(() => readSessionValue(draftKey).slice(0, 2000));
  const [draftSaved, setDraftSaved] = useState(false);
  const revision = useRef(0);
  useEffect(() => {
    const save = !sensitiveDraft.test(draft.normalize("NFKC"));
    setDraftSaved(writeSessionValue(draftKey, save ? draft : "") && save);
  }, [draftKey, draft]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [creds, setCreds] = useState<{ username: string | null; password: string | null } | null>(null);
  const [showPwd, setShowPwd] = useState(false);
  const [credsLoading, setCredsLoading] = useState(false);
  const sendLock = useRef(false);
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
      setMessages(previous=>[...new Map([...(m??[]),...previous].map(row=>[row.id,row as Msg])).values()].sort((a,b)=>a.created_at.localeCompare(b.created_at)));
      setLoading(false);
      } catch {if(active){setLoadError(true);setLoading(false);}}
    };
    load();

    const ch = supabase
      .channel(`order-${id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "order_messages", filter: `order_id=eq.${id}` }, (payload) => {
        const message = payload.new as Msg;
        setMessages((prev) => prev.some(m => m.id === message.id) ? prev : [...prev, message]);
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

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sendLock.current || !draft.trim() || !order || !user) return;
    sendLock.current=true;
    setSendError("");
    setSending(true);
    const body = draft.trim().slice(0,2000);
    const sentRevision = revision.current;
    try {
      const { data, error } = await supabase.rpc("send_order_message", { _order_id: order.id, _message: body });
      if (error || !data) throw error;
      if (data !== "sent") {
        if (revision.current === sentRevision) {
          writeSessionValue(draftKey, "");
          setDraftSaved(false);
        }
        setSendError(t("moderation.blocked." + data));
        return;
      }
      if (revision.current === sentRevision) setDraft("");
    } catch {setSendError(t("common.somethingWentWrong"));}
    finally {setSending(false);sendLock.current=false;}
  };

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
          <div id="order-chat" className="min-w-0 scroll-mt-24 self-start rounded-2xl border border-border bg-card/60 p-4 sm:p-5">
            <div className="mb-4 flex items-center gap-2 border-b border-border pb-3">
              <MessageCircle className="h-5 w-5 text-accent" />
              <h2 className="font-bold">{t("orderDetail.orderChat")}</h2>
            </div>
            <div id="chat-rules" className="mb-4 border-l-2 border-accent pl-3 text-sm leading-relaxed">
              <p>{t("moderation.rules")}</p>
              <Link to="/privacy#order-chat" className="inline-flex min-h-11 items-center text-muted-foreground underline underline-offset-4 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">{t("moderation.notice")}</Link>
            </div>
            {requestClip && <p className="mb-4 border-l-2 border-accent pl-3 text-sm leading-relaxed">{t("coachingPage.clipRequest")}</p>}
            <div tabIndex={0} role="log" aria-label={t("orderDetail.orderChat")} aria-live="polite" className="flex h-[min(48dvh,420px)] flex-col gap-3 overflow-y-auto pr-2">
              {messages.length === 0 ? (
                <div className="m-auto text-sm text-muted-foreground">{t("orderDetail.noMessages")}</div>
              ) : (
                messages.map((m) => {
                  const mine = m.sender_id === user?.id;
                  return (
                    <div key={m.id} id={"message-" + m.id} className={cn("flex max-w-[90%] flex-col gap-1 rounded-xl target:ring-2 target:ring-inset target:ring-accent", mine ? "ml-auto items-end" : "items-start")}>
                      <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                        <span className="font-bold uppercase tracking-wider">{roleLabel(m.sender_role, t)}</span>
                        <time dateTime={m.created_at}>{new Date(m.created_at).toLocaleString(language, {dateStyle:"short", timeStyle:"short"})}</time>
                        {!mine && <ReportMessage messageId={m.id} />}
                      </div>
                      <div className={cn("max-w-full whitespace-pre-wrap break-words rounded-2xl px-4 py-2 text-sm", mine ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground")}>
                        {m.message}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            <form onSubmit={sendMessage} aria-busy={sending} className="mt-4 flex gap-2">
              <Input value={draft} onChange={(e) => { revision.current++; setSendError(""); setDraft(e.target.value); }} aria-describedby="chat-rules" autoComplete="off" aria-label={t("orderDetail.orderChat")} placeholder={t("orderDetail.messagePlaceholder")} maxLength={2000} className="min-h-11 min-w-0" />
              <Button type="submit" className="min-h-11 min-w-11" aria-label={t("common.send")} variant="hero" disabled={sending || !draft.trim()}>
                {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </Button>
            </form>
            {sendError && <p role="alert" className="mt-3 text-sm text-destructive"><span className="font-semibold">{t("orderDetail.couldNotSend")}</span>{" · "}{sendError}</p>}
            {draft && <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">{draftSaved && <span>{t("supportFlow.draft")}</span>}<Button type="button" variant="ghost" size="sm" onClick={()=>{setDraft("");setSendError("");}}>{t("orderTools.clearDraft")}</Button></div>}
          </div>

          {/* Order summary */}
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

            {canRevealCreds && order.mode === "solo" && (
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
                    <p className="text-[11px] text-muted-foreground">{t("orderDetail.visibleTo")}</p>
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
