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
    body: "We take every reasonable measure to keep your account safe: region-matched VPN routing, no bots, fully manual play, verified boosters only, appear-offline mode, and discreet handling of credentials. We maintain a 99% success rate, but no third-party service can guarantee 100% safety.",
  },
  {
    title: "4. No guarantee of game outcomes",
    body: "Skill, MMR systems, queue behavior, and game balance changes can affect long-term results. ClutchVela guarantees the delivery of the rank or wins you ordered; we do not guarantee future performance, MMR retention beyond the order, or specific in-game placements.",
  },
];

const Disclaimer = () => (
  <PageShell
    eyebrow="Disclaimer"
    title="Independent service · clear responsibility"
    subtitle="Plain-language statement of what ClutchVela is, what we promise, and what remains the customer's responsibility."
  >
    <div className="mx-auto max-w-3xl space-y-5">
      {sections.map((s) => (
        <div key={s.title} className="rounded-2xl border border-border bg-card/60 p-6">
          <h2 className="text-lg font-bold">{s.title}</h2>
          <p className="mt-2 text-sm text-muted-foreground sm:text-base">{s.body}</p>
        </div>
      ))}
    </div>
  </PageShell>
);

export default Disclaimer;