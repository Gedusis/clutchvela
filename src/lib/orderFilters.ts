import type { OrderRow } from "./orderHelpers";

export const orderStatuses = ["pending", "paid", "in_progress", "completed", "cancelled", "refunded"] as const;
export function readOrderFilters(params: URLSearchParams) {
  return {
    query: (params.get("q") || "").slice(0, 100),
    game: ["cs2", "valorant"].includes(params.get("game") || "") ? params.get("game")! : "all",
    status: orderStatuses.some(value => value === params.get("status")) ? params.get("status")! : "all",
  };
}
export function filterOrders(orders: OrderRow[], filters: ReturnType<typeof readOrderFilters>) {
  const words = filters.query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return orders.filter(order => {
    const text = [order.order_number, order.game, order.from_rank, order.to_rank].join(" ").toLocaleLowerCase();
    return (filters.game === "all" || order.game === filters.game) && (filters.status === "all" || order.status === filters.status) && words.every(word => text.includes(word));
  });
}
export function dashboardReturnPath(search: unknown) {
  const filters = readOrderFilters(new URLSearchParams(typeof search === "string" && search.length < 1000 ? search : ""));
  const clean = new URLSearchParams();
  if (filters.query) clean.set("q", filters.query);
  if (filters.game !== "all") clean.set("game", filters.game);
  if (filters.status !== "all") clean.set("status", filters.status);
  return "/dashboard" + (clean.size ? "?" + clean : "");
}
