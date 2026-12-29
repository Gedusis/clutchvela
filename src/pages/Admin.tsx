import { canLeaveWorkspace } from "@/hooks/useUnsavedChanges";
import {filterOrders,orderStatuses} from "@/lib/orderFilters";
import "@/styles/receipt-admin.css";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/sections/Header";
import {OperationalStatus} from '@/components/OperationalStatus';
import {OrderWorkflow} from '@/components/OrderWorkflow';
import { OrderCompletion } from "@/components/OrderCompletion";
import { Button } from "@/components/ui/button";
import { Loader2, RefreshCw, ShieldCheck, BadgeCheck, Hand, Users, Package, TrendingUp, Clock, Trash2, Archive } from "lucide-react";
import { CheckCircle2, XCircle, FileImage, UserMinus, Star, Wallet, CreditCard, Headset, Tags, GraduationCap, Activity, ChevronRight } from "lucide-react";
import { formatOrderTotal, STATUS_STYLES, type OrderRow } from "@/lib/orderHelpers";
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

import { BoosterRegions, type Region } from "@/components/BoosterRegions";
import { AccountAdmin } from "@/components/AccountAdmin";
import { PaymentIssues } from "@/components/PaymentIssues";
import { AdminReviews } from "@/components/AdminReviews";
import { AdminPayouts } from "@/components/AdminPayouts";
import { AdminTips } from "@/components/AdminTips";
import { NotificationCenter } from "@/components/NotificationCenter";
import { AdminAlerts } from "@/components/AdminAlerts";
import { useAdminAlerts } from "@/hooks/useAdminAlerts";
import { useAdminOrderViews } from "@/hooks/useAdminOrderViews";
import { ChatModeration } from "@/components/ChatModeration";
import { Heart, ShieldAlert, Bell } from "lucide-react";

const STATUSES = ["pending", "paid", "in_progress", "completed", "cancelled", "refunded"] as const;

interface BoosterRow {
  booster_regions: { region: Region }[];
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

const Admin = () => {
  const {t,language}=useLocale();
  const {hash} = useLocation();
  const navigate = useNavigate();
  const [chatCount, setChatCount] = useState<number | null>(0);
  const [paymentCount,setPaymentCount] = useState<number | null>();
  const [snapshot,setSnapshot]=useState<Date>();
  const { toast } = useToast();
  const { isOwner, isAdmin } = useAuth();
  const alerts = useAdminAlerts();
  const orderViews = useAdminOrderViews();
  const [query,setQuery]=useState(""), [statusFilter,setStatusFilter]=useState("all");
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [completion, setCompletion] = useState<OrderRow>();
  const [boosters, setBoosters] = useState<BoosterRow[]>([]);
  const [selections, setSelections] = useState<Record<string, Region[]>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [applications, setApplications] = useState<ApplicationRow[]>([]);
  const [showClosed, setShowClosed] = useState(false);
  const [proofUrls, setProofUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [loadError,setLoadError]=useState(false);

  const load = async () => {
    setLoading(true);
    setLoadError(false);
    try {const [{ data: o,error:oe }, { data: b,error:be }, { data: a,error:ae }] = await Promise.all([
      boundedRead(signal=>supabase.from("order_receipts").select("*").order("created_at", { ascending: false }).abortSignal(signal)),
      boundedRead(signal=>supabase.from("booster_profiles").select("id, user_id, display_name, is_verified, is_active, peak_rank, main_games, created_at, booster_regions(region)").order("created_at", { ascending: false }).abortSignal(signal)),
      boundedRead(signal=>supabase.from("booster_applications").select("id, user_id, display_name, peak_rank, main_games, languages, pitch, proof_url, status, created_at").order("created_at", { ascending: false }).abortSignal(signal)),
    ]);
    if(oe||be||ae)throw Error('Unavailable');
    setOrders((o ?? []) as OrderRow[]);
    setBoosters((b ?? []) as BoosterRow[]);
    setApplications((a ?? []) as ApplicationRow[]);

    // Generate signed URLs for proof images so admins can preview them.
    const apps = (a ?? []) as ApplicationRow[];
    const urls: Record<string, string> = {};
    await Promise.all(apps.filter((x) => x.proof_url).map(async (x) => {
      const { data: signed } = await boundedRead(()=>supabase.storage.from("rank-proofs").createSignedUrl(x.proof_url!, 600));
      if (signed?.signedUrl) urls[x.id] = signed.signedUrl;
    }));
    setProofUrls(urls);
    setSnapshot(new Date());
    }catch{setLoadError(true);}finally{setLoading(false);}
  };
  useEffect(() => { load(); }, []);

  const updateStatus = async (order: OrderRow, status: typeof STATUSES[number]) => {
    if (status === "completed") {
      setCompletion(order);
      return;
    }
    const {error} = await supabase.from("orders").update({status})
      .eq("id",order.id).eq("status",order.status).select("id").single();
    if(error){toast({title:t("orderDetail.toastCouldNotUpdate"),description:t("room.failed"),variant:"destructive"});return;}
    toast({title:t("orderDetail.toastProgressUpdated")});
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

  const saveRegion = async (b: BoosterRow, region: Region, enabled: boolean) => {
    if (saving) return;
    setSaving(b.id);
    try {
      const { error } = await supabase.rpc("set_booster_region", { _user_id: b.user_id, _region: region, _enabled: enabled });
      if (error) throw error;
      setBoosters(rows => rows.map(row => row.id !== b.id ? row : { ...row, booster_regions: enabled
        ? [...row.booster_regions, { region }] : row.booster_regions.filter(r => r.region !== region) }));
      toast({ title: t("room.updated"), description: b.display_name });
    } catch {
      toast({ title: t("room.failed"), variant: "destructive" });
    } finally { setSaving(null); }
  };

  const reviewApplication = async (app: ApplicationRow, decision: "approve" | "reject") => {
    const regions = selections[app.id] ?? [];
    if (saving || (decision === "approve" && !regions.length)) return;
    const note = decision === "reject" ? window.prompt(t("workspace.reason")) : null;
    if (decision === "reject" && note === null) return;
    setSaving(app.id);
    try {
      const { error } = decision === "approve"
        ? await supabase.rpc("approve_booster_for_regions", { _application_id: app.id, _regions: regions })
        : await supabase.rpc("reject_booster_application", { _application_id: app.id, _note: note });
      if (error) throw error;
      toast({ title: decision === "approve" ? "Application approved" : "Application rejected", description: app.display_name });
      await load();
    } catch {
      toast({ title: t("room.failed"), variant: "destructive" });
    } finally { setSaving(null); }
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

  const visibleOrders=filterOrders(orders.filter(o=>showClosed||!o.closed_at),{game:"all",query,status:statusFilter});
  const totalRevenue = orders.filter((o) => ["paid", "in_progress", "completed"].includes(o.status)).reduce((sum, o) => sum + Number(o.total_price), 0);
  const pendingRequests = orders.filter((o) => o.status === "paid" && !o.booster_id).length;
  const inProgress = orders.filter((o) => o.status === "in_progress").length;
  const verifiedBoosters = boosters.filter((b) => b.is_verified).length;
  const pendingBoosters = boosters.filter((b) => !b.is_verified);
  const pendingApps = applications.filter((a) => a.status === "pending");

  const sections = [
    {id:"orders", label:t("adminDesign.queue"), icon:Package, count:pendingRequests},
    {id:"listings", label:t("workspace.listings"), icon:Tags},
    {id:"payments", label:t("workspace.payments"), icon:CreditCard, count:paymentCount},
    ...(isAdmin ? [{id:"payouts", label:t("payouts.title"), icon:Wallet}] : []),
    {id:"moderation", label:t("moderation.queue"), icon:ShieldAlert, count:chatCount},
    ...(isAdmin ? [{id:"reviews", label:t("ratings.queue"), icon:Star}] : []),
    {id:"tips", label:t("tips.queue"), icon:Heart},
    {id:"boosters", label:t("workspace.boosters"), icon:Users, count:pendingApps.length + pendingBoosters.length},
    {id:"coaching", label:t("coachingPage.nav"), icon:GraduationCap},
    {id:"support", label:t("adminDesign.support"), icon:Headset,count:alerts.filter(row=>row.kind!=="adminOrder").length},
    ...(isOwner ? [{id:"staff", label:t("adminDesign.staff"), icon:ShieldCheck}] : []),
    ...(isAdmin ? [{id:"notifications", label:t("alerts.title"), icon:Bell}] : []),
    {id:"system", label:t("polish.diagnostics"), icon:Activity},
  ];
  const aliases: Record<string,string> = {
    "account-listings":"listings", "order-table-title":"orders", "workflow-title":"orders",
    "booster-table-title":"boosters", applications:"boosters", coaches:"coaching", access:"staff",
  };
  const key = hash.slice(1);
  const panel = sections.find(s=>s.id !== "support" && s.id === (aliases[key] ?? key)) ?? sections[0];
  const destination = (id:string) => id==="support" ? "/admin/support" : "#"+id;
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main id="main-content" className="container cv-workspace cv-admin py-6 sm:py-8">
        <div className="cv-dash-heading">
          <div><h1>{t("nav.admin")}</h1><p>{t("adminDesign.description")}</p></div>
          <div className="cv-dash-actions">
            {isAdmin && <AdminAlerts/>}
            {(panel.id==="orders"||panel.id==="boosters")&&<>
            <span role="status" className="text-sm text-muted-foreground">
              {!loading&&!loadError&&snapshot&&<span key={snapshot.getTime()} className="cv-snapshot"><CheckCircle2 size={16} aria-hidden/>{t('adminDesign.refreshed',{time:snapshot.toLocaleTimeString(language)})}</span>}
            </span>
            <Button variant="outline" disabled={loading} onClick={()=>void load()}><RefreshCw aria-hidden className={loading?"motion-safe:animate-spin":""}/>{loading?t('common.loading'):t('adminDesign.refresh')}</Button>
            </>}
          </div>
        </div>
        <div className="cv-admin-layout">
          <nav data-no-reveal aria-label={t("adminDesign.panel")} className="cv-admin-nav">
            {sections.map(({id,label,icon:Icon,count})=>(
              <Link key={id} to={destination(id)} aria-current={panel.id===id?"page":undefined}>
                <Icon size={18} aria-hidden/><span>{label}</span>
                {count===null ? <span className="text-destructive" aria-label={t("finish.issueFailed")}>!</span> :
                  count ? <b aria-label={t("adminDesign.pending",{count})}>{count}</b> :
                  panel.id===id && <ChevronRight size={16} aria-hidden/>}
              </Link>
            ))}
          </nav>
          <label className="cv-admin-switch">{t("adminDesign.panel")}
            <select value={panel.id} onChange={event=>{
              if(event.target.value!=="support"||canLeaveWorkspace()) navigate(destination(event.target.value));
            }}>
              {sections.map(({id,label,count})=><option key={id} value={id}>{label}{count ? " ("+count+")" : count===null?" (!)":""}</option>)}
            </select>
          </label>
          <div className="cv-admin-content" id={panel.id}>
          <div hidden={panel.id!=="listings"}><AccountAdmin /></div>
          <div hidden={panel.id!=="payments"}><PaymentIssues refresh={load} onCount={setPaymentCount} /></div>
          <ChatModeration active={panel.id==="moderation"} onCount={setChatCount}/>
          {panel.id==="payouts" && isAdmin && <AdminPayouts/>}
          {panel.id==="reviews" && isAdmin && <AdminReviews/>}
          {panel.id==="tips" && <AdminTips/>}
          {panel.id==="notifications" && isAdmin && <NotificationCenter/>}
          {panel.id==="system" && <OperationalStatus/>}
          {panel.id==="coaching" && <div id="coaches"><CoachingSessions /><CoachProfileEditor review /></div>}
          {panel.id==="staff" && isOwner && <div id="access"><OwnerPanel /></div>}
          {(panel.id==="orders" || panel.id==="boosters") && <>
        {loadError&&<StatePanel error body={t('experience.loadError')}><Button onClick={()=>void load()}>{t('common.tryAgain')}</Button></StatePanel>}
        {loading && <div role="status" aria-label={t('common.loading')} className="cv-admin-metrics motion-safe:animate-pulse">{Array.from({length:5},(_,i)=><div key={i} className="h-24 bg-muted"/>)}</div>}
        {!loading&&!loadError&&panel.id==="orders"&&<>
          <div className="cv-admin-metrics">
            <StatCard icon={Package} label={t('adminDesign.orders')} value={orders.length} />
            <StatCard icon={Clock} label={t('adminDesign.waiting')} value={pendingRequests} accent="text-accent" />
            <StatCard icon={TrendingUp} label={t('adminDesign.active')} value={inProgress} />
            <StatCard icon={Users} label={t('adminDesign.verified')} value={`${verifiedBoosters}/${boosters.length}`} />
            <StatCard icon={ShieldCheck} label={t('adminDesign.paid')} value={formatEUR(totalRevenue)} accent="text-success" />
          </div>
          <p className="mb-6 mt-3 text-sm leading-relaxed text-muted-foreground">{t('adminDesign.scope')}</p>
          <OrderWorkflow orders={orders}/>
        </>}

        {!loading&&!loadError&&panel.id==="boosters" && <>
        {/* Booster applications queue */}
        <section className="cv-applications">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <FileImage className="h-4 w-4 text-accent" />
            <h2 id="applications" className="text-xl font-bold">{t("adminDesign.applications")}</h2>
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
                    <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-border pt-3">
                      <BoosterRegions name={a.display_name} regions={selections[a.id] ?? []} busy={saving !== null}
                        onToggle={(region, enabled) => setSelections(prev => {
                          const current = prev[a.id] ?? [];
                          return { ...prev, [a.id]: enabled ? [...current, region] : current.filter(r => r !== region) };
                        })}/>
                      <Button size="sm" variant="hero" className="min-h-11 gap-1" disabled={saving !== null || !selections[a.id]?.length} onClick={() => reviewApplication(a, "approve")}>
                        <CheckCircle2 className="h-4 w-4" /> Approve
                      </Button>
                      <Button size="sm" variant="outline" className="min-h-11 gap-1" disabled={saving !== null} onClick={() => reviewApplication(a, "reject")}>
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
            <h2 id="booster-table-title" className="text-lg font-bold">{t("adminDesign.verification")}</h2>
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
            <div role="region" aria-labelledby="booster-table-title">
              <p className="mb-4 text-sm leading-relaxed text-muted-foreground">{t("room.regionHelp")}</p>
              <ul className="divide-y divide-border rounded-xl border border-border bg-card">
                {boosters.map(b => (
                  <li key={b.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 p-4 text-sm">
                    <div className="min-w-0 flex-1 basis-52 [overflow-wrap:anywhere]">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link to={`/boosters/${b.id}`} className="font-semibold hover:text-accent focus-visible:underline">{b.display_name}</Link>
                        {!b.is_active ? <span className="text-muted-foreground">{t("room.inactive")}</span> : b.is_verified
                          ? <span className="inline-flex items-center gap-1 text-success"><BadgeCheck size={15}/> Verified</span>
                          : <span className="text-accent">Pending</span>}
                      </div>
                      <p className="mt-1 capitalize">{b.main_games.join(", ") || "—"} · {b.peak_rank ?? "—"}</p>
                      <p className="text-muted-foreground">Joined {new Date(b.created_at).toLocaleDateString(language)}</p>
                    </div>
                    <BoosterRegions name={b.display_name} regions={b.booster_regions.map(r => r.region)} busy={saving !== null}
                      onToggle={(region, enabled) => void saveRegion(b, region, enabled)}/>
                    <div className="flex flex-wrap gap-1 [&>button]:min-h-11">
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
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        </>}
        {!loadError&&panel.id==="orders"&&<>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-3">
          <h2 id="order-table-title" className="text-xl font-bold">{t("workspace.allOrders")}</h2>
          <Button size="sm" variant="ghost" onClick={() => setShowClosed((v) => !v)}>
            {showClosed ? "Hide closed orders" : `Show closed orders (${orders.filter((o) => o.closed_at).length})`}
          </Button>
        </div>
        <div className="cv-admin-filters">
          <label>{t("studio.findOrder")}
            <input type="search" value={query} onChange={e=>setQuery(e.target.value)} className="min-h-11 rounded-md border border-input bg-background px-3 text-base font-normal" />
          </label>
          <div className="grid gap-2">
            <label htmlFor="admin-status">{t("orderTools.status")}</label>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger id="admin-status" className="min-h-11"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("orderTools.allStatuses")}</SelectItem>
                {orderStatuses.map(item=><SelectItem key={item} value={item}>{t("orderFlow.status."+item)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <span role="status">{t("orderTools.count",{shown:visibleOrders.length,total:orders.filter(o=>showClosed||!o.closed_at).length})}</span>
          <Button variant="outline" disabled={!query && statusFilter==="all"} onClick={()=>{setQuery("");setStatusFilter("all")}}>{t("orderTools.clear")}</Button>
        </div>

        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-accent" /></div>
        ) : (
          <div tabIndex={0} role="region" aria-labelledby="order-table-title" className="mt-3 overflow-x-auto rounded-2xl border border-border bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {/* Keep table semantics when narrow screens switch rows to CSS grid. */}
            <table role="table" aria-labelledby="order-table-title" className="cv-admin-orders w-full text-sm">
              <thead role="rowgroup" className="border-b border-border bg-background/40 text-xs uppercase tracking-wider text-muted-foreground">
                <tr role="row">
                  <th role="columnheader" scope="col" className="p-3 text-left">Order</th>
                  <th role="columnheader" scope="col" className="p-3 text-left">Game</th>
                  <th role="columnheader" scope="col" className="p-3 text-left">Boost</th>
                  <th role="columnheader" scope="col" className="p-3 text-left">Customer</th>
                  <th role="columnheader" scope="col" className="p-3 text-right">Total</th>
                  <th role="columnheader" scope="col" className="p-3 text-left">Status</th>
                  <th role="columnheader" scope="col" className="p-3"></th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {visibleOrders.map((o) => {
                  const style = STATUS_STYLES[o.status] ?? STATUS_STYLES.pending;
                  const numberId = `admin-order-${o.id}`;
                  const unseen = orderViews && !orderViews[o.id] && !o.closed_at &&
                    ["pending", "paid", "in_progress"].includes(o.status);
                  return (
                    <tr key={o.id} role="row" className={cn("border-b border-border/50 last:border-0", unseen && "order-unseen")}>
                      <th role="rowheader" scope="row" className="order-number p-3 text-left font-mono text-xs font-medium">
                        <div className="order-identity">
                          <span id={numberId}>{o.order_number}</span>
                          {unseen && <span className="order-new">{t("adminDesign.newOrder")}</span>}
                        </div>
                      </th>
                      <td role="cell" className="order-game whitespace-nowrap p-3 capitalize">{o.game}</td>
                      <td role="cell" className="order-boost p-3">
                        <span className="font-semibold">{o.from_rank}</span>{" "}
                        <span className="block text-xs text-muted-foreground">→ {o.to_rank}</span>
                      </td>
                      <td role="cell" className="order-customer p-3 text-muted-foreground">{o.contact_email}</td>
                      <td role="cell" className="order-total whitespace-nowrap p-3 text-right font-bold tabular-nums text-success">{formatOrderTotal(o,language)}</td>
                      <td role="cell" className="order-status p-3">
                        {o.status==="pending" && o.checkout_selection!=null ?
                          <span className="flex min-h-11 items-center gap-2 rounded-md border border-border bg-secondary px-3 py-2 text-sm font-medium leading-snug text-foreground">
                            <Clock aria-hidden className="size-4 shrink-0 text-accent"/>{t("orderFlow.waiting")}
                          </span> :
                        <Select value={o.status} onValueChange={(v) => updateStatus(o, v as typeof STATUSES[number])}>
                          <SelectTrigger aria-label={t('orderTools.status')+' · '+o.order_number} className={cn("h-auto min-h-11 gap-2 text-left hover:border-accent [&>span]:line-clamp-none [&>svg]:shrink-0", style.className)}><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {STATUSES.map((s) => <SelectItem key={s} value={s}
                              disabled={(s==="completed" && (Boolean(o.closed_at) || !["paid","in_progress"].includes(o.status))) ||
                                (o.status==="completed" && s!=="refunded" && s!=="completed")}>
                              {t("orderFlow.status."+s)}</SelectItem>)}
                          </SelectContent>
                        </Select>}
                      </td>
                      <td role="cell" className="order-actions p-3">
                        <div className="flex flex-wrap justify-end gap-2">
                          <Button asChild size="sm" variant="outline" className="min-h-11"><Link aria-describedby={numberId} to={`/orders/${o.id}`}>Open <ChevronRight aria-hidden /></Link></Button>
                          {o.closed_at ? (
                            <Button size="sm" variant="ghost" aria-describedby={numberId} onClick={() => reopenOrder(o)}>Reopen</Button>
                          ) : ["completed", "cancelled", "refunded"].includes(o.status) ? (
                            <Button size="sm" variant="ghost" className="gap-1" aria-describedby={numberId} onClick={() => closeOrder(o)}>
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
        </>}
        </>}
          </div>
        </div>
      </main>
      {completion && <OrderCompletion order={completion} onCancel={()=>setCompletion(undefined)}
        onComplete={()=>{setCompletion(undefined); void load();}}/>}
    </div>
  );
};

const StatCard = ({ icon: Icon, label, value, accent = "text-foreground" }: { icon: React.ElementType; label: string; value: string | number; accent?: string }) => (
  <div>
    <div className="flex items-center gap-2 text-sm text-muted-foreground">
      <Icon className="h-4 w-4 shrink-0" aria-hidden/>{label}
    </div>
    <strong className={cn("text-xl tracking-tight tabular-nums",accent)}>{value}</strong>
  </div>
);

export default Admin;
