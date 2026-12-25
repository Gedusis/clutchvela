import { ShieldCheck, Clock, Headphones, Users } from "lucide-react";
import { useBoostersOnline } from "@/components/BoostersOnline";
import { useLocale } from "@/i18n/LocaleContext";

export const TopBar = () => {
  const online = useBoostersOnline();
  const { t } = useLocale();
  const staticItems = [
    { icon: ShieldCheck, label: t("journey.privacy") },
    { icon: Clock,       label: t("journey.assignment") },
    { icon: Headphones,  label: t("journey.orderHelp") },
  ];
  return (
    <div className="hidden border-b border-border/50 bg-card/40 backdrop-blur-sm md:block">
      <div className="container grid grid-cols-2 gap-2 py-3 text-sm text-muted-foreground lg:grid-cols-4">
        {staticItems.map(({ icon: Icon, label }) => (
          <div key={label} className="flex items-center justify-center gap-2">
            <Icon className="h-4 w-4 text-accent" strokeWidth={2.2} />
            <span><strong className="text-foreground font-semibold">{label.split(" ")[0]}</strong> {label.split(" ").slice(1).join(" ")}</span>
          </div>
        ))}
        <div className="flex items-center justify-center gap-2">
          {online!==null&&online>0?<><Users className="h-4 w-4 text-success" strokeWidth={2.2} />
          <span>
            <strong className="text-success font-bold">{online ?? "—"}</strong>
            <span className="ml-1">{t("topbar.boostersOnlineSuffix")}</span>
          </span></>:<span className="booster-idle"><span aria-hidden="true"/>{t(import.meta.env.MODE === 'public-preview' ? 'experience.closed' : 'boostersOnline.ordersOpen')}</span>}
        </div>
      </div>
    </div>
  );
};
