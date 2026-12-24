import { useEffect, useState, useCallback,useRef } from "react";
import { Coins, Gift, Loader2, Lock, Send, Clock, PackageCheck, Truck, XCircle, Shuffle, Hand, MessagesSquare, Crown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useMembership } from "@/hooks/useMembership";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import {boundedRead} from '@/lib/boundedRead';
import {useLocale} from '@/i18n/LocaleContext';

type FieldKey = "discord" | "email" | "steam" | "riot";
type RewardKind = "random" | "choice" | "options" | "code";
type RewardGame = "cs2" | "valorant";

interface Reward {
  id: string;
  game: RewardGame;
  label: string;
  description: string;
  cost: number;
  kind: RewardKind;
  fields: FieldKey[];
}

const MIN_TOKENS_TO_REDEEM = 100;

const FIELD_LABEL: Record<FieldKey, string> = {
  discord: "Discord handle",
  email: "Contact email",
  steam: "Steam profile / trade link",
  riot: "Riot ID (name#tag)",
};

const KIND_META: Record<RewardKind, { label: string; hint: string; tone: string; icon: typeof Shuffle }> = {
  random: {
    label: "Fully random",
    hint: "Assigned at random by our team — you do not pick the item.",
    tone: "bg-muted text-muted-foreground border-border",
    icon: Shuffle,
  },
  choice: {
    label: "You choose",
    hint: "You pick your item from the eligible list when we fulfil the request.",
    tone: "bg-accent/15 text-accent border-accent/30",
    icon: Hand,
  },
  options: {
    label: "Pick from our options",
    hint: "We message you photos of the skins we currently have available, and you pick the one you want.",
    tone: "bg-accent/15 text-accent border-accent/30",
    icon: MessagesSquare,
  },
  code: {
    label: "Delivered by our team",
    hint: "After redeeming, our team messages you with the code and redemption instructions.",
    tone: "bg-warning/15 text-warning border-warning/30",
    icon: MessagesSquare,
  },
};

const CS2_FIELDS: FieldKey[] = ["email", "discord", "steam"];
const VAL_FIELDS: FieldKey[] = ["email", "discord", "riot"];

const REWARDS: Reward[] = [
  // CS2
  { id: "cs2-random-skin", game: "cs2", cost: 100, kind: "random", label: "1 random CS2 skin", description: "One completely random CS2 skin delivered to your Steam account. No selection — the skin is picked at random.", fields: CS2_FIELDS },
  { id: "cs2-5-random-skins", game: "cs2", cost: 250, kind: "random", label: "5 random CS2 skins", description: "Five completely random CS2 skins. You do not choose the skins — all five are picked at random.", fields: CS2_FIELDS },
  { id: "cs2-higher-tier-skin", game: "cs2", cost: 500, kind: "choice", label: "1 higher-tier CS2 skin", description: "A higher-tier CS2 skin of your choice. After you request it, we show you the eligible skins we can provide and you pick one.", fields: CS2_FIELDS },
  { id: "cs2-premium-skin-100", game: "cs2", cost: 750, kind: "options", label: "1 high-tier CS2 skin (up to €100)", description: "A high-tier CS2 skin with a final value of up to €100. We send you photos of the skins we have available in that value range and you choose your favourite.", fields: CS2_FIELDS },
  { id: "cs2-knife", game: "cs2", cost: 1000, kind: "random", label: "1 random CS2 knife skin", description: "A random CS2 knife skin. You do not choose the knife — it is selected at random by our team and sent straight to your Steam account.", fields: CS2_FIELDS },
  // Valorant
  { id: "val-bp-or-1000vp", game: "valorant", cost: 100, kind: "choice", label: "Battle Pass or 1000 VP", description: "Your choice of the current Valorant Battle Pass or 1000 Valorant Points, credited to your Riot account.", fields: VAL_FIELDS },
  { id: "val-skin-choice", game: "valorant", cost: 250, kind: "choice", label: "1 Valorant skin of your choice", description: "Any eligible Valorant skin you choose — knife/melee skins excluded.", fields: VAL_FIELDS },
  { id: "val-5000vp", game: "valorant", cost: 500, kind: "choice", label: "5000 Valorant Points", description: "5000 VP for your Riot account — you choose how you spend it in-game. Credited directly to your wallet.", fields: VAL_FIELDS },
  { id: "val-new-bundle", game: "valorant", cost: 750, kind: "code", label: "1 new Valorant bundle — free", description: "A full Valorant bundle for free (the current bundle available when your reward is fulfilled). After redeeming, we contact you and provide the gift card/code and redemption instructions.", fields: VAL_FIELDS },
  { id: "val-11000vp-gift", game: "valorant", cost: 1000, kind: "code", label: "11,000 VP gift card", description: "An 11,000 VP gift card. After redeeming, our team contacts you and provides the gift card code plus step-by-step redemption instructions.", fields: VAL_FIELDS },
];

type RedemptionStatus = "requested" | "awaiting_customer" | "fulfilled" | "delivered" | "rejected";
interface Redemption {
  id: string;
  reward_id: string;
  reward_label: string;
  tokens_spent: number;
  status: RedemptionStatus;
  delivery_info: Record<string, string> | null;
  admin_note: string | null;
  created_at: string;
  updated_at: string;
}

const STATUS_META: Record<RedemptionStatus, { label: string; tone: string; icon: typeof Clock }> = {
  requested: { label: "Requested", tone: "bg-warning/15 text-warning border-warning/30", icon: Clock },
  awaiting_customer: { label: "Waiting for your choice", tone: "bg-accent/15 text-accent border-accent/30", icon: MessagesSquare },
  fulfilled: { label: "Being prepared", tone: "bg-accent/15 text-accent border-accent/30", icon: PackageCheck },
  delivered: { label: "Completed", tone: "bg-success/15 text-success border-success/30", icon: Truck },
  rejected: { label: "Rejected", tone: "bg-destructive/15 text-destructive border-destructive/30", icon: XCircle },
};

const EkbShopSession = () => {
  const { user } = useAuth();
  const { tokenBalance, refresh,loading:balanceLoading,error:balanceError } = useMembership();
  const {t}=useLocale();
  const [game,setGame]=useState<RewardGame>('cs2');
  const { toast } = useToast();
  const [open, setOpen] = useState<Reward | null>(null);
  const [info, setInfo] = useState<Partial<Record<FieldKey, string>>>({});
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<Redemption[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError,setHistoryError]=useState(false);
  const historyVersion=useRef(0),historyRequest=useRef<AbortController|null>(null),submitLock=useRef(false);

  const loadHistory = useCallback(async () => {
    const version=++historyVersion.current;historyRequest.current?.abort();const controller=new AbortController();historyRequest.current=controller;
    if (!user) { setHistory([]); return; }
    setHistoryLoading(true);setHistoryError(false);
    try{
    const { data,error } = await boundedRead(signal=>supabase
      .from("token_redemptions")
      .select("id, reward_id, reward_label, tokens_spent, status, delivery_info, admin_note, created_at, updated_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }).limit(50).abortSignal(signal),controller.signal);
    if(version!==historyVersion.current)return;
    if(error)throw error;
    setHistory((data ?? []) as unknown as Redemption[]);
    }catch{if(version===historyVersion.current)setHistoryError(true);}
    finally{if(version===historyVersion.current)setHistoryLoading(false);}
  }, [user]);

  useEffect(() => { void loadHistory();return()=>{historyVersion.current++;historyRequest.current?.abort();}; }, [loadHistory]);

  const reachedMinimum = tokenBalance >= MIN_TOKENS_TO_REDEEM;

  const submit = async () => {
    if (!user || !open || submitLock.current || balanceLoading || balanceError) return;
    for (const f of open.fields) {
      if (!info[f] || info[f]!.trim().length < 3) {
        toast({ title: `Please fill in: ${FIELD_LABEL[f]}`, variant: "destructive" });
        return;
      }
    }
    if (tokenBalance < open.cost) {
      toast({ title: "Not enough ClutchVela Tokens", variant: "destructive" });
      return;
    }
    submitLock.current=true;setBusy(true);
    try{
    const { error } = await supabase.rpc("redeem_tokens", {
      _reward_id: open.id,
      _reward_label: open.label,
      _tokens: open.cost,
      _delivery_info: { ...info, game: open.game, tier: String(open.cost), kind: open.kind },
    });
    if (error) {
      toast({ title: "Redemption failed", description: error.message, variant: "destructive" });
      return;
    }
    toast({
      title: "Reward requested",
      description: open.kind === "random"
        ? "Our team will assign and deliver your reward shortly."
        : "Our team will contact you with the available options so you can choose.",
    });
    setOpen(null);
    setInfo({});
    await Promise.all([refresh(), loadHistory()]);
    }catch(error){toast({title:t('experience.loadError'),description:error instanceof Error?error.message:t('common.tryAgain'),variant:'destructive'});}
    finally{submitLock.current=false;setBusy(false);}
  };

  const RewardCard = ({ r }: { r: Reward }) => {
    const can = !balanceLoading&&!balanceError&&reachedMinimum && tokenBalance >= r.cost;
    const shortBy = Math.max(0, r.cost - tokenBalance);
    const kind = KIND_META[r.kind];
    const KindIcon = kind.icon;
    const premium = r.cost >= 750;
    const pct = Math.min(100, Math.round((tokenBalance / r.cost) * 100));
    return (
      <div
        className={`flex h-full flex-col gap-3 rounded-2xl border p-5 transition-colors ${
          premium
            ? "border-accent/50 bg-gradient-to-br from-accent/10 to-background shadow-[0_0_0_1px_hsl(var(--accent)/0.15)]"
            : "border-border bg-background/40"
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 font-bold text-foreground">
              {premium && <Crown className="h-4 w-4 text-accent" />} {r.label}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{r.description}</p>
          </div>
          <div className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-extrabold ${premium ? "bg-accent text-accent-foreground" : "bg-accent/15 text-accent"}`}>
            {r.cost.toLocaleString()} ClutchVela
          </div>
        </div>

        <span className={`inline-flex w-fit items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-bold uppercase tracking-wider ${kind.tone}`}>
          <KindIcon className="h-3 w-3" /> {kind.label}
        </span>
        <p className="text-sm leading-relaxed text-muted-foreground">{kind.hint}</p>

        <div className="mt-auto space-y-2 pt-1">
          {!can&&!balanceLoading&&!balanceError && (
            <div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${pct}%` }} />
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                {tokenBalance.toLocaleString(undefined,{maximumFractionDigits:2})} / {r.cost.toLocaleString()} ClutchVela · {shortBy.toLocaleString()} to go
              </div>
            </div>
          )}
          <Button
            className="w-full"
            variant={can ? "hero" : "outline"}
            size="sm"
            disabled={!can}
            onClick={() => { setOpen(r); setInfo({}); }}
          >
            {can ? "Get this reward" : (
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5" />
                Reach {r.cost.toLocaleString()} to unlock
              </span>
            )}
          </Button>
        </div>
      </div>
    );
  };

  const section = (title: string, game: RewardGame) => (
    <div className="mt-6">
      <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2">
        <h3 className="text-lg font-extrabold">{title}</h3>
        <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          100 → 1,000 ClutchVela
        </span>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {REWARDS.filter((r) => r.game === game).map((r) => <RewardCard key={r.id} r={r} />)}
      </div>
    </div>
  );

  return (
    <section className="mx-auto mt-12 max-w-6xl">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-accent/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-accent">
              <Gift className="h-3.5 w-3.5" /> ClutchVela Shop
            </div>
            <h2 className="mt-3 text-2xl font-extrabold">Spend your ClutchVela Tokens</h2>
            <p className="mt-1 max-w-xl text-sm text-muted-foreground">
              {t('perks.earn')}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-background/40 px-5 py-4 text-right">
            <div className="flex items-center justify-end gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              <Coins className="h-3.5 w-3.5" /> Token balance
            </div>
            <div className="mt-1 text-3xl font-extrabold text-accent">{balanceLoading||balanceError?'—':tokenBalance.toLocaleString(undefined,{maximumFractionDigits:2})}</div>
            <div className="text-xs text-muted-foreground">ClutchVela Tokens</div>
          </div>
        </div>

        {balanceLoading&&<p role="status" className="mt-5 text-sm text-muted-foreground">{t('common.loading')}</p>}
        {balanceError&&<div role="alert" className="mt-5 rounded-xl border border-border p-4"><p className="text-sm">{t('experience.loadError')}</p><Button type="button" className="mt-3" variant="outline" onClick={()=>void refresh()}>{t('common.tryAgain')}</Button></div>}
        <div className="mt-6 flex flex-wrap gap-2">
          {(['cs2','valorant'] as const).map(key=><Button key={key} type="button" className="min-h-11" disabled={busy} aria-pressed={game===key} variant={game===key?'hero':'outline'} onClick={()=>{setOpen(null);setGame(key)}}>{t('calculator.game.'+key)}</Button>)}
        </div>
        {section(t('calculator.game.'+game),game)}

        <div className="mt-8 grid gap-2 rounded-2xl border border-border bg-background/40 p-4 sm:grid-cols-2 xl:grid-cols-4">
          {(Object.keys(KIND_META) as RewardKind[]).map((k) => {
            const m = KIND_META[k];
            const I = m.icon;
            return (
              <div key={k} className="flex gap-2">
                <span className={`mt-0.5 inline-flex h-fit items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-bold uppercase tracking-wider ${m.tone}`}>
                  <I className="h-3 w-3" /> {m.label}
                </span>
                <p className="flex-1 text-sm leading-relaxed text-muted-foreground">{m.hint}</p>
              </div>
            );
          })}
        </div>

        {open && (
          <div className="mt-6 rounded-2xl border border-accent/40 bg-card/80 p-5">
            <div className="flex items-center justify-between">
              <div className="font-bold">Redeem: {open.label}</div>
              <button disabled={busy} onClick={() => setOpen(null)} className="text-sm text-muted-foreground hover:text-foreground disabled:opacity-50">{t('common.cancel')}</button>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{KIND_META[open.kind].hint}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {open.cost.toLocaleString()} ClutchVela Tokens will be deducted immediately and your request is sent to our team.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {open.fields.map((f) => (
                <div key={f}>
                  <Label htmlFor={'reward-'+open.id+'-'+f} className="text-sm">{FIELD_LABEL[f]} *</Label>
                  <Input
                    id={'reward-'+open.id+'-'+f}
                    disabled={busy}
                    value={info[f] ?? ""}
                    onChange={(e) => setInfo((prev) => ({ ...prev, [f]: e.target.value }))}
                    placeholder={FIELD_LABEL[f]}
                    maxLength={200}
                  />
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-center justify-end gap-2">
              <Button variant="hero" onClick={submit} disabled={busy||balanceLoading||balanceError}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Confirm — {open.cost.toLocaleString()} ClutchVela
              </Button>
            </div>
          </div>
        )}

        {/* Redemption history with live status */}
        <div className="mt-8 rounded-2xl border border-border bg-background/40 p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Your reward requests</div>
            {historyLoading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
          </div>
          {historyError?<div role="alert"><p className="text-sm">{t('experience.loadError')}</p><Button type="button" variant="outline" className="mt-3" onClick={()=>void loadHistory()}>{t('common.tryAgain')}</Button></div>:historyLoading?<p role="status" className="text-sm text-muted-foreground">{t('common.loading')}</p>:history.length === 0 ? (
            <p className="text-xs text-muted-foreground">No reward requests yet.</p>
          ) : (
            <ul className="space-y-3">
              {history.map((h) => {
                const meta = STATUS_META[h.status] ?? STATUS_META.requested;
                const Icon = meta.icon;
                const deliveryInfo = h.delivery_info ?? {};
                return (
                  <li key={h.id} className="rounded-xl border border-border bg-card/60 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-foreground">{h.reward_label}</div>
                        <div className="text-xs text-muted-foreground">
                          {new Date(h.created_at).toLocaleString()} · {Number(h.tokens_spent).toFixed(0)} ClutchVela spent
                          {deliveryInfo.game ? ` · ${String(deliveryInfo.game).toUpperCase()}` : ""}
                        </div>
                      </div>
                      <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold ${meta.tone}`}>
                        <Icon className="h-3 w-3" /> {meta.label}
                      </span>
                    </div>
                    {Object.keys(deliveryInfo).length > 0 && (
                      <div className="mt-3 grid gap-1 text-xs sm:grid-cols-2">
                        {Object.entries(deliveryInfo)
                          .filter(([k]) => k in FIELD_LABEL)
                          .map(([k, v]) => (
                            <div key={k} className="flex gap-1 text-muted-foreground">
                              <span className="font-semibold text-foreground/80">{FIELD_LABEL[k as FieldKey]}:</span>
                              <span className="truncate">{String(v)}</span>
                            </div>
                          ))}
                      </div>
                    )}
                    {h.admin_note && (
                      <div className="mt-2 rounded-lg bg-secondary/60 px-3 py-2 text-xs text-foreground/80">
                        <span className="font-semibold text-muted-foreground">Staff note: </span>{h.admin_note}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
};
export const EkbShop=()=>{const {user}=useAuth();return <EkbShopSession key={user?.id||'guest'}/>;};
