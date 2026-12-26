import { useLocale } from "@/i18n/LocaleContext";
import type { OrderRow } from "@/lib/orderHelpers";

type Route = Pick<OrderRow, "game" | "region" | "mode" | "from_rank" | "to_rank" | "checkout_selection">;

/** Display the recorded order. Older orders may have no selection metadata. */
export function OrderRoute({ order }: { order: Route }) {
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
  const route = [order.from_rank, order.to_rank].map(value =>
    value?.replace(/^Premier (\d+)$/, (_, rating: string) => "Premier " + Number(rating).toLocaleString(language))
  ).filter(Boolean).join(" → ");
  return <span className="block min-w-0 [overflow-wrap:anywhere]">
    <span className="block text-sm font-medium leading-relaxed text-muted-foreground">{title}</span>
    <strong className="block tabular-nums text-foreground">{route}</strong>
  </span>;
}
