import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const api = vi.hoisted(() => ({ access:true, listeners:new Map<string,(payload:unknown)=>void>(), messages: [] as object[], typing:vi.fn(), send: vi.fn(), toast: vi.fn(), user: {id:"alice"}, orderId:"order-a",status:"paid",selection:"" }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({user:api.user,isAdmin:api.user.id==="admin",isBooster:api.user.id==="booster"}) }));
vi.mock("@/components/sections/Header", () => ({Header:()=>null}));
vi.mock("@/components/OrderAttachments", () => ({OrderAttachments:()=>null}));
vi.mock("@/components/OrderProgress", () => ({OrderProgress:()=>null}));
vi.mock("@/components/OrderTimeline", () => ({OrderTimeline:()=>null}));
vi.mock("@/components/ReviewForm", () => ({ReviewForm:()=>null}));
vi.mock("@/hooks/use-toast", () => ({useToast:()=>({toast:api.toast})}));
vi.mock("@/integrations/supabase/client", () => ({supabase:{
 rpc:(name:string,args:unknown)=>name==="set_order_typing"?api.typing(args):api.send(name,args),
 from:(table:string)=>{
   const query={select:()=>query,eq:()=>query,abortSignal:()=>query,order:async()=>({data:api.messages,error:null}),
     maybeSingle:async()=>({data:table==="order_messages"?api.messages[1]:api.access?fixtureOrder():null,error:null}),
     insert:api.send};
   return query;
 },
 channel:()=>{const c={on:(_event:string,filter:{table?:string},listener:(payload:unknown)=>void)=>{if(filter.table)api.listeners.set(filter.table,listener);return c;},subscribe:()=>c};return c;},removeChannel:vi.fn(),
}}));
import OrderDetail from "@/pages/OrderDetail";
import {LocaleProvider} from "@/i18n/LocaleContext";
function fixtureOrder(){
 const staff=api.user.id==="booster";
 return {id:api.orderId,user_id:staff?"alice":api.user.id,booster_id:staff?"booster":null,
   status:api.status,checkout_selection:api.selection,updated_at:"2026-12-05",created_at:"2026-12-05",
   order_number:"CV-001",game:"cs2",mode:staff?"solo":"duo",region:"EU",from_rank:"Silver I",
   to_rank:"Gold Nova I",add_ons:[],total_price:10};
}
function mount(){return render(<LocaleProvider><MemoryRouter initialEntries={[{pathname:"/orders/"+api.orderId,state:{dashboardSearch:"game=cs2&status=paid"}}]}><Routes><Route path="/orders/:id" element={<OrderDetail/>}/><Route path="/dashboard" element={<p>Dashboard</p>}/></Routes></MemoryRouter></LocaleProvider>);}
const input=()=>screen.findByRole("textbox",{name:"Order chat"});
beforeEach(()=>{vi.clearAllMocks();sessionStorage.clear();localStorage.clear();api.user={id:"alice"};api.orderId="order-a";api.status="paid";api.selection="";api.messages=[];api.access=true;});
afterEach(()=>{cleanup();vi.restoreAllMocks();});

async function openBoosterRoom(){
  api.user={id:"booster"};
  api.status="in_progress";
  api.send.mockResolvedValueOnce({data:true,error:null});
  mount();
  return screen.findByRole("button",{name:"Reveal credentials"});
}
const credentials={data:[{account_username:"Fixture login",account_password:"synthetic"}],error:null};

it.each(["completed","cancelled","refunded"])("removes a revealed login on %s and keeps it hidden on reopening",async status=>{
  const reveal=await openBoosterRoom();
  api.send.mockResolvedValueOnce(credentials);
  fireEvent.click(reveal);
  expect(await screen.findByText("Fixture login")).toBeVisible();
  const update=(status:string)=>act(()=>api.listeners.get("orders")!({new:{...fixtureOrder(),status}}));
  update(status);
  expect(screen.queryByText("Fixture login")).toBeNull();
  expect(screen.queryByText("Reveal credentials")).toBeNull();
  update("in_progress");
  expect(screen.getByText("Reveal credentials")).toBeVisible();
  expect(screen.queryByText("Fixture login")).toBeNull();
});

it("discards a late reveal when the phone backgrounds the page",async()=>{
  const reveal=await openBoosterRoom();
  let resolve!: (value:typeof credentials)=>void;
  api.send.mockReturnValueOnce(new Promise(done=>{resolve=done;}));
  fireEvent.click(reveal);
  fireEvent(window,new Event("pagehide"));
  await act(async()=>resolve(credentials));
  expect(screen.queryByText("Fixture login")).toBeNull();
  expect(screen.getByText("Reveal credentials")).toBeEnabled();
});

it("drops the room when a focus check no longer returns the order",async()=>{
  const reveal=await openBoosterRoom();
  api.send.mockResolvedValueOnce(credentials);
  fireEvent.click(reveal);
  expect(await screen.findByText("Fixture login")).toBeVisible();
  api.access=false;
  fireEvent(window,new Event("focus"));
  expect(await screen.findByText("Dashboard")).toBeVisible();
  expect(screen.queryByText("Fixture login")).toBeNull();
  expect(screen.queryByRole("log")).toBeNull();
});

it("rechecks a visible booster room even without a realtime event",async()=>{
  const timer=vi.spyOn(window,"setInterval");
  await openBoosterRoom();
  const tick=timer.mock.calls.find(([,delay])=>delay===30000)?.[0];
  if(typeof tick!=="function") throw Error("Missing access recheck");
  api.access=false;
  await act(async()=>{ await tick(); });
  expect(screen.getByText("Dashboard")).toBeVisible();
});

it("marks a loaded direct order link viewed for the administrator only",async()=>{
 const customer=mount();
 await input();
 expect(localStorage.getItem("cv-inbox-read:orders:alice")).toBeNull();
 customer.unmount();
 api.user={id:"admin"};
 mount();
 expect(localStorage.getItem("cv-inbox-read:orders:admin")).toBeNull();
 await waitFor(()=>expect(JSON.parse(localStorage.getItem("cv-inbox-read:orders:admin")??"{}")).toHaveProperty("order-a"));
});
it("shows who has access and supports multiline drafts with Enter to send",async()=>{
 api.messages=[{id:"first",sender_id:"alice",sender_role:"customer",message:"Hello",created_at:"2026-12-01T10:00:00Z"}];
 api.send.mockResolvedValue({data:"sent",error:null});
 mount();
 const box=await input();
 expect(screen.getByText("Customer and admins")).toBeVisible();
 expect(screen.getByText("You · Customer")).toBeVisible();
 expect(screen.queryByText(/assigned booster can read earlier messages/)).toBeNull();
 fireEvent.click(screen.getByRole("button",{name:"Chat rules"}));
 expect(await screen.findByText(/assigned booster can read earlier messages/)).toBeVisible();
 fireEvent.click(screen.getByRole("button",{name:"Close"}));
 fireEvent.change(box,{target:{value:"Good morning!\nAny news?"}});
 fireEvent.keyDown(box,{key:"Enter",shiftKey:true});
 expect(api.send).not.toHaveBeenCalled();
 fireEvent.keyDown(box,{key:"Enter"});
 await waitFor(()=>expect(api.send).toHaveBeenCalledWith("send_order_message",{_order_id:"order-a",_message:"Good morning!\nAny news?"}));
 await waitFor(()=>expect(box).toHaveValue(""));
});

const welcome={id:"welcome",order_id:"order-a",sender_role:"order_welcome",sender_id:null,
  created_at:"2026-12-01T10:00:00Z",message:"Stored English fallback"};

it("shows one labeled welcome after payment even with duplicate realtime delivery",async()=>{
 api.status="pending";
 mount();await input();
 expect(screen.queryByText(/Welcome to ClutchVela/)).toBeNull();
 act(()=>api.listeners.get("orders")!({new:{...fixtureOrder(),status:"paid"}}));
 for (let i=0;i<2;i++) act(()=>api.listeners.get("order_messages")!({new:welcome}));
 expect(screen.getByText("ClutchVela · Automated message")).toBeVisible();
 expect(screen.getByText(/Welcome to ClutchVela!/)).toHaveTextContent("Select “Ask admin”");
 expect(screen.getByRole("log").querySelector("button")).toBeNull();
 expect(screen.getByRole("button",{name:"Ask admin"})).toBeVisible();
 expect(api.send).not.toHaveBeenCalled();
});

it.each([["fr","Contacter un admin"],["de","Admin fragen"],["es","Pedir ayuda"]])(
 "localizes a saved welcome and its help action in %s",async (lang,action)=>{
   localStorage.setItem("ekb.language",lang);
   api.messages=[welcome];
   mount();
   const log=await screen.findByRole("log");
   expect(log).toHaveTextContent(action);
   expect(log).not.toHaveTextContent(welcome.message);
   expect(screen.getByRole("button",{name:action})).toBeVisible();
 });

it("follows live messages unless reading older ones, and clears the typing hint",async()=>{
 mount();await input();
 const log=screen.getByRole("log");
 Object.defineProperties(log,{scrollHeight:{value:900,configurable:true},clientHeight:{value:300}});
 log.scrollTop=600;
 fireEvent.scroll(log);
 const incoming=(id:string)=>act(()=>api.listeners.get("order_messages")!({new:{id,sender_role:"booster",sender_id:"staff",message:id,created_at:"2026-12-01T10:00:00Z"}}));
 incoming("a");
 expect(log.scrollTop).toBe(900);
 log.scrollTop=10;
 fireEvent.scroll(log);
 incoming("b");
 expect(log.scrollTop).toBe(10);
 fireEvent.click(screen.getByRole("button",{name:"New messages"}));
 expect(log.scrollTop).toBe(900);
 const typing=(offset:number)=>act(()=>api.listeners.get("order_typing")!({new:{actor:"staff",sender_role:"booster",until_at:new Date(Date.now()+offset).toISOString()}}));
 typing(5000);
 expect(screen.getByText(/is typing/)).toBeVisible();
 typing(-100);
 expect(screen.queryByText(/is typing/)).toBeNull();
});
it("replies with emoji, explicitly requests an admin and restores the draft after editing",async()=>{
 const base={order_id:api.orderId,created_at:"2026-12-01T10:00:00Z",edited_at:null};
 api.messages=[{...base,id:"first",sender_id:"staff",sender_role:"booster",message:"Start now?"},
  {...base,id:"second",sender_id:"alice",sender_role:"customer",message:"Later"}];
 api.send.mockResolvedValue({data:"sent",error:null});
 mount();
 const box=await input();
 fireEvent.click(screen.getByRole("button",{name:"Chat rules"}));
 expect(await screen.findByRole("dialog",{name:"Chat rules"})).not.toHaveTextContent(/passwords/);
 fireEvent.keyDown(document,{key:"Escape"});
 await waitFor(()=>expect(screen.queryByRole("dialog")).toBeNull());
 fireEvent.click(screen.getAllByRole("button",{name:"Reply"})[0]);
 fireEvent.change(box,{target:{value:"Yes"}});
 expect(api.typing).toHaveBeenCalledWith({_active:true,_order_id:api.orderId});
 fireEvent.click(screen.getByRole("button",{name:"Add emoji"}));
 fireEvent.click(await screen.findByRole("button",{name:"👍"}));
 fireEvent.click(screen.getByRole("button",{name:"Ask admin"}));
 fireEvent.click(screen.getByRole("button",{name:"Send"}));
 await waitFor(()=>expect(box).toHaveValue(""));
 expect(api.send).toHaveBeenCalledWith("send_order_message",{_order_id:api.orderId,_message:"Yes👍",_reply_to:"first",_request_admin:true});
 fireEvent.change(box,{target:{value:"Draft"}});
 fireEvent.click(screen.getByRole("button",{name:"Edit"}));
 expect(box).toHaveValue("Later");
 fireEvent.change(box,{target:{value:"Tomorrow"}});
 fireEvent.click(screen.getByRole("button",{name:"Save"}));
 await waitFor(()=>expect(box).toHaveValue("Draft"));
 expect(api.send).toHaveBeenCalledWith("edit_order_message",{_message_id:"second",_message:"Tomorrow",_expected_edit:null});
});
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

it("keeps credential guidance for orders with a login and preserves a draft when closing rules",async()=>{
  await openBoosterRoom();
  const box=await input();
  fireEvent.change(box,{target:{value:"Good morning"}});
  fireEvent.click(screen.getByRole("button",{name:"Chat rules"}));
  expect(await screen.findByText(/passwords, codes/)).toBeVisible();
  expect(screen.queryByText(/assigned booster can read earlier messages/)).toBeNull();
  fireEvent.click(screen.getByRole("button",{name:"Close"}));
  expect(box).toHaveValue("Good morning");
});

it("explains the rules and keeps blocked text editable without retaining it in session storage", async () => {
  api.send.mockResolvedValueOnce({data:"credentials",error:null});
  mount();
  const box = await input();
  expect(screen.getByRole("link",{name:/admins can review this chat/})).toHaveAttribute("href","/privacy#order-chat");
  const rules=screen.getByRole("button",{name:"Chat rules"});
  expect(rules).toHaveAttribute("aria-expanded","false");
  fireEvent.click(rules);
  expect(await screen.findByText(/Be respectful/)).toBeVisible();
  expect(screen.getByText(/Use ClutchVela for all payments and tips/)).toBeVisible();
  fireEvent.click(screen.getByRole("button",{name:"Close"}));
  await waitFor(()=>expect(rules).toHaveAttribute("aria-expanded","false"));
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
