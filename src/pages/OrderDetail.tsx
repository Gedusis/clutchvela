import { subscribeWithSnapshot } from "@/lib/realtimeSnapshot";
import { OrderAttachments } from "@/components/OrderAttachments";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Header } from "@/components/sections/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Loader2, Send, MessageCircle, Lock, Eye, EyeOff } from "lucide-react";
import { STATUS_STYLES, type OrderRow } from "@/lib/orderHelpers";
import { formatEUR } from "@/data/pricing";
import type { Tables } from "@/integrations/supabase/types";
import { cn } from "@/lib/utils";
import { OrderTimeline } from "@/components/OrderTimeline";
import { ReviewForm } from "@/components/ReviewForm";
import { OrderProgress } from "@/components/OrderProgress";
import { useLocale } from "@/i18n/LocaleContext";

type Msg = Tables<"order_messages">;

const roleLabel = (role: string, t: (path: string) => string): string => {
  if (role === "admin") return t("orderDetail.roleAdmin");
  if (role === "booster") return t("orderDetail.roleBooster");
  if (role === "customer") return t("orderDetail.roleCustomer");
  return role;
};

const OrderDetail = () => {
  const { id } = useParams();
  const { user, isAdmin, isBooster } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t } = useLocale();
  const [order, setOrder] = useState<OrderRow | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [creds, setCreds] = useState<{ username: string | null; password: string | null } | null>(null);
  const [showPwd, setShowPwd] = useState(false);
  const [credsLoading, setCredsLoading] = useState(false);

  useEffect(() => {
    if (!id || !user) return;
    let active = true;
    setOrder(null);
    setMessages([]);
    setDraft("");
    setLoading(true);
    setCreds(null);
    setShowPwd(false);
    const load = async () => {
      const [{ data: o }, { data: m }] = await Promise.all([
        supabase.from("orders").select("*").eq("id", id).maybeSingle(),
        supabase.from("order_messages").select("*").eq("order_id", id).order("created_at"),
      ]);
      if (!active) return;
      if (!o) {
        toast({ title: t("orderDetail.orderNotFound"), variant: "destructive" });
        navigate("/dashboard");
        return;
      }
      setOrder(previous => previous?.id===o.id && previous.updated_at>o.updated_at ? previous : o as OrderRow);
      setMessages(previous=>[...new Map([...(m??[]),...previous].map(row=>[row.id,row as Msg])).values()].sort((a,b)=>a.created_at.localeCompare(b.created_at)));
      setLoading(false);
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
  }, [id, user, navigate, toast, t]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || !order || !user) return;
    setSending(true);
    const role = isAdmin ? "admin" : isBooster && order.booster_id === user.id ? "booster" : "customer";
    const { error } = await supabase.from("order_messages").insert({
      order_id: order.id,
      sender_id: user.id,
      sender_role: role,
      message: draft.trim().slice(0, 2000),
    });
    setSending(false);
    if (error) {
      toast({ title: t("orderDetail.couldNotSend"), description: error.message, variant: "destructive" });
      return;
    }
    setDraft("");
  };

  if (loading) return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-6 w-6 animate-spin text-accent" /></div>;
  if (!order) return null;

  const style = STATUS_STYLES[order.status] ?? STATUS_STYLES.pending;
  const canPostUpdate = !!user && (isAdmin || (isBooster && order.booster_id === user.id));
  const canReview = !!user && order.user_id === user.id && order.status === "completed";
  const isAssignedBooster = !!user && isBooster && order.booster_id === user.id;
  const canRevealCreds = (isAssignedBooster && order.mode === "solo") || isAdmin || order.user_id === user?.id;

  const loadCreds = async () => {
    if (creds || credsLoading) return;
    setCredsLoading(true);
    const { data } = await supabase.rpc("get_order_credentials", { _order_id: order.id });
    const row = Array.isArray(data) ? data[0] : null;
    setCreds({ username: row?.account_username ?? null, password: row?.account_password ?? null });
    setCredsLoading(false);
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main id="main-content" className="container py-10">
        <Link to="/dashboard" className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> {t("orderDetail.backToDashboard")}
        </Link>

        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          {/* Chat */}
          <div className="rounded-2xl border border-border bg-card/60 p-5">
            <div className="mb-4 flex items-center gap-2 border-b border-border pb-3">
              <MessageCircle className="h-5 w-5 text-accent" />
              <h2 className="font-bold">{t("orderDetail.orderChat")}</h2>
            </div>
            <div className="flex h-[420px] flex-col gap-3 overflow-y-auto pr-2">
              {messages.length === 0 ? (
                <div className="m-auto text-sm text-muted-foreground">{t("orderDetail.noMessages")}</div>
              ) : (
                messages.map((m) => {
                  const mine = m.sender_id === user?.id;
                  return (
                    <div key={m.id} className={cn("flex flex-col gap-1 max-w-[80%]", mine ? "ml-auto items-end" : "items-start")}>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{roleLabel(m.sender_role, t)}</div>
                      <div className={cn("rounded-2xl px-4 py-2 text-sm", mine ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground")}>
                        {m.message}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            <form onSubmit={sendMessage} className="mt-4 flex gap-2">
              <Input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={t("orderDetail.messagePlaceholder")} maxLength={2000} />
              <Button type="submit" variant="hero" disabled={sending || !draft.trim()}>
                {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </Button>
            </form>
          </div>

          {/* Order summary */}
          <aside className="space-y-4">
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
            {canReview && (
              <ReviewForm orderId={order.id} boosterId={order.booster_id} customerName={user?.email?.split("@")[0] ?? null} />
            )}
            <div className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-center justify-between">
                <div className="font-mono text-sm font-bold">{order.order_number}</div>
                <span className={cn("rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider", style.className)}>
                  {style.label}
                </span>
              </div>
              <div className="mt-3 text-lg font-bold">{order.from_rank} → {order.to_rank}</div>
              <div className="mt-1 text-xs uppercase tracking-wider text-muted-foreground">
                {order.game} · {order.region} · {order.mode}
              </div>

              <ul className="mt-4 space-y-1.5 text-sm">
                <li className="flex justify-between"><span className="text-muted-foreground">{t("orderDetail.addOns")}</span><span>{order.add_ons.length || "None"}</span></li>
                <li className="flex justify-between"><span className="text-muted-foreground">{t("orderDetail.priority")}</span><span>{order.priority ? t("orderDetail.priorityYes") : t("orderDetail.priorityNo")}</span></li>
                <li className="flex justify-between"><span className="text-muted-foreground">{t("orderDetail.created")}</span><span>{new Date(order.created_at).toLocaleDateString()}</span></li>
              </ul>

              <div className="mt-4 border-t border-border pt-4">
                <div className="flex items-end justify-between">
                  <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{t("core.total")}</div>
                  <div className="text-2xl font-extrabold text-success">{formatEUR(Number(order.total_price))}</div>
                </div>
              </div>
            </div>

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
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{t("orderDetail.usernameLabel")}</div>
                      <div className="font-mono text-foreground">{creds.username || <span className="text-muted-foreground">{t("orderDetail.notProvided")}</span>}</div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{t("orderDetail.passwordLabel")}</div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-foreground">
                          {creds.password ? (showPwd ? creds.password : "•".repeat(Math.min(12, creds.password.length))) : <span className="text-muted-foreground">{t("orderDetail.notProvided")}</span>}
                        </span>
                        {creds.password && (
                          <button type="button" onClick={() => setShowPwd((s) => !s)} className="text-muted-foreground hover:text-foreground">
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

export default OrderDetail;
