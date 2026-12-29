import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {MemoryRouter} from "react-router-dom";
import {afterEach,beforeEach,it,expect,vi} from "vitest";
import {NotificationCenter} from "@/components/NotificationCenter";
import {LocaleProvider} from "@/i18n/LocaleContext";
import {Inbox} from "@/hooks/useAdminAlerts";

const rpc=vi.hoisted(()=>vi.fn());
vi.mock("@/integrations/supabase/client",()=>({supabase:{rpc}}));
const keys="site backend delivery checkout webhook failed payments support contact request moderation applications overdue paid claimed completed tips reviews".split(" ");
const topics=Object.fromEntries(keys.map((key,i)=>[key,{phone:i<13,email:i<13}]));
const settings={topics,emailReady:true,checks:{site:{checked:"2026-10-10T00:00:00Z",since:"2026-10-10T00:00:00Z",failures:2}}};
const markRead=vi.fn();
const mount=()=>render(<LocaleProvider><MemoryRouter>
  <Inbox.Provider value={{rows:[{id:"one",kind:"siteDown",details:{},path:"/admin#notifications",read_at:null,created_at:"2026-10-10T00:00:00Z"}],markRead,error:false}}>
    <NotificationCenter/>
  </Inbox.Provider>
</MemoryRouter></LocaleProvider>);
beforeEach(()=>{
  localStorage.clear();
  rpc.mockImplementation(async(name:string)=>({data:name==="admin_alert_settings"?settings:null,error:null}));
});
afterEach(()=>{cleanup();vi.resetAllMocks();});

it("persists one channel at a time and keeps the previous setting when saving fails",async()=>{
  mount();
  const phone=await screen.findByRole("switch",{name:"New paid orders · Phone"});
  expect(phone).not.toBeChecked();
  expect(screen.getByRole("switch",{name:"Website outages and recovery · Phone"})).toBeChecked();
  fireEvent.click(phone);
  await waitFor(()=>expect(phone).toBeChecked());
  expect(rpc).toHaveBeenCalledWith("set_admin_alert",{_topic:"paid",_channel:"phone",_enabled:true});
  expect(screen.getByRole("switch",{name:"New paid orders · Email"})).not.toBeChecked();
  rpc.mockResolvedValueOnce({error:{message:"offline"}});
  fireEvent.click(phone);
  expect(await screen.findByRole("alert")).toBeVisible();
  expect(phone).toBeChecked();
});

it("queues a test to the verified address without accepting a recipient",async()=>{
  mount();
  fireEvent.click(await screen.findByRole("button",{name:"Send test email"}));
  expect(await screen.findByText(/Test queued/)).toBeVisible();
  expect(rpc).toHaveBeenCalledWith("test_admin_alert",{_endpoint:null});
  expect(screen.queryByRole("button",{name:"Send test notification"})).toBeNull();
  expect(screen.getByRole("button",{name:"Send test Discord notification"})).toBeEnabled();
});

it("tests only this phone after confirming its subscription",async()=>{
  const endpoint="https://web.push.apple.com/fixture";
  const update=vi.fn().mockResolvedValue({});
  vi.stubGlobal("Notification",{permission:"granted"});
  vi.stubGlobal("PushManager",class {});
  vi.stubGlobal("navigator",{...navigator,serviceWorker:{getRegistration:async()=>({update,pushManager:{getSubscription:async()=>({endpoint})}})}});
  rpc.mockImplementation(async(name:string)=>({data:name==="admin_alert_settings"?settings:name==="admin_push_enabled",error:null}));
  try {
    mount();
    fireEvent.click(await screen.findByRole("button",{name:"Send test notification"}));
    expect(rpc).toHaveBeenCalledWith("test_admin_alert",{_endpoint:endpoint});
    expect(await screen.findByText(/Test queued/)).toBeVisible();
    expect(update).toHaveBeenCalled();
  } finally {vi.unstubAllGlobals();}
});

it("links alerts to the correct page and shows when an outage began",async()=>{
  mount();
  await screen.findByRole("button",{name:"Send test email"});
  fireEvent.mouseDown(screen.getByRole("tab",{name:"Recent alerts"}),{button:0});
  const link=screen.getByRole("link",{name:/two consecutive checks/});
  expect(link).toHaveAttribute("href","/admin#notifications");
  fireEvent.click(link);
  expect(markRead).toHaveBeenCalledWith("/admin#notifications","one");
  fireEvent.mouseDown(screen.getByRole("tab",{name:"Service checks"}),{button:0});
  expect(screen.getByText(/Issue since/)).toBeVisible();
});
