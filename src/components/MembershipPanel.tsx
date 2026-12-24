import { Link } from "react-router-dom";
import { Crown, Coins, Zap, Gift, Copy, Check, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMembership } from "@/hooks/useMembership";
import { formatEUR } from "@/data/pricing";
import { MEMBERSHIP_TIERS, getTier } from "@/lib/membership";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";
import { useLocale } from "@/i18n/LocaleContext";

export const MembershipPanel = () => {
  const { isMember, membershipTier, creditBalance, priorityRemaining, codes, ledger, renewsAt, loading,error,refresh } = useMembership();
  const { toast } = useToast();
  const { t } = useLocale();
  const [copied, setCopied] = useState<string | null>(null);

  if (loading) return null;
  if(error)return <div role="alert" className="rounded-2xl border border-border bg-card/60 p-5"><p className="text-sm">{t('checkoutContinuity.benefitsUnavailable')}</p><Button type="button" variant="outline" className="mt-3" onClick={()=>void refresh()}>{t('common.tryAgain')}</Button></div>;

  if (!isMember) {
    return (
      <Link
        to="/membership"
        className="group flex items-center justify-between gap-4 rounded-2xl border border-accent/40 bg-gradient-to-r from-accent/10 via-card to-card p-5 transition-all hover:border-accent hover:shadow-[var(--glow-accent)]"
      >
        <div className="flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-xl bg-accent/20 text-accent">
            <Crown className="h-6 w-6" />
          </div>
          <div>
            <div className="font-extrabold text-foreground">{t("membershipPanel.unlockTitle")}</div>
            <div className="text-xs text-muted-foreground">{t("membershipPanel.unlockSubtitle")}</div>
          </div>
        </div>
        <div className="hidden text-sm font-bold text-accent group-hover:underline sm:block">
          {t("membershipPanel.fromPrice").replace("{value}", formatEUR(MEMBERSHIP_TIERS[0].monthlyPrice))}
        </div>
      </Link>
    );
  }

  const copy = async (code: string) => {
    try {await navigator.clipboard.writeText(code);}
    catch {toast({title:t("orderGuide.manual"),description:t("common.tryAgain")});return;}
    setCopied(code);
    toast({ title: t("membershipPanel.toastCodeCopiedTitle"), description: code });
    setTimeout(() => setCopied(null), 1800);
  };

  const activeCodes = codes.filter((c) => !c.redeemed_at);
  const usedCodes = codes.filter((c) => c.redeemed_at);
  const tierCfg = getTier(membershipTier) ?? MEMBERSHIP_TIERS[1];

  return (
    <div className="rounded-2xl border border-accent/30 bg-gradient-to-br from-card to-background p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-accent">
          <Crown className="h-4 w-4" /> {tierCfg.name} · Tier {tierCfg.tier}
        </div>
        {renewsAt && <div className="text-xs text-muted-foreground">{t("membershipPanel.renews").replace("{value}", new Date(renewsAt).toLocaleDateString())}</div>}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Stat icon={Coins} label={t("membershipPanel.creditBalance")} value={formatEUR(creditBalance)} accent="text-success" />
        <Stat icon={Zap} label={t("membershipPanel.priorityLeft")} value={`${priorityRemaining} / ${tierCfg.priorityPerMonth}`} accent="text-primary-glow" />
        <Stat icon={Sparkles} label={t("membershipPanel.memberDiscount")} value={t("membershipPanel.offSuffix").replace("{value}", String(tierCfg.discountPercent))} accent="text-accent" />
      </div>

      <div className="mt-5">
        <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          <Gift className="h-3.5 w-3.5" /> {t("membershipPanel.friendCodes")}
        </div>
        {activeCodes.length === 0 ? (
          <p className="text-xs text-muted-foreground">{t("membershipPanel.allCodesUsed")}</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-3">
            {activeCodes.map((c) => (
              <button
                key={c.id}
                onClick={() => copy(c.code)}
                className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background/40 p-3 text-left transition-colors hover:border-accent/50"
              >
                <div>
                  <div className="select-all font-mono text-sm font-bold text-foreground">{c.code}</div>
                  <div className="text-[10px] uppercase text-muted-foreground">{t("membershipPanel.offSuffix").replace("{value}", String(c.discount_percent))} · {t("membershipPanel.singleUse")}</div>
                </div>
                {copied === c.code ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4 text-muted-foreground" />}
              </button>
            ))}
          </div>
        )}
        {usedCodes.length > 0 && (
          <div className="mt-2 text-[11px] text-muted-foreground">
            {t("membershipPanel.codesRedeemed").replace("{value}", String(usedCodes.length))}
          </div>
        )}
      </div>

      {ledger.length > 0 && (
        <div className="mt-5">
          <div className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">{t("membershipPanel.recentCreditActivity")}</div>
          <ul className="space-y-1 text-xs">
            {ledger.slice(0, 5).map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">{labelFor(e.reason, t)} · {new Date(e.created_at).toLocaleDateString()}</span>
                <span className={`font-mono font-bold ${e.delta >= 0 ? "text-success" : "text-foreground"}`}>
                  {e.delta >= 0 ? "+" : ""}{formatEUR(e.delta)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-5 flex justify-end">
        <Button asChild variant="outline" size="sm" className="gap-2">
          <Link to="/membership"><Crown className="h-4 w-4" /> {t("membershipPanel.manageMembership")}</Link>
        </Button>
      </div>
    </div>
  );
};

const Stat = ({ icon: Icon, label, value, accent }: { icon: typeof Coins; label: string; value: string; accent: string }) => (
  <div className="rounded-xl border border-border bg-background/40 p-3">
    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
      <Icon className="h-3 w-3" /> {label}
    </div>
    <div className={`mt-1 text-xl font-extrabold ${accent}`}>{value}</div>
  </div>
);

const labelFor = (reason: string, t: (path: string) => string) =>
  reason === "cashback_earned" ? t("membershipPanel.cashbackEarned") :
  reason === "credits_spent"   ? t("membershipPanel.creditsSpent") :
  reason;
