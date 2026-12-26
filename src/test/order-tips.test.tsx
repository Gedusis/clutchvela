import { execFileSync } from "node:child_process";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AdminTips } from "@/components/AdminTips";
import { OrderTip } from "@/components/OrderTip";
import { LocaleProvider } from "@/i18n/LocaleContext";

const api = vi.hoisted(() => ({invoke: vi.fn(), mine: vi.fn(), rows: vi.fn(), review: vi.fn()}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: {invoke: api.invoke},
    from(table: string) {
      expect(table).toBe("my_order_tips");
      return {select() {return this;}, eq() {return this;}, abortSignal() {return this;}, maybeSingle: api.mine};
    },
    rpc(name: string, args: unknown) {
      if (name === "review_order_tip") return api.review(args);
      expect(name).toBe("admin_order_tips");
      return {order() {return this;}, range() {return this;}, abortSignal: api.rows};
    },
  },
}));
const order = {id:"order", booster_id:"assigned", payment_currency:"cad"};
const tip = {id:"tip", order_id:"order", currency:"cad", amount_cents:1025, recipient:"booster",
  booster_id:"assigned", booster_name:"Fixture", order_number:"CV-123", paid_at:"2026-12-26T12:00:00Z"};
const mount = (admin = false, assigned = true) => render(
  <LocaleProvider><MemoryRouter initialEntries={["/orders/order?tip=return"]}>
    {admin ? <AdminTips/> : <OrderTip order={assigned ? order : {...order,booster_id:null}}/>}
  </MemoryRouter></LocaleProvider>
);
beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  api.mine.mockResolvedValue({data:null});
  api.review.mockResolvedValue({error:null});
});
afterEach(() => {cleanup(); vi.restoreAllMocks();});

it("requires a preference and exact amount in the billed currency and locks duplicate submissions", async () => {
  api.invoke.mockResolvedValue({error:new Error()});
  mount();
  const amount = await screen.findByRole("textbox",{name:"Amount in CAD"});
  const pay = screen.getByRole("button",{name:/with Stripe/});
  const enter = (value:string) => fireEvent.change(amount,{target:{value}});
  enter("10,25");
  expect(pay).toBeDisabled();
  fireEvent.click(screen.getByRole("button",{name:"Booster"}));
  for (const invalid of ["","0.99","500.01","12.123","-1","1e2","5x"]) {
    enter(invalid);
    expect(pay).toBeDisabled();
  }
  enter("10,25");
  expect(pay).toHaveTextContent(/CAD\s*10.25/);
  fireEvent.click(pay);
  fireEvent.click(pay);
  await screen.findByRole("alert");
  expect(api.invoke).toHaveBeenCalledExactlyOnceWith("stripe-tip-checkout", {body:{
    action:"start", orderId:"order", cents:1025, currency:"cad", recipient:"booster",
  }});
});

it("only offers the team on an unassigned order", async () => {
  mount(false,false);
  expect(await screen.findByRole("button",{name:"ClutchVela admins"})).toHaveAttribute("aria-pressed","true");
  expect(screen.queryByRole("button",{name:"Booster"})).toBeNull();
});

it("requires confirmed expiry to replace an open checkout and never trusts a return URL", async () => {
  api.mine.mockResolvedValueOnce({data:{...tip,state:"open"}});
  api.invoke.mockResolvedValue({data:{expired:true}});
  mount();
  fireEvent.click(await screen.findByRole("button",{name:"Cancel checkout"}));
  expect(await screen.findByRole("textbox")).toHaveValue("10.25");
  expect(api.invoke).toHaveBeenCalledWith("stripe-tip-checkout",{body:{action:"cancel",orderId:"order",tipId:"tip"}});
});

it("hides checkout during delayed confirmation and shows a receipt only after settlement", async () => {
  api.mine.mockResolvedValueOnce({data:{...tip,state:"processing"}}).mockResolvedValue({data:{...tip,state:"paid"}});
  mount();
  await screen.findByText("Waiting for payment confirmation");
  expect(screen.queryByRole("textbox")).toBeNull();
  fireEvent.click(screen.getByRole("button"));
  await screen.findByText(/ClutchVela received your tip/);
  expect(screen.queryByRole("button")).toBeNull();
  expect(api.invoke).not.toHaveBeenCalled();
});

it("shows the requested recipient and separates approval from recording a manual payout", async () => {
  const confirm = vi.spyOn(window,"confirm").mockReturnValueOnce(false).mockReturnValue(true);
  vi.spyOn(window,"prompt").mockReturnValue("external-123");
  api.rows.mockResolvedValueOnce({data:[tip]}).mockResolvedValueOnce({data:[{...tip,decision:"approved"}]})
    .mockResolvedValue({data:[{...tip,decision:"approved",payout_reference:"external-123"}]});
  mount(true);
  const approve = await screen.findByRole("button",{name:"Approve booster payout"});
  expect(screen.getByText("Booster")).toBeVisible();
  expect(screen.queryByRole("button",{name:"Record payout"})).toBeNull();
  fireEvent.click(approve);
  expect(api.review).not.toHaveBeenCalled();
  fireEvent.click(approve);
  fireEvent.click(await screen.findByRole("button",{name:"Record payout"}));
  await screen.findByText(/external-123/);
  expect(confirm).toHaveBeenCalledTimes(3);
  expect(api.review.mock.calls).toEqual([[{tid:"tip",action:"approved",reference:undefined}],
    [{tid:"tip",action:"sent",reference:"external-123"}]]);
  expect(api.invoke).not.toHaveBeenCalled();
});

it("blocks review on hold and allows an explicit decision to keep a team tip", async () => {
  vi.spyOn(window,"confirm").mockReturnValue(true);
  api.rows.mockResolvedValue({data:[{...tip,on_hold:true},{...tip,id:"second",recipient:"team"}]});
  mount(true);
  await screen.findByText(/On hold/);
  fireEvent.click(screen.getByRole("button",{name:"Keep for ClutchVela"}));
  await waitFor(() => expect(api.review).toHaveBeenCalledExactlyOnceWith({tid:"second",action:"kept",reference:undefined}));
});

it("enforces owner, Stripe, refund and admin authority in PostgreSQL", () => {
  execFileSync(process.execPath, ["--experimental-transform-types","supabase/tests/order-tips.mjs"]);
}, 60000);
