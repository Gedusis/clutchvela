import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/i18n/LocaleContext";
import { BoosterAlerts } from "@/components/BoosterAlerts";
import { NotificationProvider } from "@/components/NotificationInbox";
import { completeDiscord } from "@/lib/boosterDiscord";

const api=vi.hoisted(()=>({rpc:vi.fn(),invoke:vi.fn(),toast:Object.assign(vi.fn(),{dismiss:vi.fn()}),
 user:{id:"booster"},events:{} as Record<string,(event:unknown)=>void>}));
vi.mock("sonner",()=>({toast:api.toast}));
vi.mock("@/hooks/useAuth",()=>({useAuth:()=>({user:api.user})}));
vi.mock("@/integrations/supabase/client",()=>({supabase:{
  rpc:api.rpc,functions:{invoke:api.invoke},removeChannel:vi.fn(),
  from:()=>{const q={select:()=>q,eq:()=>q,order:()=>q,limit:()=>Promise.resolve({data:[]})};return q;},
  channel:()=>({on(type:string,options:{event:string},fn:(event:unknown)=>void){
    if(type==="postgres_changes") api.events[options.event]=fn;
    return this;
  },subscribe(){return this;}}),
}}));
const mount=()=>render(<MemoryRouter initialEntries={["/boosters"]}><LocaleProvider>
  <NotificationProvider><BoosterAlerts userId="booster"/></NotificationProvider>
</LocaleProvider></MemoryRouter>);
beforeEach(()=>{
  let prefs={quiet:false,web:true,offers:true,messages:true,deadlines:true,discord:false,linked:false};
  api.invoke.mockResolvedValue({data:{configured:false}});
  api.rpc.mockImplementation(async(name,args)=>{
    if(name==="set_booster_alert") prefs={...prefs,[args._key]:args._enabled};
    return {data:prefs};
  });
});
afterEach(()=>{cleanup();vi.clearAllMocks();sessionStorage.clear();});
it("saves quiet mode and makes missing Discord setup clear",async()=>{
  mount();
  fireEvent.click(screen.getByRole("button",{name:"Booster alerts"}));
  const quiet=await screen.findByRole("switch",{name:"Do not disturb"});
  fireEvent.click(quiet);
  expect(await screen.findByText(/All booster alerts are paused/)).toBeVisible();
  expect(api.rpc).toHaveBeenCalledWith("set_booster_alert",{_key:"quiet",_enabled:true});
  expect(screen.getByText(/awaiting bot setup/)).toBeVisible();
  expect(screen.queryByRole("button",{name:"Connect Discord"})).toBeNull();
});
it("shows a real-time popup once and replaces a claimed offer without a duplicate",async()=>{
  mount();
  const offer={id:"test",kind:"boostAvailable",details:{game:"CS2",region:"EU",number:"CV-123"},
    created_at:new Date().toISOString(),read_at:null,path:"/boosters#offer-11111111-2222-3333-4444-555555555555"};
  await act(async()=>{api.events.INSERT({new:offer});api.events.INSERT({new:offer});});
  expect(api.toast).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole("button",{name:/Booster alerts/}));
  expect(await screen.findByRole("link",{name:/New CS2 order/})).toHaveAttribute("href",offer.path);
  await act(async()=>api.events.UPDATE({new:{...offer,kind:"boostTaken",read_at:offer.created_at,path:"/boosters#queue-title"}}));
  await waitFor(()=>expect(screen.getByRole("link",{name:/was claimed/})).toBeVisible());
  expect(screen.queryByText(/New CS2 order/)).toBeNull();
  expect(api.toast.dismiss).toHaveBeenCalledWith(offer.id);
});
it("binds the OAuth callback to the initiating booster, state and expiry and consumes it once",async()=>{
  const params=new URLSearchParams("state=valid&code=grant");
  const save=(uid:string,state:string,expires:number)=>sessionStorage.setItem("cv-booster-link",JSON.stringify({uid,state,expires,verifier:"verifier"}));
  save("other","valid",Date.now()+10000);
  await expect(completeDiscord(params,"booster")).rejects.toThrow();
  save("booster","wrong",Date.now()+10000);
  await expect(completeDiscord(params,"booster")).rejects.toThrow();
  save("booster","valid",0);
  await expect(completeDiscord(params,"booster")).rejects.toThrow();
  expect(api.invoke).not.toHaveBeenCalled();
  save("booster","valid",Date.now()+10000);
  api.invoke.mockResolvedValue({data:{linked:true}});
  await completeDiscord(params,"booster");
  expect(api.invoke).toHaveBeenCalledWith("booster-discord",{body:{action:"connect",code:"grant",verifier:"verifier"}});
  await expect(completeDiscord(params,"booster")).rejects.toThrow();
});
