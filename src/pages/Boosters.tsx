import { touchPresence } from "@/lib/boosterPresence";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Header } from "@/components/sections/Header";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Loader2, PackageOpen, CheckCircle2, Hourglass, Hand, BadgeCheck, ShieldAlert } from "lucide-react";
import { STATUS_STYLES, type OrderRow } from "@/lib/orderHelpers";
import { cn } from "@/lib/utils";
import { BoosterEarnings } from "@/components/BoosterEarnings";
import { CoachProfileEditor } from "@/components/CoachProfileEditor";
import { useLocale } from "@/i18n/LocaleContext";
import {workflowQueue} from '@/lib/orderWorkflow';
import {StatePanel} from '@/components/StatePanel';
import {boundedRead} from '@/lib/boundedRead';

/** Booster portal: queue of unclaimed orders + booster's active orders. */
type QueueOrder = Pick<OrderRow,"id"|"order_number"|"game"|"region"|"mode"|"from_rank"|"to_rank"|"total_price"|"priority">;
const Boosters = () => {
  const { user, isAdmin } = useAuth();
  const { toast } = useToast();
  const { t, formatPrice } = useLocale();
  const [queue, setQueue] = useState<QueueOrder[]>([]);
  const [mine, setMine] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError,setLoadError]=useState(false);
  const [claimError,setClaimError]=useState('');
  const claimLock=useRef(false);
  const [claiming, setClaiming] = useState<string | null>(null);
  const [verified, setVerified] = useState<boolean | null>(null);
  // Match available_boosts and claim_order without presenting admins as verified boosters.
  const canClaim = isAdmin || verified === true;
  const [mineView,setMineView]=useState<'active'|'overdue'|'completed'>('active');
  const myOrders=mineView==='completed'?mine.filter(order=>order.status==='completed'):workflowQueue(mine,mineView);
  const prioritizedQueue=[...queue].sort((a,b)=>Number(b.priority)-Number(a.priority));

  const load = async () => {
    if (!user) return;
    setLoading(true);
    setLoadError(false);
    try {const [{ data: q,error:qe }, { data: m,error:me }, { data: prof,error:pe }] = await Promise.all([
      boundedRead(()=> (supabase.rpc as (name:"available_boosts")=>PromiseLike<{data:QueueOrder[] | null;error:{message:string}|null}>)("available_boosts")),
      boundedRead(signal=>supabase.from("orders").select("*").eq("booster_id", user.id).order("created_at", { ascending: false }).abortSignal(signal)),
      boundedRead(signal=>supabase.from("booster_profiles").select("is_verified").eq("user_id", user.id).eq("is_active", true).abortSignal(signal).maybeSingle()),
    ]);
    if(qe||me||pe)throw Error('Unavailable');
    setQueue((q ?? []) as QueueOrder[]);
    setMine((m ?? []) as OrderRow[]);
    setVerified(prof?.is_verified ?? false);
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

  const claim = async (id: string) => {
    if(!canClaim || claimLock.current)return;claimLock.current=true;
    setClaimError('');
    setClaiming(id);
    try {const { error } = await supabase.rpc("claim_order", { _order_id: id });
    if(error)throw new Error(error.message);
    toast({ title: t("boostersPage.claimedTitle"), description: t("boostersPage.claimedDesc") });
    await load();
    }catch(error){setClaimError(error instanceof Error?error.message:t('experience.loadError'));}finally{claimLock.current=false;setClaiming(null);}
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main id="main-content" className="container py-10">
        <div className="mb-8">
          <div className="mb-1 inline-flex items-center gap-2 rounded-full bg-primary/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary-glow">
            <Hand className="h-3 w-3" /> {t("boostersPage.boosterPortal")}
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight">{t("boostersPage.title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("boostersPage.subtitle")}</p>
          {verified === true && (
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-success/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-success">
              <BadgeCheck className="h-3.5 w-3.5" /> {t("boostersPage.verifiedBadge")}
            </div>
          )}
          {!isAdmin && verified === false && (
            <div className="mt-3 flex items-start gap-2 rounded-2xl border border-accent/40 bg-accent/10 p-4 text-sm text-accent">
              <ShieldAlert className="mt-0.5 h-4 w-4 flex-shrink-0" />
              <div>
                <div className="font-bold">{t("boostersPage.pendingTitle")}</div>
                <div className="text-accent/80">{t("boostersPage.pendingBody")}</div>
              </div>
            </div>
          )}
        </div>

        {claimError&&<StatePanel error title={t('boostersPage.claimErrorTitle')} body={claimError}/>}
        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-accent" /></div>
        ) : loadError ? <StatePanel error body={t('experience.loadError')}><Button onClick={()=>void load()}>{t('common.tryAgain')}</Button></StatePanel> : (
          <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
            {/* Queue */}
            <section>
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-muted-foreground">
                <PackageOpen className="h-4 w-4" /> {t("boostersPage.queueHeading", { count: queue.length })}
              </h2>
              {queue.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-card/40 p-10 text-center text-sm text-muted-foreground">
                  {t("boostersPage.queueEmpty")}
                </div>
              ) : (
                <div className="grid gap-3">
                  {prioritizedQueue.map((o) => (
                    <div key={o.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                          <span className="font-mono font-semibold text-foreground">{o.order_number}</span>
                          <span>·</span>
                          <span className="capitalize">{o.game}</span>
                          <span>·</span>
                          <span>{o.region} · {o.mode}</span>
                          {o.priority && <span className="rounded-full bg-primary/20 px-2 py-0.5 text-[10px] font-bold uppercase text-primary-glow">{t("boostersPage.priority")}</span>}
                        </div>
                        <div className="mt-1 text-base font-bold">
                          {o.from_rank} <span className="text-muted-foreground">→</span> {o.to_rank}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="text-sm tabular-nums">
                          <div className="font-bold text-success">{t("access.net")} {formatPrice(Math.round(Math.round(Number(o.total_price)*100)*7/10)/100)}</div>
                          <div>{t("access.gross")} {formatPrice(Number(o.total_price))} · {t("access.fee")} 30% ({formatPrice(Math.round(Math.round(Number(o.total_price)*100)*3/10)/100)})</div>
                          <p className="text-muted-foreground">{t("access.exception")}</p>
                        </div>
                        <Button variant="hero" size="sm" disabled={claiming !== null || !canClaim} onClick={() => claim(o.id)}>
                          {claiming === o.id ? <Loader2 className="h-4 w-4 animate-spin" /> : t("boostersPage.claim")}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* My active */}
            <aside>
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-muted-foreground">
                <Hourglass className="h-4 w-4" /> {t("boostersPage.myActiveHeading", { count: workflowQueue(mine,'active').length })}
              </h2>
              <div role="group" aria-label={t('workflow.title')} className="mb-3 flex flex-wrap gap-2">{(['active','overdue','completed'] as const).map(key=><Button size="sm" variant={mineView===key?'default':'outline'} aria-pressed={mineView===key} key={key} onClick={()=>setMineView(key)}>{t('workflow.'+key)}</Button>)}</div>
              {myOrders.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-card/40 p-6 text-center text-sm text-muted-foreground">
                  {t("boostersPage.myActiveEmpty")}
                </div>
              ) : (
                <div className="grid gap-2">
                  {myOrders.map((o) => {
                    const s = STATUS_STYLES[o.status] ?? STATUS_STYLES.pending;
                    const Icon = o.status === "completed" ? CheckCircle2 : Hourglass;
                    return (
                      <Link key={o.id} to={`/orders/${o.id}`} className="block rounded-xl border border-border bg-card p-4 transition-colors hover:border-accent/50">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs text-muted-foreground">{o.order_number}</span>
                          <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider", s.className)}>
                            <Icon className="h-3 w-3" /> {s.label}
                          </span>
                        </div>
                        <div className="mt-1 text-sm font-bold">{o.from_rank} → {o.to_rank}</div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </aside>
          </div>
        )}
        <BoosterEarnings />
        <CoachProfileEditor key={user?.id} />
      </main>
    </div>
  );
};

export default Boosters;
