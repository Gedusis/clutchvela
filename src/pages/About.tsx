import { PageShell } from "@/components/sections/PageShell";
import { Link } from "react-router-dom";
import { useLocale } from "@/i18n/LocaleContext";

export default function About() {
  const {t}=useLocale();
  return <PageShell reading eyebrow="About ClutchVela" title="Three Immortal friends and a Discord queue"
    subtitle="Teammates kept asking us for help climbing the ranks. Our Discord chat turned into a waiting list, so we built a place to match players with boosters.">
    <article>
      <h2 className="text-xl font-bold">Who plays your matches?</h2>
      <p>We started in Valorant. Today we also work with Counter-Strike 2 players in Europe and North America. Browse the roster for games, peak ranks and languages, then read what customers said after completed orders.</p>
      <div className="mt-4 flex flex-wrap gap-x-6"><Link className="py-3" to="/team">Meet the team</Link><Link className="py-3" to="/results">Verified order reviews</Link></div>
      <h2 className="text-xl font-bold">Planning a session</h2>
      <p>Compare the cost of playing alongside a booster with having one play on your account. {t("journey.timing")}</p>
      <div className="mt-4 flex flex-wrap gap-x-6"><Link className="py-3" to="/configure">Compare prices</Link><Link className="py-3" to="/contact">Ask about availability</Link></div>
    </article>
  </PageShell>;
}
