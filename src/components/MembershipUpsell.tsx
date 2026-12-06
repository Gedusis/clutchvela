import { Link } from "react-router-dom";
import { Crown, Sparkles, Coins, Zap } from "lucide-react";
import { MEMBERSHIP_TIERS,applyMembershipDiscounts } from "@/lib/membership";
import { formatEUR,MIN_BOOST_PRICE } from "@/data/pricing";
import { useLocale } from "@/i18n/LocaleContext";

/**
 * Compact upsell card shown on checkout when the user is NOT a member.
 * Visible but not intrusive — sits above the order summary.
 */
export const MembershipUpsell = ({ subtotal,flatFee=0 }: { subtotal: number;flatFee?:number }) => {
  const { t } = useLocale();
  const featured = MEMBERSHIP_TIERS[0]; // Match the advertised entry price and its actual benefits.
  const estimate=applyMembershipDiscounts({subtotal,flatFee,isMember:true,membershipTier:featured.tier});
  const wouldSave = estimate.total>=MIN_BOOST_PRICE?estimate.memberDiscount:0;
  return (
    <Link
      to="/membership"
      className="group block rounded-2xl border border-accent/40 bg-gradient-to-r from-accent/10 via-card to-card p-4 transition-all hover:border-accent hover:shadow-[var(--glow-accent)]"
    >
      <div className="flex items-start gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent/20 text-accent">
          <Crown className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-extrabold text-foreground">
            {t("membershipUpsell.title")} {formatEUR(MEMBERSHIP_TIERS[0].monthlyPrice)}{t("membershipUpsell.perMonth")}
          </div>
          {wouldSave > 0 && (
            <div className="mt-0.5 text-xs text-muted-foreground">
              {t("membershipUpsell.saveLead")} <span className="font-bold text-success">{formatEUR(wouldSave)}</span> {t("membershipUpsell.saveTrail")}
            </div>
          )}
          <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
            <Highlight icon={Sparkles} label={t("membershipUpsell.h1",{percent:featured.discountPercent})} />
            <Highlight icon={Coins} label={t("membershipUpsell.h2")} />
            <Highlight icon={Zap} label={t("membershipUpsell.h3")} />
          </div>
        </div>
        <div className="hidden text-xs font-bold text-accent group-hover:underline sm:block">
          {t("membershipUpsell.fromCta")} {formatEUR(MEMBERSHIP_TIERS[0].monthlyPrice)}{t("membershipUpsell.perMonthCta")}
        </div>
      </div>
    </Link>
  );
};

const Highlight = ({ icon: Icon, label }: { icon: typeof Sparkles; label: string }) => (
  <div className="flex items-center gap-1.5 rounded-lg bg-background/40 px-2 py-1.5 text-muted-foreground">
    <Icon aria-hidden className="h-3 w-3 shrink-0 text-accent" />
    <span>{label}</span>
  </div>
);
