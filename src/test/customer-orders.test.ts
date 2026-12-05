import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { OrderRow } from "@/lib/orderHelpers";
const api = vi.hoisted(() => ({ fetch: vi.fn(), event: null as null | ((payload: unknown) => void), status: null as null | ((status: string) => void) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  from: () => ({ select: () => ({ eq: () => ({ order: api.fetch }) }) }),
  channel: () => {
    const channel = { on: (kind: string, _filter: unknown, handler: never) => { if (kind === "postgres_changes") api.event = handler; return channel; }, subscribe: (handler: (status: string) => void) => { api.status = handler; return channel; } };
    return channel;
  }, removeChannel: vi.fn(),
} }));
import { useCustomerOrders } from "@/hooks/useCustomerOrders";
const row = (id: string, status = "pending", updated_at = "2026-12-05T12:00:00Z") => ({ id, status, updated_at, created_at: "2026-12-05T12:00:00Z" }) as OrderRow;
beforeEach(() => { vi.clearAllMocks(); api.event = null; api.status = null; });
afterEach(cleanup);
it("keeps API failure distinct from an empty history and recovers on retry", async () => {
  api.fetch.mockRejectedValueOnce(Error("Network")).mockResolvedValue({ data: [row("a")], error: null });
  const view = renderHook(() => useCustomerOrders("alice"));
  await waitFor(() => expect(view.result.current.loading).toBe(false)); expect(view.result.current.error).toBe(true);
  act(() => view.result.current.refresh()); await waitFor(() => expect(view.result.current.error).toBe(false)); expect(view.result.current.orders).toHaveLength(1);
});
it("retains a new realtime order and its newer status when an old snapshot arrives late", async () => {
  let finish: (value: unknown) => void = () => {}; api.fetch.mockReturnValue(new Promise(resolve => { finish = resolve; }));
  const view = renderHook(() => useCustomerOrders("alice"));
  act(() => api.event?.({ eventType: "INSERT", new: row("a") }));
  act(() => api.event?.({ eventType: "UPDATE", new: row("a", "paid", "2026-12-05T12:01:00Z") }));
  await act(async () => finish({ data: [row("a")], error: null }));
  expect(view.result.current.orders).toHaveLength(1); expect(view.result.current.orders[0].status).toBe("paid");
});
it("refreshes the authorized snapshot when realtime reconnects", async () => {
  api.fetch.mockResolvedValueOnce({ data: [], error: null }).mockResolvedValue({ data: [row("missed")], error: null });
  const view = renderHook(() => useCustomerOrders("alice")); await waitFor(() => expect(view.result.current.loading).toBe(false));
  act(() => api.status?.("SUBSCRIBED")); await waitFor(() => expect(view.result.current.orders[0]?.id).toBe("missed"));
});
it("drops the previous account's orders and ignores its late request", async () => {
  let finish: (value: unknown) => void = () => {}; api.fetch.mockReturnValueOnce(new Promise(resolve => { finish = resolve; })).mockResolvedValue({ data: [], error: null });
  const view = renderHook(({ owner }) => useCustomerOrders(owner), { initialProps: { owner: "alice" } });
  act(() => api.event?.({ eventType: "INSERT", new: row("alice-private") })); expect(view.result.current.orders).toHaveLength(1);
  view.rerender({ owner: "bob" }); await waitFor(() => expect(view.result.current.loading).toBe(false));
  await act(async () => finish({ data: [row("alice-private")], error: null })); expect(view.result.current.orders).toHaveLength(0);
});
it("does not replace a successful reconnect with an older failed lookup", async () => {
  let reject: (error: Error) => void = () => {}; api.fetch.mockReturnValueOnce(new Promise((_resolve, fail) => { reject = fail; })).mockResolvedValue({ data: [row("recovered")], error: null });
  const view = renderHook(() => useCustomerOrders("alice")); act(() => api.status?.("SUBSCRIBED"));
  await waitFor(() => expect(view.result.current.orders[0]?.id).toBe("recovered"));
  await act(async () => reject(Error("Old network error"))); expect(view.result.current.error).toBe(false);
});
