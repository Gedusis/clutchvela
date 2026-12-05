import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, expect, it } from "vitest";
import type { OrderRow } from "@/lib/orderHelpers";
import { filterOrders, readOrderFilters, dashboardReturnPath } from "@/lib/orderFilters";
import { CustomerOrderList } from "@/components/CustomerOrderList";
import { LocaleProvider } from "@/i18n/LocaleContext";
const orders = [
 { id: "a", order_number: "CV-100", game: "cs2", status: "paid", from_rank: "Mirage · Silver I", to_rank: "Gold Nova I", region: "EU", mode: "solo", total_price: 10 },
 { id: "b", order_number: "CV-101", game: "valorant", status: "completed", from_rank: "Gold I", to_rank: "Diamond I", region: "EU", mode: "solo", total_price: 20 },
 { id: "c", order_number: "CV-102", game: "cs2", status: "completed", from_rank: "Premier 5000", to_rank: "Premier 8000", region: "EU", mode: "duo", total_price: 30 },
] as OrderRow[];
afterEach(cleanup);
function Location() { const where = useLocation(); return <span data-testid="location">{where.search}</span>; }
function mount(search = "") { return render(<LocaleProvider><MemoryRouter initialEntries={["/dashboard" + search]}><CustomerOrderList orders={orders} /><Location /></MemoryRouter></LocaleProvider>); }
it("combines the game, status and case-insensitive multiword search", () => {
 expect(filterOrders(orders, readOrderFilters(new URLSearchParams("game=cs2&status=paid&q=MIRAGE+silver")))).toEqual([orders[0]]);
 expect(filterOrders(orders, readOrderFilters(new URLSearchParams("q=cv-101")))).toEqual([orders[1]]);
 expect(filterOrders(orders, readOrderFilters(new URLSearchParams("game=cs2&status=completed&q=mirage")))).toEqual([]);
});
it("ignores unsupported filters and bounds return-navigation parameters", () => {
 expect(readOrderFilters(new URLSearchParams("game=bad&status=admin"))).toEqual({ query: "", game: "all", status: "all" });
 expect(dashboardReturnPath("game=cs2&status=paid&q=CV-100&redirect=https://example.com")).toBe("/dashboard?q=CV-100&game=cs2&status=paid");
 expect(dashboardReturnPath({to:"https://example.com"})).toBe("/dashboard");
});
it("restores URL filters, distinguishes no matches, and clears only filter parameters", () => {
 mount("?game=cs2&status=paid&q=missing&tab=orders"); expect(screen.getByRole("heading", {name:"No matching orders"})).toBeInTheDocument();
 expect(screen.getByRole("status")).toHaveTextContent("Showing 0 of 3 orders");
 fireEvent.click(screen.getByRole("button", {name:"Clear filters"})); expect(screen.getByTestId("location")).toHaveTextContent("?tab=orders"); expect(screen.getAllByRole("link")).toHaveLength(3);
});
it("updates the URL and count as filters change, including the literal search all", () => {
 mount(); fireEvent.change(screen.getByLabelText("Game", {exact:true}), {target:{value:"cs2"}}); expect(screen.getByRole("status")).toHaveTextContent("Showing 2 of 3 orders");
 fireEvent.change(screen.getByLabelText("Order status"), {target:{value:"paid"}}); expect(screen.getAllByRole("link")).toHaveLength(1);
 fireEvent.change(screen.getByLabelText("Search orders"), {target:{value:"all"}}); expect(screen.getByLabelText("Search orders")).toHaveValue("all"); expect(screen.getByTestId("location")).toHaveTextContent("q=all");
});
