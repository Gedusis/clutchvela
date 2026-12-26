import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const api = vi.hoisted(() => ({ send: vi.fn(), toast: vi.fn(), user: {id:"alice"}, orderId:"order-a",status:"paid",selection:"" }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({user:api.user,isAdmin:false,isBooster:false}) }));
vi.mock("@/components/sections/Header", () => ({Header:()=>null}));
vi.mock("@/components/OrderAttachments", () => ({OrderAttachments:()=>null}));
vi.mock("@/components/OrderProgress", () => ({OrderProgress:()=>null}));
vi.mock("@/components/OrderTimeline", () => ({OrderTimeline:()=>null}));
vi.mock("@/components/ReviewForm", () => ({ReviewForm:()=>null}));
vi.mock("@/hooks/use-toast", () => ({useToast:()=>({toast:api.toast})}));
vi.mock("@/integrations/supabase/client", () => ({supabase:{
 rpc:api.send,
 from:(table:string)=>{const query={select:()=>query,eq:()=>query,order:async()=>({data:[],error:null}),maybeSingle:async()=>({data:{id:api.orderId,user_id:api.user.id,status:api.status,checkout_selection:api.selection,updated_at:"2026-12-05",created_at:"2026-12-05",order_number:"CV-001",game:"cs2",mode:"duo",region:"EU",from_rank:"Silver I",to_rank:"Gold Nova I",add_ons:[],total_price:10},error:null}),insert:api.send};return query;},
 channel:()=>{const c={on:()=>c,subscribe:()=>c};return c;},removeChannel:vi.fn(),
}}));
import OrderDetail from "@/pages/OrderDetail";
import {LocaleProvider} from "@/i18n/LocaleContext";
function mount(){return render(<LocaleProvider><MemoryRouter initialEntries={[{pathname:"/orders/"+api.orderId,state:{dashboardSearch:"game=cs2&status=paid"}}]}><Routes><Route path="/orders/:id" element={<OrderDetail/>}/></Routes></MemoryRouter></LocaleProvider>);}
const input=()=>screen.findByRole("textbox",{name:"Order chat"});
beforeEach(()=>{vi.clearAllMocks();sessionStorage.clear();localStorage.clear();api.user={id:"alice"};api.orderId="order-a";api.status="paid";api.selection="";});
afterEach(()=>{cleanup();vi.restoreAllMocks();});
it("restores a draft after reload and separates both accounts and orders",async()=>{
 const first=mount();fireEvent.change(await input(),{target:{value:"Please start tomorrow"}});first.unmount();
 api.orderId="order-b";const second=mount();expect(await input()).toHaveValue("");second.unmount();
 api.orderId="order-a";api.user={id:"bob"};const third=mount();expect(await input()).toHaveValue("");third.unmount();
 api.user={id:"alice"};mount();expect(await input()).toHaveValue("Please start tomorrow");
 expect(screen.getByRole("link",{name:"Back to dashboard"})).toHaveAttribute("href","/dashboard?game=cs2&status=paid");
});
it("retains failed sends, preserves newly typed text, and clears only the sent draft",async()=>{
 api.send.mockRejectedValueOnce(Error("Network"));mount();const box=await input();fireEvent.change(box,{target:{value:"First message"}});fireEvent.click(screen.getByRole("button",{name:"Send"}));
 await waitFor(()=>expect(screen.getByRole("button",{name:"Send"})).toBeEnabled());expect(box).toHaveValue("First message");expect(screen.getByRole("alert")).toHaveTextContent("Could not send");
 let finish:(value:unknown)=>void=()=>{};api.send.mockReturnValue(new Promise(resolve=>{finish=resolve}));fireEvent.click(screen.getByRole("button",{name:"Send"}));fireEvent.change(box,{target:{value:"Next message"}});
 await act(async()=>finish({data:"sent",error:null}));expect(box).toHaveValue("Next message");
 api.send.mockResolvedValue({data:"sent",error:null});fireEvent.click(screen.getByRole("button",{name:"Send"}));await waitFor(()=>expect(box).toHaveValue(""));
 expect(sessionStorage.getItem('cv-order-draft:["alice","order-a"]')).toBeNull();
});
it("lets the user explicitly clear a saved draft",async()=>{
 mount();fireEvent.change(await input(),{target:{value:"Draft to discard"}});fireEvent.click(screen.getByRole("button",{name:"Clear draft"}));expect(await input()).toHaveValue("");expect(sessionStorage.getItem('cv-order-draft:["alice","order-a"]')).toBeNull();
});
it("keeps typing and sending available when session storage is denied",async()=>{
 const read=Storage.prototype.getItem,write=Storage.prototype.setItem;
 vi.spyOn(Storage.prototype,"getItem").mockImplementation(function(this:Storage,key:string){if(this===sessionStorage)throw Error("Denied");return read.call(this,key);});
 vi.spyOn(Storage.prototype,"setItem").mockImplementation(function(this:Storage,key:string,value:string){if(this===sessionStorage)throw Error("Denied");return write.call(this,key,value);});api.send.mockResolvedValue({data:"sent",error:null});mount();
 const box=await input();fireEvent.change(box,{target:{value:"Still works"}});expect(screen.queryByText("Draft saved in this tab")).not.toBeInTheDocument();fireEvent.click(screen.getByRole("button",{name:"Send"}));await waitFor(()=>expect(box).toHaveValue(""));
});

it("explains the rules and keeps blocked text editable without retaining it in session storage", async () => {
  api.send.mockResolvedValueOnce({data:"credentials",error:null});
  mount();
  const box = await input();
  expect(screen.getByRole("link",{name:/admins can review this chat/})).toHaveAttribute("href","/privacy#order-chat");
  expect(screen.getByText(/Be respectful/)).toBeVisible();
  fireEvent.change(box,{target:{value:"my password is private"}});
  expect(sessionStorage.getItem('cv-order-draft:["alice","order-a"]')).toBeNull();
  fireEvent.click(screen.getByRole("button",{name:"Send"}));
  expect(await screen.findByRole("alert")).toHaveTextContent(/Remove passwords/);
  expect(api.send).toHaveBeenCalledExactlyOnceWith("send_order_message",{_order_id:"order-a",_message:"my password is private"});
  expect(box).toHaveValue("my password is private");
  fireEvent.change(box,{target:{value:"Ready to start"}});
  expect(screen.queryByRole("alert")).toBeNull();
});

it.each([['paid','analysis',true],['in_progress','analysis',true],['pending','analysis',false],['refunded','analysis',false],['paid','aim',false]] as const)('clip prompt for %s / %s',async(status,focus,expected)=>{
 api.status=status;
 api.selection='game=cs2&service=faceit&plan=single&focus='+focus;
 mount();
 await input();
 expect(Boolean(screen.queryByText(/Share a view-only link/))).toBe(expected);
});
