import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
const api=vi.hoisted(()=>({context:vi.fn(),messages:vi.fn(),profile:vi.fn(),send:vi.fn(),toast:vi.fn(),listeners:new Map<string,(payload:unknown)=>void>()}));
const threads=['A','B'].map((name,index)=>({id:name,user_id:name,subject:'Ticket '+name,last_message_at:'2026-12-01T12:00:00Z',status:'open',ticket_type:'support',guest_name:null,guest_email:null,assigned_to:null}));
vi.mock('@/components/sections/Header',()=>({Header:()=>null}));
vi.mock('@/hooks/useAuth',()=>({useAuth:()=>({user:{id:'staff'},isAdmin:true})}));
vi.mock('@/hooks/use-toast',()=>({useToast:()=>({toast:api.toast})}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{
 rpc:api.context,
 from:(table:string)=>({select(){return this;},in:()=>Promise.resolve({data:[{user_id:'A',display_name:'Alice',email:'alice@example.invalid'},{user_id:'B',display_name:'Bob',email:'bob@example.invalid'}]}),eq(_key:string,id:string){return {order:()=>api.messages(id),maybeSingle:()=>api.profile(id)};},order(_key:string,options?:{referencedTable?:string}){return options?.referencedTable?this:Promise.resolve({data:threads});},limit(){return this;},insert:api.send}),
 channel:(name:string)=>({on(_kind:unknown,_filter:unknown,listener:(payload:unknown)=>void){api.listeners.set(name,listener);return this;},subscribe(){return this;}}),removeChannel:vi.fn(),
}}));
import AdminSupport from '@/pages/AdminSupport';
import {MemoryRouter} from 'react-router-dom';
import {LocaleProvider} from '@/i18n/LocaleContext';
const message=(id:string,text:string)=>({id,message:text,sender_id:'A',sender_role:'customer',created_at:'2026-12-01T12:00:00Z'});
beforeEach(()=>{vi.clearAllMocks();localStorage.clear();api.listeners.clear();api.context.mockResolvedValue({data:[{}]});api.messages.mockResolvedValue({data:[]});api.profile.mockResolvedValue({data:null});api.send.mockResolvedValue({error:null});Element.prototype.scrollTo=vi.fn();});
afterEach(cleanup);
it("opens the requested ticket with its owner and clearly identified order", async()=>{
 api.context.mockResolvedValue({data:[{order_id:"123",order_number:"CV-123",linked:true,summary:"CS2"}]});
 render(<LocaleProvider><MemoryRouter initialEntries={["/admin/support?ticket=B"]}><AdminSupport/></MemoryRouter></LocaleProvider>);
 expect(await screen.findByRole("link",{name:/Linked order.*CV-123/})).toHaveAttribute("href","/orders/123");
 expect(screen.getByText("bob@example.invalid")).toBeVisible();
 expect(api.context).toHaveBeenCalledWith("admin_ticket_context",{_thread_id:"B"});
 expect(screen.queryByText("alice@example.invalid")).toBeNull();
});
async function mount(){render(<LocaleProvider><MemoryRouter><AdminSupport/></MemoryRouter></LocaleProvider>);fireEvent.click(await screen.findByRole('button',{name:/^Ticket A/}));await screen.findByRole('textbox',{name:'Reply to selected ticket'});}
const reply=()=>screen.getByRole('textbox',{name:'Reply to selected ticket'});
const select=(name:string)=>fireEvent.click(screen.getByRole('button',{name:new RegExp('^Ticket '+name)}));
it('waits for a deliberate selection before opening or marking a conversation read',async()=>{
 const visible=vi.spyOn(document,'visibilityState','get').mockReturnValue('visible');
 try {
  api.messages.mockResolvedValue({data:[message('m','First customer message')]});
  render(<LocaleProvider><MemoryRouter><AdminSupport/></MemoryRouter></LocaleProvider>);
  await screen.findByRole('button',{name:/^Ticket A/});
  expect(api.messages).not.toHaveBeenCalled();
  expect(localStorage.getItem('cv-inbox-read:staff')).toBeNull();
  select('B');
  await screen.findByText('First customer message');
  await waitFor(()=>expect(JSON.parse(localStorage.getItem('cv-inbox-read:staff')!)).toEqual({B:'2026-12-01T12:00:00Z'}));
  fireEvent.click(screen.getByRole('button',{name:'All tickets'}));
  expect(screen.queryByText('First customer message')).not.toBeInTheDocument();
 } finally {visible.mockRestore();}
});
it('ignores a previous ticket snapshot and profile after switching conversations',async()=>{
 let finish!:(value:unknown)=>void;
 api.messages.mockReturnValueOnce(new Promise(resolve=>{finish=resolve;})).mockResolvedValue({data:[message('b','B message')]});
 await mount();select('B');await screen.findByText('B message');
 await act(async()=>{finish({data:[message('a','Old A message')]});});
 expect(screen.queryByText('Old A message')).not.toBeInTheDocument();expect(screen.getByRole('heading',{name:"Ticket B"})).toBeInTheDocument();
});
it('keeps unsent replies separate for each ticket',async()=>{
 await mount();fireEvent.change(reply(),{target:{value:'Reply A'}});select('B');expect(reply()).toHaveValue('');
 fireEvent.change(reply(),{target:{value:'Reply B'}});select('A');expect(reply()).toHaveValue('Reply A');select('B');expect(reply()).toHaveValue('Reply B');
});
it('inserts a reply template into the editable draft without sending or losing earlier text',async()=>{await mount();fireEvent.change(reply(),{target:{value:'Hello!'}});fireEvent.change(screen.getByLabelText('Insert reply template'),{target:{value:'coaching'}});expect((reply() as HTMLTextAreaElement).value).toContain('Hello!\n\nPlease tell us your game');expect(api.send).not.toHaveBeenCalled();select('B');select('A');expect((reply() as HTMLTextAreaElement).value).toContain('Please tell us your game');});
it('searches loaded customer email and ticket details without deleting the current draft',async()=>{
 await mount();fireEvent.change(reply(),{target:{value:'My draft'}});await waitFor(()=>expect(screen.getByLabelText('Search tickets')).toBeInTheDocument());fireEvent.change(screen.getByLabelText('Search tickets'),{target:{value:'ALICE@EXAMPLE'}});await waitFor(()=>expect(screen.queryByRole('button',{name:/^Ticket B/})).not.toBeInTheDocument());expect(screen.getByRole('button',{name:/^Ticket A/})).toBeInTheDocument();fireEvent.change(screen.getByLabelText('Search tickets'),{target:{value:'missing'}});expect(screen.getByRole('status')).toHaveTextContent('No matching tickets');fireEvent.click(screen.getByRole('button',{name:'Clear filters'}));expect(reply()).toHaveValue('My draft');
});
it('preserves a realtime message received before the initial snapshot',async()=>{
 let finish!:(value:unknown)=>void;api.messages.mockReturnValueOnce(new Promise(resolve=>{finish=resolve;}));await mount();
 act(()=>api.listeners.get('admin-support-A')!({new:message('live','Realtime message')}));
 await act(async()=>finish({data:[message('old','Earlier message')]}));expect(screen.getByText('Realtime message')).toBeInTheDocument();expect(screen.getByText('Earlier message')).toBeInTheDocument();
});
it('blocks duplicate sends and keeps another ticket draft when the first send completes',async()=>{
 let finish!:(value:unknown)=>void;api.send.mockReturnValue(new Promise(resolve=>{finish=resolve;}));await mount();fireEvent.change(reply(),{target:{value:'Reply A'}});
 const form=reply().closest('form')!;fireEvent.submit(form);fireEvent.submit(form);expect(api.send).toHaveBeenCalledTimes(1);
 select('B');fireEvent.change(reply(),{target:{value:'Reply B'}});await act(async()=>finish({error:null}));expect(reply()).toHaveValue('Reply B');select('A');expect(reply()).toHaveValue('');
});
it('retains a newer draft typed while a reply is being sent',async()=>{
 let finish!:(value:unknown)=>void;api.send.mockReturnValue(new Promise(resolve=>{finish=resolve;}));await mount();fireEvent.change(reply(),{target:{value:'First reply'}});fireEvent.submit(reply().closest('form')!);
 fireEvent.change(reply(),{target:{value:'Next reply'}});await act(async()=>finish({error:null}));expect(reply()).toHaveValue('Next reply');
});
it('retains the draft and allows retry after a rejected send',async()=>{
 api.send.mockRejectedValueOnce(Error('Offline'));await mount();fireEvent.change(reply(),{target:{value:'Retry this'}});fireEvent.submit(reply().closest('form')!);
 await waitFor(()=>expect(api.toast).toHaveBeenCalled());expect(reply()).toHaveValue('Retry this');expect(screen.getByRole('button',{name:'Send reply'})).toBeEnabled();
});
it('distinguishes a failed message lookup from an empty ticket and retries',async()=>{
 api.messages.mockRejectedValueOnce(Error('Offline'));await mount();await screen.findByRole('alert');expect(screen.queryByText('No messages yet.')).not.toBeInTheDocument();
 fireEvent.change(reply(),{target:{value:'Retained reply'}});api.messages.mockResolvedValue({data:[message('recovered','Recovered history')]});fireEvent.click(screen.getByRole('button',{name:'Try again'}));
 await screen.findByText('Recovered history');expect(reply()).toHaveValue('Retained reply');
});
it('does not mark incomplete history as read when a realtime message arrives after a failed lookup',async()=>{
 const visible=vi.spyOn(document,'visibilityState','get').mockReturnValue('visible');api.messages.mockRejectedValueOnce(Error('Offline'));await mount();await screen.findByRole('alert');act(()=>api.listeners.get('admin-support-A')!({new:message('live','Visible new message')}));expect(localStorage.getItem('cv-inbox-read:staff')).toBeNull();visible.mockRestore();
});
