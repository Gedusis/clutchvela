import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const api = vi.hoisted(() => ({ fetch: vi.fn(), updateUser: vi.fn(), user: { id: "alice", is_anonymous: true } }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  from: () => ({ select: () => ({ eq: () => ({ abortSignal: (signal:AbortSignal) => ({maybeSingle:()=>api.fetch(signal)}) }) }) }), auth: { updateUser: api.updateUser },
} }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: api.user }) }));
vi.mock("@/components/sections/Header", () => ({ Header: () => <header /> }));
import { LocaleProvider } from "@/i18n/LocaleContext";
import { useCheckoutOrder } from "@/hooks/useCheckoutOrder";
import CheckoutSuccess from "@/pages/CheckoutSuccess";
import CheckoutCancel from "@/pages/CheckoutCancel";
import { cachedCalculatorPath, calculatorReturnPath, rememberCheckoutSelection } from "@/lib/checkoutReturn";

const id = "12345678-1234-4234-8234-123456789abc";
const secondId = "12345678-1234-4234-8234-123456789def";
const query = "game=cs2&service=map&from=0&to=4&map=mirage&region=EU&mode=solo";
const order = (status = "pending") => ({ id, status, order_number: "CV-TEST", game: "cs2", from_rank: "Silver I", to_rank: "Gold Nova I", total_price: 10, contact_email: "qa@example.invalid", checkout_selection: query });
function mount(path = "/checkout/success/" + id) {
  return render(<LocaleProvider><MemoryRouter initialEntries={[path]}><Routes><Route path="/checkout/success/:id" element={<CheckoutSuccess />} /><Route path="/checkout/cancel" element={<CheckoutCancel />} /></Routes></MemoryRouter></LocaleProvider>);
}
beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); sessionStorage.clear(); api.user = { id: "alice", is_anonymous: true }; });
afterEach(() => { cleanup(); vi.useRealTimers(); });

it("restores CS2 options without carrying arbitrary private fields or redirects", () => {
  rememberCheckoutSelection(id, query + "&email=private%40example.com&password=secret&redirect=https://example.com");
  const path = cachedCalculatorPath(id);
  expect(path).toContain("game=cs2"); expect(path).toContain("map=mirage"); expect(path).toMatch(/#calculator$/);
  expect(path).not.toMatch(/private|password|redirect/);
  expect(calculatorReturnPath("game=cs2&service=rank&fromRating=6000&toRating=2000")).toBe("/configure#calculator");
  expect(cachedCalculatorPath(secondId)).toBe("/configure#calculator");
});
it("keeps return-state storage optional", () => {
  const stub = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw Error("Denied"); });
  expect(() => rememberCheckoutSelection(id, query)).not.toThrow(); stub.mockRestore();
});
it("distinguishes a failed lookup from an absent order and retries", async () => {
  api.fetch.mockRejectedValueOnce(Error("Network")).mockResolvedValue({ data: order("paid"), error: null });
  mount(); expect(await screen.findByRole("heading", { name: "We could not check your payment" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Check again" }));
  expect(await screen.findByRole("heading", { name: "Order confirmed!" })).toBeInTheDocument();
});
it("polls a pending order, then stops at the database payment confirmation", async () => {
  vi.useFakeTimers(); api.fetch.mockResolvedValueOnce({ data: order(), error: null }).mockResolvedValue({ data: order("paid"), error: null });
  const view = renderHook(() => useCheckoutOrder(id));
  await act(async () => {}); expect(view.result.current.order?.status).toBe("pending"); expect(view.result.current.polling).toBe(true);
  await act(() => vi.advanceTimersByTimeAsync(2000)); expect(view.result.current.order?.status).toBe("paid"); expect(view.result.current.polling).toBe(false);
  await act(() => vi.advanceTimersByTimeAsync(60000)); expect(api.fetch).toHaveBeenCalledTimes(2);
});
it("bounds automatic checks and allows a later manual retry", async () => {
  vi.useFakeTimers(); api.fetch.mockResolvedValue({ data: order(), error: null }); const view = renderHook(() => useCheckoutOrder(id));
  await act(async () => {}); await act(() => vi.advanceTimersByTimeAsync(60000));
  expect(api.fetch).toHaveBeenCalledTimes(30); expect(view.result.current.polling).toBe(false);
  await act(async () => view.result.current.refresh()); expect(api.fetch).toHaveBeenCalledTimes(31);
});
it('releases a stalled payment check, cancels it and ignores its eventual response',async()=>{
 vi.useFakeTimers();let finish!:(value:unknown)=>void,signal:AbortSignal|undefined;api.fetch.mockImplementationOnce((value:AbortSignal)=>{signal=value;return new Promise(resolve=>{finish=resolve;});});const view=renderHook(()=>useCheckoutOrder(id));await act(()=>vi.advanceTimersByTimeAsync(12001));expect(view.result.current.loading).toBe(false);expect(view.result.current.error).toBe(true);expect(signal?.aborted).toBe(true);await act(async()=>finish({data:order('paid'),error:null}));expect(view.result.current.order).toBeNull();
 api.fetch.mockResolvedValue({data:order('paid'),error:null});await act(async()=>view.result.current.refresh());expect(view.result.current.order?.status).toBe('paid');
});
it('rechecks only the order read when connectivity returns after a failure',async()=>{
 api.fetch.mockRejectedValueOnce(Error('Offline')).mockResolvedValue({data:order('paid'),error:null});const view=renderHook(()=>useCheckoutOrder(id));await waitFor(()=>expect(view.result.current.error).toBe(true));act(()=>window.dispatchEvent(new Event('online')));await waitFor(()=>expect(view.result.current.order?.status).toBe('paid'));expect(api.updateUser).not.toHaveBeenCalled();
});
it("ignores a late response from a different order", async () => {
  let finish: (value: unknown) => void = () => {};
  api.fetch.mockReturnValueOnce(new Promise(resolve => { finish = resolve; })).mockResolvedValue({ data: null, error: null });
  const view = renderHook(({ value }) => useCheckoutOrder(value), { initialProps: { value: id } });
  await waitFor(()=>expect(api.fetch).toHaveBeenCalledTimes(1));
  view.rerender({ value: secondId }); await waitFor(() => expect(view.result.current.loading).toBe(false));
  await act(async () => finish({ data: order("paid"), error: null })); expect(view.result.current.order).toBeNull();
});
it("does not clear an outstanding checkout attempt until payment is confirmed", async () => {
  sessionStorage.setItem("cv-checkout-id", id); api.fetch.mockResolvedValue({ data: order(), error: null }); const view = mount();
  await screen.findByRole("heading", { name: "Waiting for payment confirmation" }); expect(sessionStorage.getItem("cv-checkout-id")).toBe(id);
  view.unmount(); api.fetch.mockResolvedValue({ data: order("paid"), error: null }); mount(); await screen.findByRole("heading", { name: "Order confirmed!" });
  expect(sessionStorage.getItem("cv-checkout-id")).toBeNull();
});
it("releases the guest-email action after network failure and blocks duplicate sends", async () => {
  api.fetch.mockResolvedValue({ data: order("paid"), error: null }); api.updateUser.mockRejectedValueOnce(Error("Offline"));
  mount(); const button = await screen.findByRole("button", { name: "Save this order to my email" }); fireEvent.click(button);
  expect(await screen.findByRole("alert")).toHaveTextContent("Email linking failed"); expect(button).toBeEnabled();
  let finish: (value: unknown) => void = () => {}; api.updateUser.mockReturnValue(new Promise(resolve => { finish = resolve; }));
  fireEvent.click(button); fireEvent.click(button); expect(api.updateUser).toHaveBeenCalledTimes(2);
  await act(async () => finish({ error: null })); expect(button).toBeDisabled(); expect(screen.getByRole("status")).toHaveTextContent("Check your email");
});
it("restores a cancellation from the server selection with no browser cache", async () => {
  api.fetch.mockResolvedValue({ data: order(), error: null }); mount("/checkout/cancel?order=" + id);
  await waitFor(() => expect(screen.getByRole("link", { name: "Back to calculator" })).toHaveAttribute("href", calculatorReturnPath(query)));
});
it("retains the saved cancellation selection when the order API fails", async () => {
  rememberCheckoutSelection(id, query); api.fetch.mockResolvedValue({ data: null, error: { message: "Unavailable" } }); mount("/checkout/cancel?order=" + id);
  expect(await screen.findByRole("alert")).toHaveTextContent("could not restore"); expect(screen.getByRole("link", { name: "Back to calculator" })).toHaveAttribute("href", calculatorReturnPath(query));
});
it("shows a refunded order's actual status instead of a new payment confirmation", async () => {
  api.fetch.mockResolvedValue({ data: order("refunded"), error: null }); mount();
  expect(await screen.findByRole("heading", { name: "Refunded" })).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Order confirmed!" })).not.toBeInTheDocument(); expect(screen.getByRole("link", { name: "Open order" })).toHaveAttribute("href", "/orders/" + id);
});
