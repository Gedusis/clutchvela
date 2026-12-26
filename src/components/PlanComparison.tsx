import { ChevronRight } from "lucide-react";
import { useBilling } from "@/hooks/useBilling";
import { useLocale } from "@/i18n/LocaleContext";
import { applyMembershipDiscounts, MEMBERSHIP_TIERS } from "@/lib/membership";
import { MIN_BOOST_PRICE } from "@/data/pricing";

type Props = { subtotal: number; flatFee?: number; friendCodeDiscountPct?: number; promoCodeDiscountPct?: number };

/** A membership and an order are separate charges. Round each before adding them. */
export function PlanComparison({subtotal, flatFee=0, friendCodeDiscountPct=0, promoCodeDiscountPct=0}: Props) {
  const {t} = useLocale();
  const billing = useBilling();
  const rows = [null, ...MEMBERSHIP_TIERS].map(tier => {
    const {total,memberDiscount,promoDiscount} = applyMembershipDiscounts({
      subtotal, flatFee, friendCodeDiscountPct, promoCodeDiscountPct, isMember:!!tier, membershipTier:tier?.tier,
    });
    const fee = billing.quote(tier?.monthlyPrice ?? 0).cents;
    const paid = billing.quote(total).cents;
    return {
      name:tier?.name ?? t("perks.base"), fee, paid, first:fee+paid,
      discount:billing.quote(subtotal).cents - billing.quote(subtotal-memberDiscount-promoDiscount).cents,
      later:billing.quote(total*(tier?.cashbackPercent ?? 0)/100).cents,
      available:total >= MIN_BOOST_PRICE,
    };
  });
  const lowest = Math.min(...rows.filter(row=>row.available).map(row=>row.first));
  return <div className="space-y-3">
    <p className="text-sm leading-relaxed text-muted-foreground text-pretty">{t("perks.math")}</p>
    <div className="divide-y divide-border border-y border-border tabular-nums">
      {rows.map(row=><details key={row.name} className="group">
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-x-3 gap-y-1 py-3 hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden">
          <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 font-semibold">
            <ChevronRight size={16} aria-hidden="true" className="text-accent group-open:rotate-90"/>{row.name}
            {row.first===lowest&&row.available&&<span className="text-xs font-medium text-success">{t("purchase.lowest")}</span>}
          </span>
          <strong className="max-w-[55%] shrink-0 text-right">{row.available?billing.formatCents(row.first):t("purchase.belowMinimum")}</strong>
        </summary>
        <dl className="space-y-2 pb-4 text-sm">
          {([["perks.fee",row.fee],["perks.discount",row.discount],["perks.paid",row.paid],["perks.later",row.later]] as const).map(([key,cents])=>
            <div key={key} className="flex justify-between gap-3"><dt className="text-muted-foreground">{t(key)}</dt><dd>{billing.formatCents(cents)}</dd></div>)}
        </dl>
      </details>)}
    </div>
  </div>;
}
