import {filterOrders,orderStatuses} from "@/lib/orderFilters";
import "@/styles/receipt-admin.css";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/sections/Header";
import {OperationalStatus} from '@/components/OperationalStatus';
import {OrderWorkflow} from '@/components/OrderWorkflow';
import { Button } from "@/components/ui/button";
import { Loader2, ShieldCheck, BadgeCheck, Hand, Users, Package, TrendingUp, Clock, Gift, Trash2, Archive } from "lucide-react";
import { CheckCircle2, XCircle, FileImage, UserMinus } from "lucide-react";
import { STATUS_STYLES, type OrderRow } from "@/lib/orderHelpers";
import type { TablesUpdate } from "@/integrations/supabase/types";
import { formatEUR } from "@/data/pricing";
import { cn } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { OwnerPanel } from "@/components/OwnerPanel";
import { CoachProfileEditor } from "@/components/CoachProfileEditor";
import { CoachingSessions } from "@/components/CoachingSessions";
import { useAuth } from "@/hooks/useAuth";
import {useLocale} from '@/i18n/LocaleContext';
import {StatePanel} from '@/components/StatePanel';
import {boundedRead} from '@/lib/boundedRead';

import { AccountAdmin } from "@/components/AccountAdmin";
import { PaymentIssues } from "@/components/PaymentIssues";

const STATUSES = ["pending", "paid", "in_progress", "completed", "cancelled", "refunded"] as const;

interface BoosterRow {
  id: string;
  user_id: string;
  display_name: string;
  is_verified: boolean;
  is_active: boolean;
  peak_rank: string | null;
  main_games: string[];
  created_at: string;
}

interface ApplicationRow {
  id: string;
  user_id: string;
  display_name: string;
  peak_rank: string;
  main_games: string[];
  languages: string[];
  pitch: string;
  proof_url: string | null;
  status: "pending" | "approved" | "rejected";
  created_at: string;
}

type RedemptionStatus = "requested" | "awaiting_customer" | "fulfilled" | "delivered" | "rejected";
const REDEMPTION_STATUSES: RedemptionStatus[] = ["requested", "awaiting_customer", "fulfilled", "delivered", "rejected"];
interface RedemptionRow {
  id: string;
  user_id: string;
  reward_label: string;
  tokens_spent: number;
  status: RedemptionStatus;
  delivery_info: Record<string, string> | null;
  admin_note: string | null;
  created_at: string;
}

const Admin = () => {
  const {t}=useLocale();
  const { toast } = useToast();
  const { isOwner } = useAuth();
  const [query,setQuery]=useState(""), [statusFilter,setStatusFilter]=useState("all");
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [boosters, setBoosters] = useState<BoosterRow[]>([]);
  const [applications, setApplications] = useState<ApplicationRow[]>([]);
  const [redemptions, setRedemptions] = useState<RedemptionRow[]>([]);
  const [showClosed, setShowClosed] = useState(false);
  const [proofUrls, setProofUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [loadError,setLoadError]=useState(false);

  const load = async () => {
    setLoading(true);
    setLoadError(false);
    try {const [{ data: o,error:oe }, { data: b,error:be }, { data: a,error:ae }, { data: r,error:re }] = await Promise.all([
      boundedRead(signal=>supabase.from("orders").select("*").order("created_at", { ascending: false }).abortSignal(signal)),
      boundedRead(signal=>supabase.from("booster_profiles").select("id, user_id, display_name, is_verified, is_active, peak_rank, main_games, created_at").order("created_at", { ascending: false }).abortSignal(signal)),
      boundedRead(signal=>supabase.from("booster_applications").select("id, user_id, display_name, peak_rank, main_games, languages, pitch, proof_url, status, created_at").order("created_at", { ascending: false }).abortSignal(signal)),
      boundedRead(signal=>supabase.from("token_redemptions").select("id, user_id, reward_label, tokens_spent, status, delivery_info, admin_note, created_at").order("created_at", { ascending: false }).abortSignal(signal)),
    ]);
    if(oe||be||ae||re)throw Error('Unavailable');
    setOrders((o ?? []) as OrderRow[]);
    setBoosters((b ?? []) as BoosterRow[]);
    setApplications((a ?? []) as ApplicationRow[]);
    setRedemptions((r ?? []) as unknown as RedemptionRow[]);

    // Generate signed URLs for proof images so admins can preview them.
    const apps = (a ?? []) as ApplicationRow[];
    const urls: Record<string, string> = {};
    await Promise.all(apps.filter((x) => x.proof_url).map(async (x) => {
      const { data: signed } = await boundedRead(()=>supabase.storage.from("rank-proofs").createSignedUrl(x.proof_url!, 600));
      if (signed?.signedUrl) urls[x.id] = signed.signedUrl;
    }));
    setProofUrls(urls);
    }catch{setLoadError(true);}finally{setLoading(false);}
  };
  useEffect(() => { load(); }, []);

  const updateStatus = async (id: string, status: typeof STATUSES[number]) => {
    const {error} = status === "completed" ? await supabase.rpc("complete_order_with_payout",{_order_id:id}) :
      await supabase.from("orders").update({status}).eq("id",id);
    if(error){toast({title:"Update failed",description:error.message,variant:"destructive"});return;}
    toast({title:"Order updated"});
    load();
  };

  const setVerification = async (b: BoosterRow, verified: boolean) => {
    const { error } = await supabase
      .from("booster_profiles")
      .update({ is_verified: verified, verified_at: verified ? new Date().toISOString() : null })
      .eq("id", b.id);
    if (error) { toast({ title: "Update failed", description: error.message, variant: "destructive" }); return; }
    toast({ title: verified ? "Booster verified" : "Verification revoked", description: b.display_name });
    load();
  };

  const removeBoosterAccess = async (b: BoosterRow) => {
    if (!window.confirm(`Remove booster access from ${b.display_name}? They will lose the booster role and their profile will be deactivated.`)) return;
    // Deactivate the public profile + revoke the role
    const [{ error: e1 }, { error: e2 }] = await Promise.all([
      supabase.from("booster_profiles").update({ is_active: false, is_verified: false, verified_at: null }).eq("id", b.id),
      supabase.from("user_roles").delete().eq("user_id", b.user_id).eq("role", "booster"),
    ]);
    if (e1 || e2) {
      toast({ title: "Could not remove access", description: (e1 ?? e2)?.message, variant: "destructive" });
      return;
    }
    toast({ title: "Booster access removed", description: b.display_name });
    load();
  };

  const reviewApplication = async (app: ApplicationRow, decision: "approve" | "reject") => {
    const note = decision === "reject" ? window.prompt("Reason for rejection (optional)") ?? null : null;
    const fnName = decision === "approve" ? "approve_booster_application" : "reject_booster_application";
    const { error } = await supabase.rpc(fnName, { _application_id: app.id, _note: note });
    if (error) { toast({ title: "Update failed", description: error.message, variant: "destructive" }); return; }
    toast({ title: decision === "approve" ? "Application approved" : "Application rejected", description: app.display_name });
    load();
  };

  const deleteApplication = async (app: ApplicationRow) => {
    if (!window.confirm(`Delete ${app.display_name}'s application permanently?`)) return;
    const { error } = await supabase.from("booster_applications").delete().eq("id", app.id);
    if (error) { toast({ title: "Delete failed", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Application deleted", description: app.display_name });
    load();
  };

  const deleteBoosterProfile = async (b: BoosterRow) => {
    if (!window.confirm(`Delete ${b.display_name}'s verification submission permanently?`)) return;
    const { error } = await supabase.from("booster_profiles").delete().eq("id", b.id);
    if (error) { toast({ title: "Delete failed", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Submission deleted", description: b.display_name });
    load();
  };

  const closeOrder = async (o: OrderRow) => {
    const { error } = await supabase
      .from("orders")
      .update({ closed_at: new Date().toISOString() } as TablesUpdate<"orders">)
      .eq("id", o.id);
    if (error) { toast({ title: "Could not close order", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Order closed", description: o.order_number });
    load();
  };

  const reopenOrder = async (o: OrderRow) => {
    const { error } = await supabase
      .from("orders")
      .update({ closed_at: null } as TablesUpdate<"orders">)
      .eq("id", o.id);
    if (error) { toast({ title: "Could not reopen order", description: error.message, variant: "destructive" }); return; }
    load();
  };

  const setRedemptionStatus = async (r: RedemptionRow, status: RedemptionStatus) => {
    const { error } = await supabase.from("token_redemptions").update({ status }).eq("id", r.id);
    if (error) { toast({ title: "Update failed", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Reward request updated", description: `${r.reward_label} → ${status}` });
    load();
  };

  const visibleOrders=filterOrders(orders.filter(o=>showClosed||!o.closed_at),{game:"all",query,status:statusFilter});
  const totalRevenue = orders.filter((o) => ["paid", "in_progress", "completed"].includes(o.status)).reduce((sum, o) => sum + Number(o.total_price), 0);
  const pendingRequests = orders.filter((o) => o.status === "paid" && !o.booster_id).length;
  const inProgress = orders.filter((o) => o.status === "in_progress").length;
  const verifiedBoosters = boosters.filter((b) => b.is_verified).length;
  const pendingBoosters = boosters.filter((b) => !b.is_verified);
  const pendingApps = applications.filter((a) => a.status === "pending");

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main id="main-content" className="container cv-admin py-8 sm:py-10">
        <div className="cv-admin-heading flex flex-wrap items-end justify-between gap-5 rounded-2xl border border-border p-5 sm:p-7">
          <div><p className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-accent"><ShieldCheck className="h-4 w-4" aria-hidden/>{t('adminDesign.panel')}</p>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{t('adminDesign.title')}</h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">{t('adminDesign.description')}</p></div>
          <Button variant="outline" disabled={loading} onClick={()=>void load()}>{loading ? t('common.loading') : t('adminDesign.refresh')}</Button>
        </div>
        {!loading && !loadError && <nav aria-label="Admin tasks" className="my-5 flex flex-wrap gap-x-5 border-y border-border py-1 text-sm font-semibold">
          {[
            ["order-table-title","Orders",pendingRequests],
            ["applications","Applications",pendingApps.length],
            ["booster-table-title","Verification",pendingBoosters.length],
            ["reward-table-title","Rewards",redemptions.filter(item=>item.status==="requested").length]
          ].map(([id,label,n])=><a key={id} href={"#"+id} className="py-3 hover:underline">{label} <span className="text-accent">{n} pending</span></a>)}
          <Link className="py-3 hover:underline" to="/admin/support">Support inbox</Link>
          <a className="py-3 hover:underline" href="#coaches">Coaching</a>
          {isOwner && <a className="py-3 hover:underline" href="#access">Staff access</a>}
        </nav>}
        {loadError&&<StatePanel error body={t('experience.loadError')}><Button onClick={()=>void load()}>{t('common.tryAgain')}</Button></StatePanel>}
        {loading && <div role="status" aria-label={t('common.loading')} className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">{Array.from({length:5},(_,i)=><div key={i} className="h-28 rounded-2xl border border-border bg-card/60"><Loader2 className="m-5 h-4 w-4 animate-spin text-muted-foreground" aria-hidden/></div>)}</div>}
        {!loading&&!loadError&&<>
          <p className="mb-3 mt-6 text-xs leading-relaxed text-muted-foreground">{t('adminDesign.scope')}</p>
          <div className="cv-admin-metrics grid grid-cols-2 gap-3 lg:grid-cols-5">
            <StatCard icon={Package} label={t('adminDesign.orders')} value={orders.length} />
            <StatCard icon={Clock} label={t('adminDesign.waiting')} value={pendingRequests} accent="text-accent" />
            <StatCard icon={TrendingUp} label={t('adminDesign.active')} value={inProgress} />
            <StatCard icon={Users} label={t('adminDesign.verified')} value={`${verifiedBoosters}/${boosters.length}`} />
            <StatCard icon={ShieldCheck} label={t('adminDesign.paid')} value={formatEUR(totalRevenue)} accent="text-success" />
          </div>
          <PaymentIssues refresh={load} />
          <AccountAdmin />
          <OrderWorkflow orders={orders}/>
        </>}

        <OperationalStatus/>

        {/* Booster applications queue */}
        <section className="mt-10">
          <div className="mb-3 flex items-center gap-2">
            <FileImage className="h-4 w-4 text-accent" />
            <h2 id="applications" className="text-lg font-bold">Booster applications</h2>
            {pendingApps.length > 0 && (
              <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-accent">
                {pendingApps.length} pending
              </span>
            )}
          </div>
          {applications.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card/40 p-6 text-center text-sm text-muted-foreground">
              No applications submitted yet.
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {applications.map((a) => (
                <div key={a.id} className="cv-admin-stat rounded-2xl border border-border bg-card/80 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-semibold">{a.display_name}</div>
                      <div className="text-xs text-muted-foreground">Peak: {a.peak_rank} · {new Date(a.created_at).toLocaleDateString()}</div>
                      <div className="mt-1 text-xs text-muted-foreground">Games: {a.main_games.join(", ") || "—"} · Langs: {a.languages.join(", ") || "—"}</div>
                    </div>
                    {a.status === "approved" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-success">Approved</span>
                    ) : a.status === "rejected" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-destructive/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-destructive">Rejected</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-accent">Pending</span>
                    )}
                  </div>
                  <p className="mt-3 line-clamp-3 text-sm text-foreground/90">{a.pitch}</p>
                  {proofUrls[a.id] && (
                    <a href={proofUrls[a.id]} target="_blank" rel="noreferrer" className="mt-3 block overflow-hidden rounded-lg border border-border">
                      <img src={proofUrls[a.id]} alt="Rank proof" className="h-32 w-full object-cover" />
                    </a>
                  )}
                  {a.status === "pending" && (
                    <div className="mt-3 flex gap-2">
                      <Button size="sm" variant="hero" className="gap-1" onClick={() => reviewApplication(a, "approve")}>
                        <CheckCircle2 className="h-4 w-4" /> Approve
                      </Button>
                      <Button size="sm" variant="outline" className="gap-1" onClick={() => reviewApplication(a, "reject")}>
                        <XCircle className="h-4 w-4" /> Reject
                      </Button>
                    </div>
                  )}
                  <div className="mt-3">
                    <Button size="sm" variant="ghost" className="gap-1 text-destructive hover:text-destructive" onClick={() => deleteApplication(a)}>
                      <Trash2 className="h-3.5 w-3.5" /> Delete application
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Booster verification queue */}
        <section className="mt-10">
          <div className="mb-3 flex items-center gap-2">
            <Hand className="h-4 w-4 text-accent" />
            <h2 id="booster-table-title" className="text-lg font-bold">Booster verification</h2>
            {pendingBoosters.length > 0 && (
              <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-accent">
                {pendingBoosters.length} pending
              </span>
            )}
          </div>
          {loading ? null : boosters.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card/40 p-6 text-center text-sm text-muted-foreground">
              No booster profiles yet.
            </div>
          ) : (
            <div tabIndex={0} role="region" aria-labelledby="booster-table-title" className="overflow-x-auto rounded-2xl border border-border bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-background/40 text-xs uppercase tracking-wider text-muted-foreground">
                  <tr><th className="p-3 text-left">Booster</th><th className="p-3 text-left">Games</th><th className="p-3 text-left">Peak</th><th className="p-3 text-left">Status</th><th className="p-3"></th></tr>
                </thead>
                <tbody>
                  {boosters.map((b) => (
                    <tr key={b.id} className="border-b border-border/50 last:border-0">
                      <td className="p-3">
                        <Link to={`/boosters/${b.id}`} className="font-semibold hover:text-accent">{b.display_name}</Link>
                        <div className="text-xs text-muted-foreground">Joined {new Date(b.created_at).toLocaleDateString()}</div>
                      </td>
                      <td className="p-3 text-xs capitalize text-muted-foreground">{b.main_games.join(", ") || "—"}</td>
                      <td className="p-3 text-xs">{b.peak_rank ?? "—"}</td>
                      <td className="p-3">
                        {b.is_verified ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-success">
                            <BadgeCheck className="h-3 w-3" /> Verified
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-accent">
                            Pending
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-right">
                        <div className="flex justify-end gap-1.5">
                          {b.is_verified ? (
                            <Button size="sm" variant="ghost" onClick={() => setVerification(b, false)}>Revoke</Button>
                          ) : (
                            <Button size="sm" variant="hero" onClick={() => setVerification(b, true)}>Verify</Button>
                          )}
                          <Button size="sm" variant="ghost" className="gap-1 text-destructive hover:text-destructive" onClick={() => removeBoosterAccess(b)}>
                            <UserMinus className="h-3.5 w-3.5" /> Remove
                          </Button>
                          <Button size="sm" variant="ghost" className="gap-1 text-destructive hover:text-destructive" onClick={() => deleteBoosterProfile(b)}>
                            <Trash2 className="h-3.5 w-3.5" /> Delete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Reward requests */}
        <section className="mt-10">
          <div className="mb-3 flex items-center gap-2">
            <Gift className="h-4 w-4 text-accent" />
            <h2 id="reward-table-title" className="text-lg font-bold">Reward requests</h2>
            {redemptions.filter((r) => r.status === "requested").length > 0 && (
              <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-accent">
                {redemptions.filter((r) => r.status === "requested").length} new
              </span>
            )}
          </div>
          {redemptions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card/40 p-6 text-center text-sm text-muted-foreground">
              No ClutchVela Token rewards requested yet.
            </div>
          ) : (
            <div tabIndex={0} role="region" aria-labelledby="reward-table-title" className="overflow-x-auto rounded-2xl border border-border bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-background/40 text-xs uppercase tracking-wider text-muted-foreground">
                  <tr><th className="p-3 text-left">Reward</th><th className="p-3 text-left">Delivery details</th><th className="p-3 text-right">Tokens</th><th className="p-3 text-left">Requested</th><th className="p-3 text-left">Status</th></tr>
                </thead>
                <tbody>
                  {redemptions.map((r) => (
                    <tr key={r.id} className="border-b border-border/50 last:border-0">
                      <td className="p-3 font-semibold">
                        {r.reward_label}
                        <div className="mt-1 flex flex-wrap gap-1">
                          {r.delivery_info?.game && (
                            <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                              {String(r.delivery_info.game)}
                            </span>
                          )}
                          {r.delivery_info?.kind && (
                            <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-accent">
                              {String(r.delivery_info.kind) === "random"
                                ? "random"
                                : String(r.delivery_info.kind) === "choice"
                                  ? "customer choice"
                                  : "contact customer"}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-3 text-xs text-muted-foreground">
                        {r.delivery_info && Object.keys(r.delivery_info).length > 0
                          ? Object.entries(r.delivery_info)
                              .filter(([k]) => !["game", "kind", "tier"].includes(k))
                              .map(([k, v]) => <div key={k}><span className="uppercase">{k}</span>: {String(v)}</div>)
                          : "—"}
                      </td>
                      <td className="p-3 text-right font-bold text-accent">{Number(r.tokens_spent).toFixed(0)}</td>
                      <td className="p-3 text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString()}</td>
                      <td className="p-3">
                        <Select value={r.status} onValueChange={(v) => setRedemptionStatus(r, v as RedemptionStatus)}>
                          <SelectTrigger className="h-8 w-40 border border-border"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {REDEMPTION_STATUSES.map((s) => (
                              <SelectItem key={s} value={s} className="capitalize">{s.replace("_", " ")}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-3">
          <h2 id="order-table-title" className="text-lg font-bold">All orders</h2>
          <Button size="sm" variant="ghost" onClick={() => setShowClosed((v) => !v)}>
            {showClosed ? "Hide closed orders" : `Show closed orders (${orders.filter((o) => o.closed_at).length})`}
          </Button>
        </div>
        <div className="mt-3 flex flex-wrap items-end gap-4">
          <label className="grid grow gap-2 text-sm">Search by order number, game or rank
            <input type="search" value={query} onChange={e=>setQuery(e.target.value)} className="min-h-11 rounded-md border border-input bg-card px-3" />
          </label>
          <label className="grid gap-2 text-sm">Order status
            <select className="min-h-11 rounded-md border border-input bg-card px-3" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}>
              <option value="all">All statuses</option>
              {orderStatuses.map(item=><option key={item} value={item}>{t("orderFlow.status."+item)}</option>)}
            </select>
          </label>
          <span role="status" className="py-3 text-sm">{visibleOrders.length} results</span>
          <Button variant="outline" onClick={()=>{setQuery("");setStatusFilter("all")}}>Clear filters</Button>
        </div>

        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-accent" /></div>
        ) : (
          <div tabIndex={0} role="region" aria-labelledby="order-table-title" className="mt-3 overflow-x-auto rounded-2xl border border-border bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-background/40 text-xs uppercase tracking-wider text-muted-foreground">
                <tr><th className="p-3 text-left">Order</th><th className="p-3 text-left">Game</th><th className="p-3 text-left">Boost</th><th className="p-3 text-left">Customer</th><th className="p-3 text-right">Total</th><th className="p-3 text-left">Status</th><th className="p-3"></th></tr>
              </thead>
              <tbody>
                {visibleOrders.map((o) => {
                  const style = STATUS_STYLES[o.status] ?? STATUS_STYLES.pending;
                  return (
                    <tr key={o.id} className="border-b border-border/50 last:border-0">
                      <td className="p-3 font-mono text-xs">{o.order_number}</td>
                      <td className="p-3 capitalize">{o.game}</td>
                      <td className="p-3"><div className="font-semibold">{o.from_rank}</div><div className="text-xs text-muted-foreground">→ {o.to_rank}</div></td>
                      <td className="p-3 text-xs text-muted-foreground">{o.contact_email}</td>
                      <td className="p-3 text-right font-bold text-success">{formatEUR(Number(o.total_price))}</td>
                      <td className="p-3">
                        <Select value={o.status} onValueChange={(v) => updateStatus(o.id, v as typeof STATUSES[number])}>
                          <SelectTrigger aria-label={t('orderTools.status')+' · '+o.order_number} className={cn("h-8 w-36 border", style.className)}><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {STATUSES.map((s) => <SelectItem key={s} value={s}>{STATUS_STYLES[s].label}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="p-3">
                        <div className="flex justify-end gap-1">
                          <Button asChild size="sm" variant="ghost"><Link to={`/orders/${o.id}`}>Open</Link></Button>
                          {o.closed_at ? (
                            <Button size="sm" variant="ghost" onClick={() => reopenOrder(o)}>Reopen</Button>
                          ) : ["completed", "cancelled", "refunded"].includes(o.status) ? (
                            <Button size="sm" variant="ghost" className="gap-1" onClick={() => closeOrder(o)}>
                              <Archive className="h-3.5 w-3.5" /> Close
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div id="coaches"><CoachingSessions /></div>
        {isOwner && <div id="access"><OwnerPanel /></div>}
        <CoachProfileEditor review />
      </main>
    </div>
  );
};

const StatCard = ({ icon: Icon, label, value, accent = "text-foreground" }: { icon: React.ElementType; label: string; value: string | number; accent?: string }) => (
  <div className="rounded-2xl border border-border bg-card p-4">
    <div className="flex items-center justify-between">
      <div className="text-xs uppercase text-muted-foreground">{label}</div>
      <Icon className="h-4 w-4 text-muted-foreground" />
    </div>
    <div className={cn("mt-4 text-2xl font-bold tracking-tight tabular-nums", accent)}>{value}</div>
  </div>
);

export default Admin;
