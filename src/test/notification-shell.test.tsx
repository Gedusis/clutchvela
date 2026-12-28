import {act,cleanup,fireEvent,render,screen} from '@testing-library/react';
import {useState} from 'react';
import {MemoryRouter} from 'react-router-dom';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
const api=vi.hoisted(()=>({user:null as null|{id:string;is_anonymous:boolean},notifications:vi.fn(),rpc:vi.fn()}));
vi.mock('@/hooks/useAuth',()=>({useAuth:()=>({user:api.user})}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{rpc:api.rpc,from:()=>{const query={select:()=>query,eq:()=>query,order:()=>query,limit:api.notifications};return query;},channel:()=>{const channel={on:()=>channel,subscribe:()=>channel};return channel;},removeChannel:vi.fn()}}));
import {NotificationInbox,NotificationProvider} from '@/components/NotificationInbox';
import {AdminAlerts} from "@/components/AdminAlerts";
import {LocaleProvider} from '@/i18n/LocaleContext';
function Draft(){const [value,setValue]=useState('');return <input aria-label="In-flight checkout" value={value} onChange={event=>setValue(event.target.value)}/>;}
const tree=()=><LocaleProvider><NotificationProvider><Draft/></NotificationProvider></LocaleProvider>;
beforeEach(()=>{localStorage.clear();api.user=null;api.notifications.mockResolvedValue({data:[],error:null});});afterEach(cleanup);
it("only registers this device after permission and allows opting out",async()=>{
 const endpoint="https://web.push.apple.com/test";
 const unsubscribe=vi.fn();
 const sub={endpoint,unsubscribe,toJSON:()=>({keys:{auth:"secret",p256dh:"key"}})};
 const subscribe=vi.fn().mockResolvedValue(sub);
 const pushManager={subscribe,getSubscription:vi.fn().mockResolvedValueOnce(null).mockResolvedValue(sub)};
 const requestPermission=vi.fn().mockResolvedValueOnce("denied").mockResolvedValue("granted");
 vi.stubEnv("VITE_VAPID_PUBLIC_KEY","fixture");
 vi.stubGlobal("Notification",{requestPermission});
 vi.stubGlobal("PushManager",class {});
 vi.stubGlobal("navigator",{...navigator,serviceWorker:{
  getRegistration:async()=>undefined,register:vi.fn(),ready:Promise.resolve({pushManager}),
 }});
 api.rpc.mockResolvedValue({error:null});
 try{
  render(<LocaleProvider><MemoryRouter><AdminAlerts/></MemoryRouter></LocaleProvider>);
  fireEvent.click(screen.getByRole("button",{name:"Reply alerts"}));
  const enable=await screen.findByRole("button",{name:"Enable phone alerts"});
  expect(requestPermission).not.toHaveBeenCalled();
  await act(async()=>fireEvent.click(enable));
  expect(subscribe).not.toHaveBeenCalled();
  await act(async()=>fireEvent.click(enable));
  expect(api.rpc).toHaveBeenCalledWith("register_admin_push",{_endpoint:endpoint,_p256dh:"key",_auth:"secret"});
  await act(async()=>fireEvent.click(screen.getByRole("button",{name:"Disable on this device"})));
  expect(api.rpc).toHaveBeenCalledWith("remove_admin_push",{_endpoint:endpoint});
  expect(unsubscribe).toHaveBeenCalledOnce();
 }finally{vi.unstubAllEnvs();vi.unstubAllGlobals();}
});
it('opens chat alerts in admin review and rejects other unrecognized destinations',async()=>{
 api.user={id:'admin',is_anonymous:false};
 const alert={id:'alert',kind:'chatAlert',details:{number:'CV-101'},path:'/admin#moderation',created_at:'2026-12-24T11:00:00Z'};
 api.notifications.mockResolvedValueOnce({data:[alert,{...alert,id:'other',details:{number:'CV-102'},path:'https://example.invalid'}]});
 render(<LocaleProvider><MemoryRouter><NotificationProvider><NotificationInbox/></NotificationProvider></MemoryRouter></LocaleProvider>);
 expect(await screen.findByRole('link',{name:/Order CV-101 needs a chat review/})).toHaveAttribute('href','/admin#moderation');
 expect(screen.getByRole('link',{name:/Order CV-102/})).toHaveAttribute('href','/dashboard');
});
it('preserves an in-flight guest checkout when its anonymous identity is created while isolating registered accounts',async()=>{
 const view=render(tree());fireEvent.change(screen.getByLabelText('In-flight checkout'),{target:{value:'Guest payment in progress'}});
 api.user={id:'anonymous',is_anonymous:true};await act(async()=>view.rerender(tree()));expect(screen.getByLabelText('In-flight checkout')).toHaveValue('Guest payment in progress');
 api.user={id:'alice',is_anonymous:false};await act(async()=>view.rerender(tree()));expect(screen.getByLabelText('In-flight checkout')).toHaveValue('');fireEvent.change(screen.getByLabelText('In-flight checkout'),{target:{value:'Alice only'}});
 api.user={id:'bob',is_anonymous:false};await act(async()=>view.rerender(tree()));expect(screen.getByLabelText('In-flight checkout')).toHaveValue('');
});
