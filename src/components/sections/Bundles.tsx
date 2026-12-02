import { BUNDLES, formatEUR } from "@/data/pricing";
import { Button } from "@/components/ui/button";
import { Sparkles, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { useLocale } from "@/i18n/LocaleContext";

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

    <div className="grid gap-6 md:grid-cols-3">
      {BUNDLES.map((b) => {
        const savings = b.originalPrice - b.bundlePrice;
        const pct = Math.round((savings / b.originalPrice) * 100);
        return (
          <Link
            key={b.id}
            to={`/bundles/${b.id}`}
            className="group relative block overflow-hidden rounded-2xl border border-border bg-card p-6 transition-all hover:-translate-y-1 hover:border-coral/50 hover:shadow-[var(--glow-coral)]"
          >
            {b.badge && (
              <div className="absolute right-4 top-4 rounded-full bg-coral/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-coral">
                {b.badge}
              </div>
            )}
            <div className="text-xs font-semibold uppercase tracking-wider text-accent">{t("bundles.gameLabel")}</div>
            <h3 className="mt-1 text-2xl font-bold">{b.title}</h3>

            <div className="my-6 flex items-end gap-3">
              <div className="text-4xl font-extrabold text-success">{formatEUR(b.bundlePrice)}</div>
              <div className="pb-1 text-base text-muted-foreground line-through">{formatEUR(b.originalPrice)}</div>
            </div>
            <div className="mb-6 inline-block rounded-md bg-success/15 px-2 py-1 text-xs font-bold text-success">
              {t("bundles.save")} {pct}%
            </div>

            <ul className="mb-6 space-y-2 text-sm text-muted-foreground">
              <li>✓ {t("bundles.feature1")}</li>
              <li>✓ {t("bundles.feature2")}</li>
              <li>✓ {t("bundles.feature3")}</li>
            </ul>

            <Button variant="hero" className="w-full gap-2 pointer-events-none">
              {t("bundles.cta")} <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        );
      })}
    </div>
  </section>
  );
};
