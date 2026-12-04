import type { CSSProperties } from "react";
import { BUNDLES, VALORANT_RANKS, formatEUR } from "@/data/pricing";
import { Sparkles, ArrowRight, Check } from "lucide-react";
import { Link } from "react-router-dom";
import { useLocale } from "@/i18n/LocaleContext";
import "./bundles.css";

export const Bundles = () => {
  const { t } = useLocale();
  return (
    <section id="bundles" className="container py-20">
      <div className="mb-10 text-center">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-coral/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-coral">
          <Sparkles className="h-3.5 w-3.5" /> {t("bundles.badge")}
        </div>
        <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
          {t("bundles.heading")} <span className="text-coral">{t("bundles.headingAccent")}</span>
        </h2>
        <p className="mt-3 text-muted-foreground">{t("bundles.subtitle")}</p>
      </div>

      <div className="grid gap-5 md:grid-cols-3">
        {BUNDLES.map((bundle) => {
          const from = VALORANT_RANKS.find(rank => rank.id === bundle.fromRankId);
          const to = VALORANT_RANKS.find(rank => rank.id === bundle.toRankId);
          const savings = bundle.originalPrice - bundle.bundlePrice;
          const percentage = Math.round(savings / bundle.originalPrice * 100);
          const style = { "--rank-color": to?.color || "#939aa8" } as CSSProperties;
          return (
            <Link key={bundle.id} to={`/bundles/${bundle.id}`} className="bundle-card group" style={style}>
              <div className="bundle-art" aria-hidden="true">
                <div className="bundle-art-grid" />
                <div className="bundle-card-meta">
                  <span>{t("bundles.gameLabel")}</span>
                  {bundle.badge && <span className="bundle-badge">{bundle.badge}</span>}
                </div>
                <div className="bundle-rank-journey">
                  <div className="bundle-from">
                    {from?.image && <img src={from.image} alt="" width={72} height={72} loading="lazy" />}
                    <span>{from?.name} {from?.tier}</span>
                  </div>
                  <span className="bundle-path"><i /><ArrowRight size={19} /><i /></span>
                  <div className="bundle-target">
                    {to?.image && <img src={to.image} alt="" width={104} height={104} loading="lazy" />}
                    <span>{to?.name} {to?.tier}</span>
                  </div>
                </div>
              </div>

              <div className="bundle-content">
                <h3>{bundle.title}</h3>
                <div className="bundle-price-row">
                  <div className="bundle-prices">
                    <strong>{formatEUR(bundle.bundlePrice)}</strong>
                    <del>{formatEUR(bundle.originalPrice)}</del>
                  </div>
                  <span className="bundle-saving">{t("bundles.save")} {percentage}%</span>
                </div>
                <ul>
                  {[t("bundles.feature1"), t("bundles.feature2"), t("bundles.feature3")].map(feature => (
                    <li key={feature}><Check size={15} aria-hidden="true" /><span>{feature}</span></li>
                  ))}
                </ul>
                <span className="bundle-cta">{t("bundles.cta")}<ArrowRight size={17} aria-hidden="true" /></span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
};
