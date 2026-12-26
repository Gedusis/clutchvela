import {act,cleanup,fireEvent,render,screen} from '@testing-library/react';
import {useState} from 'react';
import {MemoryRouter} from 'react-router-dom';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
const api=vi.hoisted(()=>({user:null as null|{id:string;is_anonymous:boolean},notifications:vi.fn()}));
vi.mock('@/hooks/useAuth',()=>({useAuth:()=>({user:api.user})}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{from:()=>{const query={select:()=>query,eq:()=>query,order:()=>query,limit:api.notifications};return query;},channel:()=>{const channel={on:()=>channel,subscribe:()=>channel};return channel;},removeChannel:vi.fn()}}));
import {NotificationInbox,NotificationProvider} from '@/components/NotificationInbox';
import {LocaleProvider} from '@/i18n/LocaleContext';
function Draft(){const [value,setValue]=useState('');return <input aria-label="In-flight checkout" value={value} onChange={event=>setValue(event.target.value)}/>;}
const tree=()=><LocaleProvider><NotificationProvider><Draft/></NotificationProvider></LocaleProvider>;
beforeEach(()=>{localStorage.clear();api.user=null;api.notifications.mockResolvedValue({data:[],error:null});});afterEach(cleanup);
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
