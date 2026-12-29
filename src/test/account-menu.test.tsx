import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { LocaleProvider } from "@/i18n/LocaleContext";
import { Header } from "@/components/sections/Header";

const api = vi.hoisted(() => ({
  auth: { user: { id: "staff", email: "tester@example.com", is_anonymous: false }, isAdmin: false, isBooster: false,
    isSupport: false, isOwner: false, signOut: vi.fn() },
  profile: vi.fn(), threads: vi.fn(), select: vi.fn(),
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => api.auth }));
vi.mock("@/integrations/supabase/client", () => ({supabase: {
  from(table: string) {
    return {
      select(fields: string) { api.select(table,fields); return this; },
      eq() { return this; }, neq() { return this; }, order() { return this; }, limit() { return this; },
      abortSignal() { return table==="profiles" ? {maybeSingle:api.profile} : api.threads(); },
    };
  },
}}));

function Location() {
  const {pathname, hash} = useLocation();
  return <div data-testid="route">{pathname}{hash}</div>;
}

function mount(path = "/dashboard", variant?: "product") {
  render(<LocaleProvider><MemoryRouter initialEntries={[path]}><Header variant={variant}/><Location/></MemoryRouter></LocaleProvider>);
}

async function openMenu() {
  const trigger = screen.getByRole("button", {name:/My Account/});
  trigger.focus();
  fireEvent.keyDown(trigger, {key:"Enter"});
  return within(await screen.findByRole("menu"));
}

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  Object.assign(api.auth, {isAdmin:false, isBooster:false, isOwner:false, isSupport:false});
  api.auth.user.is_anonymous=false;
  api.profile.mockResolvedValue({data:{display_name:"Taylor Reed",avatar_url:null},error:null});
  api.threads.mockResolvedValue({data:[],error:null});
});
afterEach(cleanup);

it("opens from the keyboard, marks the personal page and restores focus without querying staff data",async()=>{
  mount("/account?tab=profile","product");
  const trigger=screen.getByRole("button",{name:/My Account/});
  expect(api.select).not.toHaveBeenCalled();
  const panel=await openMenu();
  expect(await panel.findByText("Taylor Reed")).toBeVisible();
  expect(panel.getByText("TR")).toBeInTheDocument();
  expect(panel.getByText("Customer")).toBeInTheDocument();
  expect(panel.getByRole("menuitem",{name:"Account settings"})).toHaveAttribute("aria-current","page");
  expect(panel.getAllByRole("menuitem")).toHaveLength(3);
  expect(panel.queryByText("Staff tools")).toBeNull();
  expect(api.threads).not.toHaveBeenCalled();
  fireEvent.keyDown(screen.getByRole("menu"),{key:"Escape"});
  await waitFor(()=>expect(trigger).toHaveFocus());
  expect(screen.queryByRole("menu")).toBeNull();
});

it("counts unread conversations using the same read receipts as the inbox",async()=>{
  api.auth.isAdmin=true;
  const time="2026-12-20T13:00:00Z";
  const thread=(id:string,sender_role:string,status="open")=>({id,status,last_message_at:time,support_messages:[{sender_role,created_at:time}]});
  localStorage.setItem("cv-inbox-read:staff",JSON.stringify({seen:time}));
  api.threads.mockResolvedValueOnce({data:[thread("a","customer"),thread("b","guest"),thread("seen","guest"),thread("closed","customer","closed"),thread("replied","support")],error:null});
  mount("/admin/support");
  const panel=await openMenu();
  const inbox=await panel.findByRole("menuitem",{name:/Support inbox.*Unread.*2/});
  expect(inbox).toHaveAttribute("aria-current","page");
  expect(panel.getByRole("menuitem",{name:"Admin"})).not.toHaveAttribute("aria-current");
  expect(panel.getByText("Administrator")).toBeVisible();
  expect(api.select).toHaveBeenCalledWith("support_threads","id,status,last_message_at,support_messages(sender_role,created_at)");
  fireEvent.click(panel.getByRole("menuitem",{name:"Booster portal"}));
  expect(screen.getByTestId("route")).toHaveTextContent("/boosters");
  expect(screen.queryByRole("menu")).toBeNull();
});

it.each([
  ["isSupport",["Support inbox"]],
  ["isBooster",["Booster portal","Booster alerts"]],
  ["isOwner",["Booster portal","Admin","Support inbox"]],
] as const)("keeps %s links usable in the mobile drawer even if optional data is unavailable",async(flag,links)=>{
  api.auth[flag]=true;
  api.threads.mockRejectedValue(Error("offline"));
  api.profile.mockRejectedValueOnce(Error("offline"));
  mount("/dashboard");
  fireEvent.click(screen.getByRole("button",{name:"Menu"}));
  const drawer=within(document.getElementById("mobile-navigation")!);
  const group=drawer.getByRole("group",{name:"Staff tools"});
  expect(within(group).getAllByRole("link").map(a=>a.textContent)).toEqual(links);
  if(flag==="isBooster") expect(within(group).getByRole("link",{name:"Booster alerts"})).toHaveAttribute("href","/boosters#notifications");
  expect(drawer.getByText("tester")).toBeVisible();
  await waitFor(()=>expect(api.profile).toHaveBeenCalled());
  expect(api.threads).toHaveBeenCalledTimes(flag==="isBooster"?0:1);
  fireEvent.click(drawer.getByRole("link",{name:"Account settings"}));
  expect(screen.getByTestId("route")).toHaveTextContent("/account");
  expect(document.getElementById("mobile-navigation")).toBeNull();
});

it("sends a guest to the existing session confirmation without signing them out",async()=>{
  api.auth.user.is_anonymous=true;
  mount();
  const panel=await openMenu();
  expect(panel.getByText("Guest")).toBeVisible();
  fireEvent.click(panel.getByRole("menuitem",{name:"Sign out"}));
  expect(screen.getByTestId("route")).toHaveTextContent("/account#session");
  expect(api.auth.signOut).not.toHaveBeenCalled();
  expect(api.select).not.toHaveBeenCalled();
});

it("keeps sign out separate and calls the existing handler once",async()=>{
  mount();
  const panel=await openMenu();
  fireEvent.click(panel.getByRole("menuitem",{name:"Sign out"}));
  expect(api.auth.signOut).toHaveBeenCalledTimes(1);
});
