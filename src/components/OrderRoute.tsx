import { ArrowRight } from "lucide-react";
import { getRanks } from "@/data/pricing";
import { useLocale } from "@/i18n/LocaleContext";
import type { OrderRow } from "@/lib/orderHelpers";

type Route = Pick<OrderRow, "game" | "region" | "mode" | "from_rank" | "to_rank" | "checkout_selection">;

/** Display the recorded order. Older orders may have no selection metadata. */
export function OrderRoute({ order, prominent = false }: { order: Route; prominent?: boolean }) {
  const { t, language } = useLocale();
  const params = new URLSearchParams(order.checkout_selection ?? "");
  const service = params.get("service");
  const services: Record<string, string> = {
    rank: order.game === "cs2" ? "calculator.service.premierBoost" : "calculator.service.rankBoost",
    map: "calculator.service.mapRank",
    wingman: "calculator.service.wingman",
    placement: order.game === "cs2" ? "calculator.service.premierPlacements" : "calculator.service.placementGames",
    wins: "calculator.service.winBoost",
    coaching: "coachingPage.nav",
    faceit: "productFlow.faceit",
    leveling: "productFlow.leveling",
  };
  const method = service === "coaching" || service === "faceit" ? t("coachingPage.oneOnOne")
    : service === "leveling" && order.mode === "duo" ? t("leveling.self")
    : order.mode && t("calculator." + order.mode);
  const title = [
    order.game && t("calculator.game." + order.game),
    service && Object.prototype.hasOwnProperty.call(services, service) && t(services[service]),
    params.has("bundle") ? t("journey.fixed") : [order.region, method].filter(Boolean).join(" · "),
  ].filter(Boolean).join(" · ");
  const ranks = [order.from_rank, order.to_rank].map(value =>
    value?.replace(/^Premier (\d+)$/, (_, rating: string) => "Premier " + Number(rating).toLocaleString(language))
  ).filter(Boolean);
  if (prominent) {
    const badges = getRanks(order.game, service === "map" || service === "wingman" ? service : "rank");
    return <div className="min-w-0 [overflow-wrap:anywhere]">
      <p className="mb-1 text-sm font-medium leading-relaxed text-muted-foreground">{title}</p>
      <h1 className="cv-room-route">
        {ranks.map((rank, index) => {
          const image = badges.find(b => [b.name, b.tier].filter(Boolean).join(" ") === rank)?.image;
          return <span key={index} className="flex min-w-0 items-center gap-2">
            {index > 0 && <ArrowRight aria-label="→" className="shrink-0 text-muted-foreground"/>}
            {image && <img alt="" width={40} height={40} className="size-8 shrink-0 object-contain sm:size-10" src={image}/>}
            <span>{rank}</span>
          </span>;
        })}
        {!ranks.length && title}
      </h1>
    </div>;
  }
  const route = ranks.join(" → ");
  return <span className="block min-w-0 [overflow-wrap:anywhere]">
    <span className="block text-sm font-medium leading-relaxed text-muted-foreground">{title}</span>
    <strong className="block tabular-nums text-foreground">{route}</strong>
  </span>;
}
