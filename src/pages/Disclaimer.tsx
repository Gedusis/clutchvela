import { Link } from "react-router-dom";
import { useLocale } from "@/i18n/LocaleContext";
import { PageShell } from "@/components/sections/PageShell";

const sections = [
  {
    title: "1. General disclaimer",
    body: "ClutchVela (\"ClutchVela\") is an independent service. We are not affiliated with, endorsed by, sponsored by, or in any way officially connected to Riot Games, Valve, or any other game developer or publisher. All game names, trademarks, ranks, agent names, and visual assets are property of their respective owners and used here for descriptive purposes only.",
  },
  {
    title: "2. Service responsibility",
    body: "Customers are responsible for their own game accounts. By purchasing a boosting service you acknowledge that you understand the potential risks — including the possibility of warnings, restrictions or bans from the game publisher — and that ClutchVela cannot be held liable for actions taken by game publishers against your account.",
  },
  {
    title: "3. Risk minimization",
    body: "Boosters play manually. Selecting Appear Offline changes your visibility to friends. It cannot prevent publisher action.",
  },
  {
    title: "4. No guarantee of game outcomes",
    body: "Skill, MMR systems, queue behavior, and game balance changes can affect long-term results. ClutchVela guarantees the delivery of the rank or wins you ordered; we do not guarantee future performance, MMR retention beyond the order, or specific in-game placements.",
  },
];

const Disclaimer = () => {
  const {t}=useLocale();
  return (
  <PageShell reading
    eyebrow="Disclaimer"
    title="Account risks and responsibilities"
    subtitle={t("journey.risk")}
  >
    <div className="divide-y divide-border">
      {sections.map((s,i) => (
        <section key={s.title}  className="scroll-mt-24 pb-7">
          <h2 className="text-lg font-bold">{s.title}</h2>
          <p className="mt-2 text-muted-foreground">{s.body}</p>
          {i===2 && <Link className="mt-2 inline-block py-2" to="/protection">Review TradeShield coverage</Link>}
        </section>
      ))}
    </div>
  </PageShell>
  );
};

export default Disclaimer;