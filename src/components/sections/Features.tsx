import { ShieldCheck, Zap, Eye, Headphones, Lock, RefreshCw } from "lucide-react";
import { useLocale } from "@/i18n/LocaleContext";

const features = [
  { icon: ShieldCheck, titleKey: "features.f1Title", descKey: "features.f1Desc" },
  { icon: Zap,         titleKey: "features.f2Title", descKey: "features.f2Desc" },
  { icon: Eye,         titleKey: "features.f3Title", descKey: "features.f3Desc" },
  { icon: Headphones,  titleKey: "features.f4Title", descKey: "features.f4Desc" },
  { icon: Lock,        titleKey: "features.f5Title", descKey: "features.f5Desc" },
  { icon: RefreshCw,   titleKey: "features.f6Title", descKey: "features.f6Desc" },
];

export const Features = () => {
  const { t } = useLocale();
  return (
  <section className="border-y border-border/50 bg-card/30">
    <div className="container py-20">
      <div className="mb-12 text-center">
        <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
          {t("features.heading")} <span className="text-accent">{t("features.headingAccent")}</span>?
        </h2>
        <p className="mt-3 text-muted-foreground">{t("features.subtitle")}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {features.map((f) => {
          const Icon = f.icon;
          return (
            <div key={f.titleKey} className="flex items-start gap-4 rounded-2xl border border-border bg-card p-5 transition-all hover:border-accent/40">
              <div className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-accent/10 text-accent">
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-bold">{t(f.titleKey)}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{t(f.descKey)}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  </section>
  );
};
