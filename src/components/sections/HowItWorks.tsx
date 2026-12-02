import { MousePointerClick, CreditCard, Swords, Trophy } from "lucide-react";
import { useLocale } from "@/i18n/LocaleContext";

const steps = [
  { icon: MousePointerClick, titleKey: "how.step1Title", descKey: "how.step1Desc" },
  { icon: CreditCard,        titleKey: "how.step2Title", descKey: "how.step2Desc" },
  { icon: Swords,            titleKey: "how.step3Title", descKey: "how.step3Desc" },
  { icon: Trophy,            titleKey: "how.step4Title", descKey: "how.step4Desc" },
];

export const HowItWorks = () => {
  const { t } = useLocale();
  return (
  <section id="how" className="container py-20">
    <div className="mb-12 text-center">
      <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{t("how.heading")}</h2>
      <p className="mt-3 text-muted-foreground">{t("how.subtitle")}</p>
    </div>
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
      {steps.map((s, i) => {
        const Icon = s.icon;
        return (
          <div key={s.titleKey} className="relative rounded-2xl border border-border bg-card p-6 transition-all hover:-translate-y-1 hover:border-accent/40">
            <div className="absolute -top-3 right-4 rounded-full bg-gradient-to-br from-primary to-primary-glow px-3 py-1 text-xs font-bold text-primary-foreground">
              0{i + 1}
            </div>
            <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-accent/10 text-accent">
              <Icon className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold">{t(s.titleKey)}</h3>
            <p className="mt-2 text-sm text-muted-foreground">{t(s.descKey)}</p>
          </div>
        );
      })}
    </div>
  </section>
  );
};
