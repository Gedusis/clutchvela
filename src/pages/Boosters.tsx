import { touchPresence } from "@/lib/boosterPresence";
import { useEffect, useState } from "react";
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

/** Booster portal: queue of unclaimed orders + booster's active orders. */
type QueueOrder = Pick<OrderRow,"id"|"order_number"|"game"|"region"|"mode"|"from_rank"|"to_rank"|"total_price"|"priority">;
const Boosters = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const { t, formatPrice } = useLocale();
  const [queue, setQueue] = useState<QueueOrder[]>([]);
  const [mine, setMine] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState<string | null>(null);
  const [verified, setVerified] = useState<boolean | null>(null);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const [{ data: q }, { data: m }, { data: prof }] = await Promise.all([
      (supabase.rpc as (name:"available_boosts")=>PromiseLike<{data:QueueOrder[] | null}>)("available_boosts"),
      supabase.from("orders").select("*").eq("booster_id", user.id).order("created_at", { ascending: false }),
      supabase.from("booster_profiles").select("is_verified").eq("user_id", user.id).maybeSingle(),
    ]);
    setQueue((q ?? []) as QueueOrder[]);
    setMine((m ?? []) as OrderRow[]);
    setVerified(prof?.is_verified ?? false);
    setLoading(false);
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
    setClaiming(id);
    const { error } = await supabase.rpc("claim_order", { _order_id: id });
    setClaiming(null);
    if (error) {
      toast({ title: t("boostersPage.claimErrorTitle"), description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: t("boostersPage.claimedTitle"), description: t("boostersPage.claimedDesc") });
    load();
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
          {verified === false && (
            <div className="mt-3 flex items-start gap-2 rounded-2xl border border-accent/40 bg-accent/10 p-4 text-sm text-accent">
              <ShieldAlert className="mt-0.5 h-4 w-4 flex-shrink-0" />
              <div>
                <div className="font-bold">{t("boostersPage.pendingTitle")}</div>
                <div className="text-accent/80">{t("boostersPage.pendingBody")}</div>
              </div>
            </div>
          )}
        </div>

        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-accent" /></div>
        ) : (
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
                  {queue.map((o) => (
                    <div key={o.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5">
                      <div>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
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
                      <div className="flex items-center gap-3">
                        <div className="text-lg font-extrabold text-success">{formatPrice(Number(o.total_price))}</div>
                        <Button variant="hero" size="sm" disabled={claiming === o.id || verified === false} onClick={() => claim(o.id)}>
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
                <Hourglass className="h-4 w-4" /> {t("boostersPage.myActiveHeading", { count: mine.length })}
              </h2>
              {mine.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-card/40 p-6 text-center text-sm text-muted-foreground">
                  {t("boostersPage.myActiveEmpty")}
                </div>
              ) : (
                <div className="grid gap-2">
                  {mine.map((o) => {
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
