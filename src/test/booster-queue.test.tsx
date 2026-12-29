import {cleanup, fireEvent, render, screen, waitFor} from "@testing-library/react";
import {afterEach, beforeEach, expect, it, vi} from "vitest";
import { MemoryRouter } from "react-router-dom";
import Boosters from "@/pages/Boosters";

const api = vi.hoisted(() => ({
  user: {id: "staff"}, admin: false, verified: false, region: "EU",
  orders: [] as Record<string,unknown>[], claim: vi.fn(), presence: vi.fn(), toast: vi.fn(),
}));
vi.mock("@/hooks/useAuth", () => ({useAuth: () => ({user: api.user, isAdmin: api.admin})}));
vi.mock("@/hooks/use-toast", () => ({useToast: () => ({toast: api.toast})}));
vi.mock("@/i18n/LocaleContext", () => ({useLocale: () => ({t: (key:string) => key, formatPrice: String})}));
vi.mock("@/components/sections/Header", () => ({Header: () => null}));
vi.mock("@/components/CoachProfileEditor", () => ({CoachProfileEditor: () => null}));
vi.mock("@/components/BoosterEarnings", () => ({BoosterEarnings: () => null}));
vi.mock("@/lib/boosterPresence", () => ({touchPresence: api.presence}));
vi.mock("@/integrations/supabase/client", () => ({supabase: {
  rpc: (name:string, args:unknown) => {
    if (name === "claim_order") return api.claim(args);
    if (name !== "available_boosts") throw Error(name);
    return Promise.resolve({data: [{id:"order-1", order_number:"CV-1", total_price:15, region:"EU"}]});
  },
  from: (table:string) => ({
    select() {return this;}, eq() {return this;}, order() {return this;},
    abortSignal() {
      if (table === "orders") return Promise.resolve({data: api.orders});
      return {maybeSingle: () => Promise.resolve({data: api.verified ? {is_verified:true,booster_regions:api.region ? [{region:api.region}] : []} : null})};
    },
  }),
}}));

beforeEach(() => {
  vi.clearAllMocks();
  api.admin = false;
  api.region = "EU";
  api.orders=[];
  api.verified = false;
  api.claim.mockResolvedValue({error:null});
});
afterEach(cleanup);

it("lets an admin claim an order without claiming a verified booster identity", async () => {
  api.admin = true;
  render(<MemoryRouter><Boosters/></MemoryRouter>);
  const claim = await screen.findByRole("button", {name:"boostersPage.claim"});
  expect(claim).toBeEnabled();
  expect(screen.queryByText("boostersPage.pendingTitle")).toBeNull();
  expect(screen.queryByText("boostersPage.verifiedBadge")).toBeNull();
  expect(api.presence).not.toHaveBeenCalled();
  fireEvent.click(claim);
  await waitFor(() => expect(api.toast).toHaveBeenCalledTimes(1));
  expect(api.claim).toHaveBeenCalledWith({_order_id:"order-1"});
});

it("shows a clear result when an offer link has already been taken", async()=>{
  api.verified=true;
  render(<MemoryRouter initialEntries={["/boosters#offer-11111111-2222-3333-4444-555555555555"]}><Boosters/></MemoryRouter>);
  expect(await screen.findByText("boosterAlerts.gone")).toBeVisible();
  expect(api.claim).not.toHaveBeenCalled();
});

it("highlights a confirmed claim in My orders and flags the overdue ETA",async()=>{
  api.verified=true;
  api.claim.mockImplementationOnce(async()=>{
    api.orders=[{id:"order-1",order_number:"CV-1",booster_id:"staff",game:"cs2",status:"in_progress",progress_pct:45,eta_at:"2020-01-01T10:00:00Z"}];
    return {error:null};
  });
  render(<MemoryRouter><Boosters/></MemoryRouter>);
  fireEvent.click(await screen.findByRole("button",{name:"boostersPage.claim"}));
  expect(await screen.findByText("workspace.claimedOrder")).toBeVisible();
  expect(screen.getByRole("link")).toHaveAttribute("data-claimed","true");
  expect(screen.getByRole("link")).toHaveAttribute("data-late","true");
  expect(screen.getByRole("link")).toHaveAttribute("href","/orders/order-1#order-chat");
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow","45");
  fireEvent.click(screen.getByRole("button",{name:/workflow.completed/}));
  expect(screen.queryByRole("link")).toBeNull();
});

it.each(["", "NA"])("blocks stale EU claims without matching approval (%s)", async region => {
  api.verified = true;
  api.region = region;
  render(<MemoryRouter><Boosters/></MemoryRouter>);
  const claim = await screen.findByRole("button", {name:"boostersPage.claim"});
  expect(claim).toBeDisabled();
  fireEvent.click(claim);
  expect(api.claim).not.toHaveBeenCalled();
});

it.each([true,false])("keeps the active profile requirement for ordinary boosters (verified %s)", async verified => {
  api.verified = verified;
  render(<MemoryRouter><Boosters/></MemoryRouter>);
  const claim = await screen.findByRole("button", {name:"boostersPage.claim"});
  if (verified) expect(claim).toBeEnabled();
  else {
    expect(claim).toBeDisabled();
    fireEvent.click(claim);
    expect(api.claim).not.toHaveBeenCalled();
  }
});
