import {cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {MemoryRouter,useLocation} from 'react-router-dom';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
const api=vi.hoisted(()=>({user:null as null|{id:string;is_anonymous?:boolean},membership:{isMember:true,membershipTier:2,renewsAt:null,loading:false,error:false},invoke:vi.fn(),refresh:vi.fn()}));
vi.mock('@/hooks/useAuth',()=>({useAuth:()=>({user:api.user})}));
vi.mock('@/hooks/useMembership',()=>({useMembership:()=>({...api.membership,refresh:api.refresh})}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{functions:{invoke:api.invoke}}}));
vi.mock('@/components/sections/Header',()=>({Header:()=>null}));
import Membership from '@/pages/Membership';
import {LocaleProvider} from '@/i18n/LocaleContext';
function Where(){const location=useLocation();return <output data-testid="where">{location.pathname+' '+JSON.stringify(location.state)}</output>;}
function mount(){return render(<LocaleProvider><MemoryRouter><Membership/><Where/></MemoryRouter></LocaleProvider>);}
beforeEach(()=>{localStorage.clear();vi.clearAllMocks();api.user={id:'alice'};Object.assign(api.membership,{isMember:true,membershipTier:2,loading:false,error:false});api.refresh.mockResolvedValue(undefined);});afterEach(cleanup);
it('keeps discounts and future order credit separate from the retired token shop',()=>{
 api.membership.isMember=false;
 mount();
 const main=screen.getByRole('main');
 expect(main).not.toHaveTextContent(/token|reward catalog|reward requests/i);
 expect(main).toHaveTextContent('Compare a €20 order');
 expect(main).toHaveTextContent('Order discount');
 expect(main).toHaveTextContent('Order credit');
 expect(main).toHaveTextContent('6.70% back as order credit');
 expect(api.invoke).not.toHaveBeenCalled();
});
it('routes active members to management instead of offering an unsupported plan switch',()=>{
 mount();expect(screen.getAllByRole('link',{name:'Manage current membership'})).toHaveLength(2);expect(screen.getByText('Active tier ✓')).toBeInTheDocument();expect(api.invoke).not.toHaveBeenCalled();
});
it('requires confirmation, keeps a failed cancellation retryable, and closes after success',async()=>{
 api.invoke.mockRejectedValueOnce(Error('Offline'));mount();fireEvent.click(screen.getByRole('button',{name:'Cancel membership'}));const dialog=screen.getByRole('alertdialog');expect(api.invoke).not.toHaveBeenCalled();fireEvent.click(within(dialog).getByRole('button',{name:'Cancel membership'}));expect(await within(dialog).findByRole('alert')).toBeInTheDocument();expect(within(dialog).getByRole('button',{name:'Cancel membership'})).toBeEnabled();
 api.invoke.mockResolvedValueOnce({data:{},error:null});api.refresh.mockImplementation(async()=>{api.membership.isMember=false;});fireEvent.click(within(dialog).getByRole('button',{name:'Cancel membership'}));await waitFor(()=>expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());expect(api.invoke).toHaveBeenCalledTimes(2);expect(screen.getByText('All benefits have ended.')).toHaveAttribute('role','status');
});
it('releases failed subscription checkout and keeps duplicate clicks from invoking twice',async()=>{
 api.membership.isMember=false;api.invoke.mockRejectedValue(Error('Offline'));mount();const buttons=screen.getAllByRole('button').filter(button=>button.textContent?.includes('Choose'));expect(buttons).toHaveLength(3);fireEvent.click(buttons[0]);fireEvent.click(buttons[0]);expect(await screen.findByRole('alert')).toBeInTheDocument();expect(api.invoke).toHaveBeenCalledTimes(1);expect(buttons[0]).toBeEnabled();
});
it('takes guest membership buyers to sign-in with a return destination',()=>{
 api.user={id:'guest',is_anonymous:true};api.membership.isMember=false;mount();const button=screen.getAllByRole('button').find(button=>button.textContent?.includes('Choose'))!;fireEvent.click(button);expect(screen.getByTestId('where')).toHaveTextContent('/auth');expect(screen.getByTestId('where')).toHaveTextContent('/membership');expect(api.invoke).not.toHaveBeenCalled();
});
