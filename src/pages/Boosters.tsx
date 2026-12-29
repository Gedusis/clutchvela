import { touchPresence } from "@/lib/boosterPresence";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Header } from "@/components/sections/Header";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Loader2, RefreshCw, ChevronRight, CheckCircle2, Clock3, Hand, BadgeCheck, ShieldAlert } from "lucide-react";
import { sharedOrderFields, type OrderRow } from "@/lib/orderHelpers";
import { OrderRoute } from "@/components/OrderRoute";
import { Progress } from "@/components/ui/progress";
import "@/styles/dashboard.css";
import "@/styles/portal.css";
import { BoosterEarnings } from "@/components/BoosterEarnings";
import { BoosterAlerts } from "@/components/BoosterAlerts";
import { AdminDiscordCallback } from "@/components/DiscordTest";
import { testPrefix } from "@/lib/boosterDiscord";
import { useReadAdminAlerts } from "@/hooks/useAdminAlerts";
import { CoachProfileEditor } from "@/components/CoachProfileEditor";
import { useLocale } from "@/i18n/LocaleContext";
import {workflowQueue,isOverdue} from '@/lib/orderWorkflow';
import {StatePanel} from '@/components/StatePanel';
import {boundedRead} from '@/lib/boundedRead';

/** Booster portal: queue of unclaimed orders + booster's active orders. */
type QueueOrder = Pick<OrderRow,"id"|"order_number"|"game"|"region"|"mode"|"from_rank"|"to_rank"|"total_price"|"priority">;
function readQueue() {
  return boundedRead(()=> (supabase.rpc as (name:"available_boosts")=>PromiseLike<{data:QueueOrder[] | null;error:{message:string}|null}>)("available_boosts"));
}
const Boosters = () => {
  const {user,isAdmin}=useAuth();
  const {search}=useLocation();
  if (isAdmin && user && new URLSearchParams(search).get("state")?.startsWith(testPrefix)) {
    return <AdminDiscordCallback userId={user.id} search={search}/>;
  }
  return <BoosterPortal/>;
};

const BoosterPortal = () => {
  const { user, isAdmin } = useAuth();
  const { toast } = useToast();
  const { t, formatPrice,language } = useLocale();
  const [queue, setQueue] = useState<QueueOrder[]>([]);
  const [mine, setMine] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError,setLoadError]=useState(false);
  const [claimError,setClaimError]=useState('');
  const claimLock=useRef(false);
  const [claiming, setClaiming] = useState<string | null>(null);
  const [verified, setVerified] = useState<boolean | null>(null);
  const [regions, setRegions] = useState<string[]>([]);
  // Match available_boosts and claim_order without presenting admins as verified boosters.
  const canClaim = (order: QueueOrder) => isAdmin || (verified === true && regions.includes(order.region));
  const [mineView,setMineView]=useState<'active'|'overdue'|'completed'>('active');
  const [now,setNow]=useState(Date.now);
  const [claimed,setClaimed]=useState<QueueOrder|null>(null);
  const {hash}=useLocation();
  const offerId=/^#offer-([0-9a-f-]{36})$/.exec(hash)?.[1];
  const targetAvailable=queue.some(order=>order.id===offerId);
  useReadAdminAlerts(offerId?"/boosters"+hash:undefined);
  useEffect(()=>{
    if (!loading && !loadError && (offerId || hash==="#queue-title")) {
      document.getElementById(targetAvailable?"offer-"+offerId:"queue-title")?.scrollIntoView?.({block:"start"});
    }
  },[hash,offerId,targetAvailable,loading,loadError]);
  useEffect(()=>{
    const timer=window.setInterval(()=>setNow(Date.now()),60000);
    return ()=>window.clearInterval(timer);
  },[]);
  const groups = {
    active:workflowQueue(mine,"active",now),
    overdue:workflowQueue(mine,"overdue",now),
    completed:mine.filter(order=>order.status==="completed"),
  };
  const myOrders = groups[mineView];
  const prioritizedQueue=[...queue].sort((a,b)=>Number(b.priority)-Number(a.priority));

  const load = async (afterClaim=false) => {
    if (!user) return;
    if (!afterClaim) setLoading(true);
    setLoadError(false);
    if (!afterClaim) setClaimError("");
    try {const [{ data: q,error:qe }, { data: m,error:me }, { data: prof,error:pe }] = await Promise.all([
      readQueue(),
      boundedRead(signal=>supabase.from("orders").select(sharedOrderFields).eq("booster_id", user.id).order("created_at", { ascending: false }).abortSignal(signal)),
      boundedRead(signal=>supabase.from("booster_profiles").select("is_verified, booster_regions(region)").eq("user_id", user.id).eq("is_active", true).abortSignal(signal).maybeSingle()),
    ]);
    if(qe||me||pe)throw Error('Unavailable');
    setQueue((q ?? []) as QueueOrder[]);
    setMine((m ?? []) as OrderRow[]);
    setRegions((prof?.booster_regions ?? []).map(row => row.region).sort());
    setVerified(prof?.is_verified ?? false);
    return m ?? [];
    }catch{setLoadError(true);}finally{setLoading(false);}
  };

  useEffect(() => {
    if (!verified || !user) return;
    const touch = () => { if (!document.hidden) void Promise.resolve(touchPresence()).catch(() => {}); };
    touch();
    const timer = window.setInterval(touch,60000);
    document.addEventListener("visibilitychange",touch);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange",touch); };
  },[verified,user]);
  useEffect(() => { load(); }, [user]);
  // Realtime covers website alerts. Recheck on return and while visible even for muted accounts.
  useEffect(()=>{
    if (!user || loading || claiming || loadError) return;
    let active=true,revision=0;
    async function refreshOffers(){
      if (document.hidden || claimLock.current) return;
      const request=++revision;
      try {
        const {data,error}=await readQueue();
        if (active && request===revision && !claimLock.current && !error) setQueue((data??[]) as QueueOrder[]);
      } catch { /* Leave the last successful queue visible until the next refresh. */ }
    }
    const timer=window.setInterval(refreshOffers,45000);
    window.addEventListener("cv-offers",refreshOffers);
    document.addEventListener("visibilitychange",refreshOffers);
    return ()=>{
      active=false;
      window.clearInterval(timer);
      window.removeEventListener("cv-offers",refreshOffers);
      document.removeEventListener("visibilitychange",refreshOffers);
    };
  },[user,loading,claiming,loadError]);

  const claim = async (order: QueueOrder) => {
    const {id}=order;
    setClaimed(null);
    if(!canClaim(order) || claimLock.current)return;claimLock.current=true;
    setClaimError('');
    setClaiming(id);
    try {const { error } = await supabase.rpc("claim_order", { _order_id: id });
    if(error)throw new Error(error.message);
    toast({ title: t("boostersPage.claimedTitle"), description: t("boostersPage.claimedDesc") });
    const updated=await load(true);
    if(updated?.some(row=>row.id===id)){
      setMineView("active");
      setClaimed(order);
    }
    } catch (error) {
      setClaimError(error instanceof Error ? error.message : t("experience.loadError"));
      await load(true);
    }finally{claimLock.current=false;setClaiming(null);}
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main id="main-content" className="container cv-workspace cv-portal py-6 sm:py-8">
        <div className="cv-dash-heading">
          <div>
            <h1>{t("boostersPage.boosterPortal")}</h1>
            <p>{t("boostersPage.subtitle")}</p>
          </div>
          {verified && <span className="cv-result"><BadgeCheck aria-hidden/>{t("boostersPage.verifiedBadge")}</span>}
        </div>
        {verified && user && <BoosterAlerts key={user.id} userId={user.id}/>}
        {!isAdmin && verified === false && <div className="cv-verification-note">
          <ShieldAlert aria-hidden size={20}/>
          <div><strong>{t("boostersPage.pendingTitle")}</strong><p>{t("boostersPage.pendingBody")}</p></div>
        </div>}
        {claimError && <StatePanel error title={t("boostersPage.claimErrorTitle")} body={claimError}/>}
        {loading ? (
          <div className="cv-portal-grid motion-safe:animate-pulse" role="status" aria-label={t("common.loading")}>
            <div className="h-48 rounded-xl bg-card"/><div className="h-48 rounded-xl bg-card"/>
          </div>
        ) : loadError ? <StatePanel error body={t("experience.loadError")}><Button onClick={()=>void load()}>{t("common.tryAgain")}</Button></StatePanel> : (
          <div className="cv-portal-grid">
            <section aria-labelledby="assigned-title">
              <h2 id="assigned-title">{t("workspace.assignedOrders")}</h2>
              <div role="group" aria-label={t("workflow.title")} className="cv-mine-tabs">
                {(["active","overdue","completed"] as const).map(key=>
                  <Button variant="ghost" aria-pressed={mineView===key} key={key} onClick={()=>setMineView(key)}>
                    {t("workflow."+key)} <b>{groups[key].length}</b>
                  </Button>)}
              </div>
              {claimed && <p role="status" className="cv-result" key={claimed.id}>
                <CheckCircle2 aria-hidden/>{t("workspace.claimedOrder",{order:claimed.order_number})}
              </p>}
              {myOrders.length===0 ? <p className="cv-portal-empty">{t(mineView==="active"?"boostersPage.myActiveEmpty":"workflow.empty")}</p> :
              <ul>
                {myOrders.map(order=>{
                  const late = isOverdue(order,now);
                  const pct = order.status==="completed"?100:Math.max(0,Math.min(100,order.progress_pct ?? 0));
                  return <li key={order.id}>
                    <Link to={"/orders/"+order.id+(order.id===claimed?.id ? "#order-chat" : "")} className="cv-assigned-order" data-late={late} data-claimed={order.id===claimed?.id}>
                      <div className="cv-order-meta">
                        <span>{order.order_number}</span>
                        <strong>{t(late?"workflow.overdue":"orderFlow.status."+order.status)}</strong>
                        <ChevronRight className="ml-auto" size={18} aria-hidden/>
                      </div>
                      <OrderRoute order={order}/>
                      {order.id===claimed?.id && <span className="text-sm font-semibold text-accent">{t("workflow.chat")} →</span>}
                      <div className="flex items-center gap-3 text-sm tabular-nums">
                        <Progress className="h-1.5" value={pct} aria-label={t("workspace.progress")}/>{pct}%
                      </div>
                      {order.status!=="completed" && order.eta_at && <time dateTime={order.eta_at}>
                        <Clock3 size={15} aria-hidden/>{t("workspace.eta")} · {new Date(order.eta_at).toLocaleString(language,{dateStyle:"medium",timeStyle:"short"})}
                      </time>}
                    </Link>
                  </li>;
                })}
              </ul>}
            </section>
            <section aria-labelledby="queue-title">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-2">
                <h2 id="queue-title" className="scroll-mt-24">{t("boostersPage.queueHeading",{count:queue.length})}</h2>
                <Button variant="ghost" className="min-h-11 gap-2" disabled={!!claiming} onClick={() => void load()}>
                  <RefreshCw aria-hidden/>{t("room.refresh")}
                </Button>
              </div>
              {verified && !isAdmin && <p className="mb-4 text-sm text-muted-foreground">
                {regions.length ? <>{t("room.regions")} · <strong className="text-foreground">{regions.join(" · ")}</strong></> : t("room.noRegions")}
              </p>}
              {offerId && !targetAvailable && !mine.some(order=>order.id===offerId) && <p role="status" className="mb-4 text-sm text-accent">{t("boosterAlerts.gone")}</p>}
              {!queue.length ? <p className="cv-portal-empty">{t("boostersPage.queueEmpty")}</p> :
              <ul>
                {prioritizedQueue.map(order=>(
                  <li key={order.id} id={"offer-"+order.id} className="cv-available-order scroll-mt-24 target:ring-2 target:ring-inset target:ring-accent">
                    <div className="cv-order-meta">
                      <span>{order.order_number}</span>
                      {order.priority && <strong>{t("boostersPage.priority")}</strong>}
                    </div>
                    <OrderRoute order={order}/>
                    <div className="cv-claim-line">
                      <div>
                        <strong>{t("access.net")} {formatPrice(Math.round(Math.round(Number(order.total_price)*100)*7/10)/100)}</strong>
                        <p>{t("access.gross")} {formatPrice(Number(order.total_price))} · {t("access.fee")} 30% ({formatPrice(Math.round(Math.round(Number(order.total_price)*100)*3/10)/100)})</p>
                      </div>
                      <Button disabled={claiming!==null || !canClaim(order)} onClick={()=>void claim(order)}>
                        {claiming===order.id ? <><Loader2 aria-hidden className="motion-safe:animate-spin"/>{t("workspace.claiming")}</> :
                          <><Hand aria-hidden/>{t("boostersPage.claim")}</>}
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>}
              {queue.length>0 && <p className="mt-4 text-sm text-muted-foreground">{t("access.exception")}</p>}
            </section>
          </div>
        )}
        <BoosterEarnings />
        <CoachProfileEditor key={user?.id} />
      </main>
    </div>
  );
};

export default Boosters;
