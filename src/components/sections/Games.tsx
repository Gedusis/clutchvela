import {Crosshair} from '@/components/icons/ClutchIcon';
import { ArrowRight, Gamepad2} from "lucide-react";
import { Link } from "react-router-dom";
import { useLocale } from "@/i18n/LocaleContext";

const gamesData = [
  {
    id: "valorant",
    title: "Valorant",
    subKey: "games.valorantSub",
    icon: Crosshair,
    accent: "hsl(355 78% 70%)",
    to: "/?game=valorant&service=rank#calculator",
  },
  {
    id: "cs2",
    title: "CS2",
    subKey: "games.cs2Sub",
    icon: Gamepad2,
    accent: "hsl(35 90% 60%)",
    to: "/?game=cs2&service=rank#calculator",
  },
];

export const Games = () => {
  const { t } = useLocale();
  return (
  <section className="container py-20" id="games">
    <div className="mb-10 text-center">
      <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
        {t("games.heading")} <span className="text-accent">{t("games.headingAccent")}</span>
      </h2>
      <p className="mt-3 text-muted-foreground">{t("games.subtitle")}</p>
    </div>
    <div className="grid gap-6 md:grid-cols-2">
      {gamesData.map((g) => {
        const Icon = g.icon;
        return (
          <Link
            key={g.id}
            to={g.to}
            className="group relative overflow-hidden rounded-2xl border border-border bg-card p-8 transition-all duration-300 hover:-translate-y-1 hover:border-accent/50 hover:shadow-[var(--glow-accent)]"
          >
            <div
              className="absolute -right-16 -top-16 h-48 w-48 rounded-full opacity-20 blur-3xl transition-opacity group-hover:opacity-40"
              style={{ background: g.accent }}
              aria-hidden
            />
            <div className="relative flex items-start justify-between gap-4">
              <div>
                <div className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-xl bg-secondary" style={{ color: g.accent }}>
                  <Icon className="h-7 w-7" strokeWidth={2.2} />
                </div>
                <h3 className="text-2xl font-bold">{g.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{t(g.subKey)}</p>
              </div>
              <ArrowRight className="h-5 w-5 text-muted-foreground transition-all group-hover:translate-x-1 group-hover:text-accent" />
            </div>
          </Link>
        );
      })}
    </div>
  </section>
  );
};