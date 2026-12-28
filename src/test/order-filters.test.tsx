import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { OrderRow } from "@/lib/orderHelpers";
import { filterOrders, readOrderFilters, dashboardReturnPath, saveOrderFilters, savedOrderFilters } from "@/lib/orderFilters";
import { CustomerOrderList } from "@/components/CustomerOrderList";
import { LocaleProvider } from "@/i18n/LocaleContext";
import {RouteBoundary} from '@/components/RouteBoundary';
import Dashboard from "@/pages/Dashboard";

vi.mock("@/hooks/useAuth",()=>({useAuth:()=>({user:{id:"alice"}})}));
vi.mock("@/hooks/useCustomerOrders",()=>({useCustomerOrders:()=>({orders:orders.slice(1)})}));
vi.mock("@/components/sections/Header",()=>({Header:()=>null}));
vi.mock("@/components/OrderTracker",()=>({OrderTracker:()=>null}));
vi.mock("@/components/NotificationInbox",()=>({NotificationInbox:()=>null}));
vi.mock("@/components/SavedQuotes",()=>({SavedQuotes:()=><div id="saved-quotes"/>}));
vi.mock("@/components/SupportTickets",()=>({SupportTickets:()=>null}));
vi.mock("@/components/MembershipPanel",()=>({MembershipPanel:()=>null}));
vi.mock("@/components/ReferralPanel",()=>({ReferralPanel:()=>null}));
vi.mock("@/components/AdminCodeRedeem",()=>({AdminCodeRedeem:()=>null}));

it("keeps a single history and a single copy of each order across repeated dashboard resets",()=>{
  render(<LocaleProvider><MemoryRouter initialEntries={["/dashboard"]}><Dashboard/></MemoryRouter></LocaleProvider>);
  for(const game of ["valorant","cs2","valorant"]) {
    fireEvent.change(screen.getByLabelText("Game"),{target:{value:game}});
    expect(screen.getByText("Showing 1 of 2 orders")).toBeVisible();
    fireEvent.click(screen.getByRole("button",{name:"Clear filters"}));
    expect(screen.getAllByRole("heading",{name:"Order history"})).toHaveLength(1);
    expect(screen.getAllByText("CV-101")).toHaveLength(1);
    expect(screen.getAllByText("CV-102")).toHaveLength(1);
    expect(screen.getByLabelText("Game")).toHaveValue("all");
  }
});

const orders = [
 { id: "a", order_number: "CV-100", game: "cs2", status: "paid", from_rank: "Mirage · Silver I", to_rank: "Gold Nova I", region: "EU", mode: "solo", total_price: 10 },
 { id: "b", order_number: "CV-101", game: "valorant", status: "completed", from_rank: "Gold I", to_rank: "Diamond I", region: "EU", mode: "solo", total_price: 20 },
 { id: "c", order_number: "CV-102", game: "cs2", status: "completed", from_rank: "Premier 5000", to_rank: "Premier 8000", region: "EU", mode: "duo", total_price: 30 },
] as OrderRow[];
afterEach(cleanup);
beforeEach(()=>localStorage.clear());
function Location() { const where = useLocation(); return <span data-testid="location">{where.search}</span>; }
function mount(search = "",owner?:string) { return render(<LocaleProvider><MemoryRouter initialEntries={["/dashboard" + search]}><RouteBoundary><CustomerOrderList orders={orders} owner={owner} /><Location /></RouteBoundary></MemoryRouter></LocaleProvider>); }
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
it('restores account preferences while preserving unrelated URL parameters',async()=>{
 saveOrderFilters('alice',new URLSearchParams('game=cs2&status=paid&q=private-search'));mount('?tab=orders','alice');
 await waitFor(()=>expect(screen.getByLabelText('Game',{exact:true})).toHaveValue('cs2'));expect(screen.getByLabelText('Order status')).toHaveValue('paid');expect(screen.getByTestId('location')).toHaveTextContent('tab=orders');expect(savedOrderFilters('alice').has('q')).toBe(false);
 fireEvent.click(screen.getByRole('button',{name:'Clear filters'}));expect(savedOrderFilters('alice').size).toBe(0);
});
it('gives explicit URL filters precedence and keeps accounts separate',()=>{
 saveOrderFilters('alice',new URLSearchParams('game=cs2'));const first=mount('?game=valorant','alice');expect(screen.getByLabelText('Game',{exact:true})).toHaveValue('valorant');first.unmount();mount('','bob');expect(screen.getByLabelText('Game',{exact:true})).toHaveValue('all');
});
it('ignores malformed preferences and works when browser storage is blocked',()=>{
 localStorage.setItem('cv-order-filters:alice','game=admin&status=unknown&redirect=evil');expect(savedOrderFilters('alice').size).toBe(0);
 const deny=vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw Error('Blocked');});expect(()=>saveOrderFilters('alice',new URLSearchParams('game=cs2'))).not.toThrow();deny.mockRestore();
});

it("keeps the recorded Premier route and does not invent a service for legacy orders", () => {
 const premier = { ...orders[2], checkout_selection: "game=cs2&service=rank&region=EU&mode=duo" };
 render(<LocaleProvider><MemoryRouter><CustomerOrderList orders={[premier, orders[0]]} /></MemoryRouter></LocaleProvider>);
 const [current, legacy] = screen.getAllByRole("link");
 expect(current).toHaveTextContent("Counter-Strike 2 · Premier Boost · EU · Duo");
 expect(current).toHaveTextContent("Premier 5,000 → Premier 8,000");
 expect(legacy).toHaveTextContent("Mirage · Silver I → Gold Nova I");
 expect(legacy).not.toHaveTextContent("Premier");
});
