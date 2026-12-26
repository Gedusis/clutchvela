import {cleanup, fireEvent, render, screen, waitFor} from "@testing-library/react";
import {afterEach, beforeEach, expect, it, vi} from "vitest";
import Boosters from "@/pages/Boosters";

const api = vi.hoisted(() => ({
  user: {id: "staff"}, admin: false, verified: false,
  claim: vi.fn(), presence: vi.fn(), toast: vi.fn(),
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
    return Promise.resolve({data: [{id:"order-1", order_number:"CV-1", total_price:15}]});
  },
  from: (table:string) => ({
    select() {return this;}, eq() {return this;}, order() {return this;},
    abortSignal() {
      if (table === "orders") return Promise.resolve({data: []});
      return {maybeSingle: () => Promise.resolve({data: api.verified ? {is_verified:true} : null})};
    },
  }),
}}));

beforeEach(() => {
  vi.clearAllMocks();
  api.admin = false;
  api.verified = false;
  api.claim.mockResolvedValue({error:null});
});
afterEach(cleanup);

it("lets an admin claim an order without claiming a verified booster identity", async () => {
  api.admin = true;
  render(<Boosters/>);
  const claim = await screen.findByRole("button", {name:"boostersPage.claim"});
  expect(claim).toBeEnabled();
  expect(screen.queryByText("boostersPage.pendingTitle")).toBeNull();
  expect(screen.queryByText("boostersPage.verifiedBadge")).toBeNull();
  expect(api.presence).not.toHaveBeenCalled();
  fireEvent.click(claim);
  await waitFor(() => expect(api.toast).toHaveBeenCalledTimes(1));
  expect(api.claim).toHaveBeenCalledWith({_order_id:"order-1"});
});

it.each([true,false])("keeps the active profile requirement for ordinary boosters (verified %s)", async verified => {
  api.verified = verified;
  render(<Boosters/>);
  const claim = await screen.findByRole("button", {name:"boostersPage.claim"});
  if (verified) expect(claim).toBeEnabled();
  else {
    expect(claim).toBeDisabled();
    fireEvent.click(claim);
    expect(api.claim).not.toHaveBeenCalled();
  }
});
