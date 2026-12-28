import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/i18n/LocaleContext";
import { OrderProgress } from "@/components/OrderProgress";
import { OrderRoute } from "@/components/OrderRoute";
import { OrderTimeline } from "@/components/OrderTimeline";

const api = vi.hoisted(() => ({ rpc: vi.fn(), update: vi.fn(), updated: vi.fn(), toast: vi.fn(), single: vi.fn() }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: api.toast }) }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "staff" } }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  rpc: api.rpc, channel: () => ({ on(){return this;}, subscribe(){return this;} }), removeChannel: vi.fn(),
  from: () => ({
    update(patch: unknown){ api.update(patch); return this; },
    eq(){ return this; }, select(){ return this; }, single: api.single,
    order: async () => ({data:[{id:"event",status:"claimed",note:"Booster claimed the order",actor_role:"booster",created_at:"2026-12-20T08:30:00Z"}]}),
  }),
} }));

const eta = new Date(2030, 6, 3, 15, 30, 45).toISOString();
const props = { orderId:"id", boosterId:"staff", progressPct:25, etaAt:eta, status:"in_progress", canEdit:true, onUpdated:api.updated };
const progress = (override: Partial<typeof props> = {}) => <LocaleProvider><OrderProgress {...props} {...override}/></LocaleProvider>;
beforeEach(() => {
  localStorage.clear();
  api.single.mockResolvedValue({error:null});
  api.rpc.mockResolvedValue({error:null});
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it("shows both exact rank badges for the recorded Valorant route", () => {
  const {container}=render(<LocaleProvider><OrderRoute order={{game:"valorant",from_rank:"Diamond II",to_rank:"Diamond III",region:"NA",mode:"solo",checkout_selection:"service=rank"}} prominent/></LocaleProvider>);
  expect(screen.getByRole("heading",{level:1})).toHaveTextContent(/Diamond II.*Diamond III/);
  expect([...container.querySelectorAll("img")].map(image => image.getAttribute("src"))).toEqual(["/ranks/valorant/diamond-2.png","/ranks/valorant/diamond-3.png"]);
});

it("displays local wall time and does not alter ETA when saving progress", async () => {
  render(progress());
  fireEvent.click(screen.getByRole("button",{name:"Update progress"}));
  expect(screen.getByLabelText("Estimated completion")).toHaveValue("2030-07-03T15:30");
  fireEvent.change(screen.getByRole("slider"), {target:{value:"55"}});
  fireEvent.click(screen.getByRole("button",{name:"Save"}));
  await waitFor(() => expect(api.updated).toHaveBeenCalledWith({progress_pct:55}));
  expect(api.update).toHaveBeenCalledWith({progress_pct:55});
});

it("converts a new local ETA to an instant and keeps changes on failed saves", async () => {
  api.single.mockResolvedValueOnce({error:{message:"Order changed"}});
  render(progress());
  fireEvent.click(screen.getByRole("button",{name:"Update progress"}));
  fireEvent.change(screen.getByLabelText("Estimated completion"), {target:{value:"2030-01-03T08:45"}});
  fireEvent.click(screen.getByRole("button",{name:"Save"}));
  await waitFor(() => expect(api.toast).toHaveBeenCalledWith(expect.objectContaining({variant:"destructive"})));
  expect(api.update).toHaveBeenCalledWith({eta_at:new Date(2030,0,3,8,45).toISOString()});
  expect(api.updated).not.toHaveBeenCalled();
  expect(screen.getByLabelText("Estimated completion")).toHaveValue("2030-01-03T08:45");
});

it("shows live values read-only to customers and removes controls after completion", () => {
  const view=render(progress({canEdit:false}));
  expect(screen.queryByRole("button")).toBeNull();
  view.rerender(progress({canEdit:false,progressPct:70}));
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow","70");
  view.rerender(progress({status:"completed"}));
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow","100");
  expect(screen.queryByRole("button")).toBeNull();
});

it("only completes the order after explicit confirmation", async () => {
  render(progress());
  const open=()=>fireEvent.click(screen.getByRole("button",{name:"Mark complete"}));
  open();
  fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button",{name:"Cancel"}));
  expect(api.rpc).not.toHaveBeenCalled();
  open();
  fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button",{name:"Mark complete"}));
  await waitFor(() => expect(api.updated).toHaveBeenCalledWith({status:"completed",progress_pct:100}));
  expect(api.rpc).toHaveBeenCalledExactlyOnceWith("complete_order_with_payout",{_order_id:"id"});
});

it("posts a note on a waiting order without moving it out of the paid queue", async () => {
  render(<LocaleProvider><OrderTimeline canUpdate orderId="id" currentStatus="paid"/></LocaleProvider>);
  expect(await screen.findByText("Booster joined")).toBeVisible();
  expect(screen.getByRole("button",{name:"Post"})).toBeDisabled();
  fireEvent.change(screen.getByRole("textbox",{name:"Post an update"}),{target:{value:"Looking for a booster"}});
  fireEvent.click(screen.getByRole("button",{name:"Post"}));
  await waitFor(() => expect(api.rpc).toHaveBeenCalledExactlyOnceWith("record_order_status",{_order_id:"id",_status:"paid",_note:"Looking for a booster"}));
  await waitFor(() => expect(screen.getByRole("textbox")).toHaveValue(""));
});
