import {within,cleanup,fireEvent,render,screen,waitFor,renderHook} from "@testing-library/react";
import {useMarkAdminOrderViewed} from "@/hooks/useAdminOrderViews";
import {MemoryRouter} from "react-router-dom";
import {afterEach,beforeEach,expect,it,vi} from "vitest";
import {LocaleProvider} from "@/i18n/LocaleContext";
import {OrderTracker} from "@/components/OrderTracker";
import {BoosterEarnings} from "@/components/BoosterEarnings";
import type {OrderRow} from "@/lib/orderHelpers";
import Admin from "@/pages/Admin";

const api=vi.hoisted(()=>({rpc:vi.fn(),earnings:vi.fn(),profile:vi.fn(),receipts:vi.fn()}));
vi.mock("@/components/sections/Header",()=>({Header:()=>null}));
vi.mock("@/components/AccountAdmin",()=>({AccountAdmin:()=><p>Editor</p>}));
vi.mock("@/components/PaymentIssues",()=>({PaymentIssues:()=><p>Payment review</p>}));
vi.mock("@/hooks/useAuth",()=>({useAuth:()=>({user:{id:"staff"},isAdmin:true,isOwner:false})}));
vi.mock("@/integrations/supabase/client",()=>({supabase:{
  rpc:api.rpc,
  channel:()=>({on(){return this;},subscribe(){return this;}}),removeChannel:vi.fn(),
  from:(table:string)=>({
    select(){return this;},order(){return this;},eq(){return this;},is(){return this;},range(){return this;},
    abortSignal(){
      if(table==="my_booster_earnings")return api.earnings();
      if(table==="order_receipts")return {data:api.receipts()??[]};
      return {data:table==="booster_applications"?[{
        id:"pending",display_name:"Test booster",created_at:"2026-01-01",status:"pending",languages:[],main_games:[]
      }]:table==="booster_profiles"?[{
        id:"b1",user_id:"booster1",display_name:"Leo",created_at:"2026-01-01",is_active:true,is_verified:true,main_games:[],booster_regions:[{region:"EU"}]
      }]:[],maybeSingle:api.profile};
    },
  }),
}}));
function mount(child:React.ReactNode,route="/admin#boosters"){
  return render(<LocaleProvider><MemoryRouter initialEntries={[route]}>{child}</MemoryRouter></LocaleProvider>);
}
beforeEach(()=>{localStorage.clear();api.rpc.mockResolvedValue({error:null});});
afterEach(()=>{cleanup();vi.clearAllMocks();vi.restoreAllMocks();});

it("opens a completion draft from an unassigned admin row and cancels without changing the order",async()=>{
  HTMLElement.prototype.scrollIntoView=()=>{};
  api.receipts.mockReturnValueOnce([{id:"order",order_number:"CV-123",game:"valorant",region:"NA",
    booster_id:null,status:"in_progress",total_price:27,payment_cents:2916,payment_currency:"usd",from_rank:"Diamond II",to_rank:"Diamond III"}]);
  api.rpc.mockImplementation(async name=>({data:name==="admin_completion_boosters"?[]:null,error:null}));
  mount(<Admin/>,"/admin#orders");
  const status=await screen.findByRole("combobox",{name:/Order status.*CV-123/});
  expect(status.closest("tr")).toHaveTextContent(/USD\s*29.16/);
  fireEvent.keyDown(status,{key:"ArrowDown"});
  fireEvent.click(await screen.findByRole("option",{name:"Completed"}));
  const dialog=within(await screen.findByRole("dialog",{name:"Complete this order?"}));
  expect(dialog.getByRole("button",{name:"Send and complete"})).toBeDisabled();
  fireEvent.click(dialog.getByRole("button",{name:"Cancel"}));
  expect(status).toHaveTextContent("In progress");
  expect(api.rpc.mock.calls.some(([name])=>name==="admin_complete_order"||name==="complete_order_with_payout")).toBe(false);
});

it("keeps a single accessible row with the right controls for each filtered admin order",async()=>{
  const order={game:"valorant",from_rank:"Diamond II",to_rank:"Diamond III",total_price:27,
    contact_email:"player.with.a.long.email.address.for.mobile@example.com"};
  api.receipts.mockReturnValueOnce([
    {...order,id:"one",order_number:"CV-12345678",status:"pending",checkout_selection:{}},
    {...order,id:"two",order_number:"CV-22222222",status:"in_progress"},
    {...order,id:"three",order_number:"CV-33333333",status:"cancelled"},
    {...order,id:"four",order_number:"CV-44444444",status:"completed",closed_at:"2026-01-01"},
  ]);
  mount(<Admin/>,"/admin#orders");
  const table=within(await screen.findByRole("table",{name:"All orders"}));
  const row=(number:string)=>within(table.getByRole("row",{name:new RegExp(number)}));
  const pending=row("CV-12345678");
  expect(pending.getByText("New").closest("tr")).toHaveClass("order-unseen");
  expect(pending.getByText("Waiting for payment confirmation")).toBeVisible();
  expect(pending.queryByRole("combobox")).toBeNull();
  const active=row("CV-22222222");
  expect(active.getByRole("rowheader")).toHaveTextContent("CV-22222222");
  expect(active.getByRole("cell",{name:order.contact_email})).toBeVisible();
  expect(active.getByRole("cell",{name:/Diamond II → Diamond III/})).toBeVisible();
  expect(active.getByRole("link",{name:"Open",description:"CV-22222222"})).toHaveAttribute("href","/orders/two");
  expect(active.getByRole("combobox",{name:/Order status.*CV-22222222/})).toBeEnabled();
  expect(active.queryByRole("button",{name:"Close"})).toBeNull();
  expect(row("CV-33333333").getByRole("button",{name:"Close"})).toBeEnabled();
  expect(row("CV-33333333").queryByText("New")).toBeNull();
  fireEvent.change(screen.getByRole("searchbox"),{target:{value:"CV-2222"}});
  expect(table.getAllByRole("rowheader")).toHaveLength(1);
  fireEvent.click(screen.getByRole("button",{name:"Clear filters"}));
  expect(table.getAllByRole("rowheader")).toHaveLength(3);
  expect(table.getAllByText("New")).toHaveLength(2);
  fireEvent.click(screen.getByRole("button",{name:/Show closed orders/}));
  expect(row("CV-44444444").getByRole("button",{name:"Reopen"})).toBeEnabled();
  expect(row("CV-44444444").queryByText("New")).toBeNull();
});

it("keeps orders new until the detail tab is visible and remembers views for this admin",async()=>{
  const order={game:"valorant",from_rank:"Diamond II",to_rank:"Diamond III",total_price:27,status:"paid",
    created_at:"2026-12-29T11:00:00Z",priority:false,booster_id:null};
  const receipts=[{...order,id:"one",order_number:"CV-12345678"},{...order,id:"two",order_number:"CV-22222222"}];
  api.receipts.mockReturnValueOnce(receipts).mockReturnValueOnce(receipts);
  localStorage.setItem("cv-inbox-read:orders:other",JSON.stringify({one:new Date().toISOString()}));
  const page=mount(<Admin/>,"/admin#orders");
  const table=within(await screen.findByRole("table",{name:"All orders"}));
  expect(table.getAllByText("New")).toHaveLength(2);
  const visibility=vi.spyOn(document,"visibilityState","get").mockReturnValue("hidden");
  renderHook(()=>useMarkAdminOrderViewed("one"));
  fireEvent(window,new Event("storage"));
  expect(table.getAllByText("New")).toHaveLength(2);
  visibility.mockReturnValue("visible");
  fireEvent(document,new Event("visibilitychange"));
  fireEvent(window,new Event("storage"));
  expect(table.getByText("New").closest("tr")).toHaveTextContent("CV-22222222");
  expect(table.getByText("CV-12345678").closest("tr")).not.toHaveClass("order-unseen");
  page.unmount();
  mount(<Admin/>,"/admin#orders");
  expect(within(await screen.findByRole("table",{name:"All orders"})).getByText("New").closest("tr")).toHaveTextContent("CV-22222222");
});

it("requires a region before approving and sends just the selected regions",async()=>{
  mount(<Admin/>);
  const approve=await screen.findByRole("button",{name:"Approve"});
  expect(approve).toBeDisabled();
  const group=within(screen.getByRole("group",{name:/Test booster/}));
  fireEvent.click(group.getByRole("button",{name:"NA"}));
  fireEvent.click(approve);
  await waitFor(()=>expect(api.rpc).toHaveBeenCalledWith("approve_booster_for_regions",{_application_id:"pending",_regions:["NA"]}));
});

it("can pause claims for an existing booster without revoking verification",async()=>{
  mount(<Admin/>);
  const group=within(await screen.findByRole("group",{name:/Leo/}));
  const eu=group.getByRole("button",{name:"EU",pressed:true});
  fireEvent.click(eu);
  await waitFor(()=>expect(eu).toHaveAttribute("aria-pressed","false"));
  expect(api.rpc).toHaveBeenCalledWith("set_booster_region",{_user_id:"booster1",_region:"EU",_enabled:false});
});

it("distinguishes cancelling a rejection from submitting a blank reason",async()=>{
  mount(<Admin/>);
  const prompt=vi.spyOn(window,"prompt").mockReturnValueOnce(null).mockReturnValueOnce("");
  const reject=await screen.findByRole("button",{name:"Reject"});
  fireEvent.click(reject);
  expect(prompt).toHaveBeenCalledOnce();
  expect(api.rpc).not.toHaveBeenCalled();
  fireEvent.click(reject);
  await waitFor(()=>expect(api.rpc).toHaveBeenCalledWith("reject_booster_application",{_application_id:"pending",_note:""}));
});

it("switches admin sections without giving staff access controls to non-owners",async()=>{
  mount(<Admin/>);
  expect(await screen.findByText("Test booster")).toBeVisible();
  expect(screen.queryByRole("link",{name:"Staff access"})).toBeNull();
  fireEvent.click(screen.getByRole("link",{name:"Account listings"}));
  expect(await screen.findByText("Editor")).toBeVisible();
  expect(screen.queryByText("Test booster")).toBeNull();
  fireEvent.click(screen.getByRole("link",{name:"Payments"}));
  expect(screen.getByText("Editor")).not.toBeVisible();
  expect(screen.getByText("Payment review")).toBeVisible();
  fireEvent.click(screen.getByRole("link",{name:"Chat review"}));
  expect(await screen.findByText("No chats need review.")).toBeVisible();
});

it("switches tracked orders with the correct booster, progress, ETA and order link",async()=>{
  const orders=[
    {id:"a",order_number:"CV-1",game:"cs2",booster_id:"coach",status:"in_progress",progress_pct:60,total_price:50,eta_at:"2020-01-02T09:00:00Z"},
    {id:"b",order_number:"CV-2",game:"valorant",booster_id:null,status:"paid",progress_pct:0,total_price:15},
  ] as OrderRow[];
  api.profile.mockResolvedValue({data:{id:"profile",display_name:"Leo"},error:null});
  mount(<OrderTracker orders={orders} search="?game=cs2"/>);
  expect(await screen.findByRole("link",{name:"Leo"})).toHaveAttribute("href","/boosters/profile");
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow","60");
  expect(document.querySelector("time")).toHaveAttribute("dateTime",orders[0].eta_at);
  fireEvent.change(screen.getByRole("combobox"),{target:{value:"b"}});
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow","0");
  expect(screen.getByText("No estimate yet")).toBeVisible();
  expect(screen.getByRole("link")).toHaveAttribute("href","/orders/b");
});

it("does not display zero earnings when a payout request fails",async()=>{
  api.earnings.mockResolvedValueOnce({error:true}).mockResolvedValueOnce({data:[]});
  mount(<BoosterEarnings/>);
  expect(await screen.findByRole("alert")).toBeVisible();
  expect(screen.queryByText(/0\.00/)).toBeNull();
  fireEvent.click(screen.getByRole("button",{name:"Try again"}));
  await waitFor(()=>expect(screen.queryByRole("alert")).toBeNull());
  expect(api.earnings).toHaveBeenCalledTimes(2);
});
