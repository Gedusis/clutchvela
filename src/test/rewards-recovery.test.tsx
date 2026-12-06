import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
const api=vi.hoisted(()=>({user:{id:'alice'},balance:{tokenBalance:1000,loading:false,error:false},load:vi.fn(),redeem:vi.fn(),refresh:vi.fn(),toast:vi.fn()}));
vi.mock('@/hooks/useAuth',()=>({useAuth:()=>({user:api.user})}));
vi.mock('@/hooks/useMembership',()=>({useMembership:()=>({...api.balance,refresh:api.refresh})}));
vi.mock('@/hooks/use-toast',()=>({useToast:()=>({toast:api.toast})}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{rpc:api.redeem,from:()=>{const builder={select:()=>builder,eq:()=>builder,order:()=>builder,limit:()=>builder,abortSignal:()=>api.load()};return builder;}}}));
import {EkbShop} from '@/components/EkbShop';
import {LocaleProvider} from '@/i18n/LocaleContext';
const mount=()=>render(<LocaleProvider><EkbShop/></LocaleProvider>);
beforeEach(()=>{localStorage.clear();vi.clearAllMocks();api.user={id:'alice'};Object.assign(api.balance,{tokenBalance:1000,loading:false,error:false});api.load.mockResolvedValue({data:[],error:null});api.refresh.mockResolvedValue(undefined);});afterEach(cleanup);
it('does not present a failed reward history lookup as an empty history',async()=>{
 api.load.mockResolvedValueOnce({data:null,error:{message:'Offline'}});mount();expect(await screen.findByRole('alert')).toBeInTheDocument();expect(screen.queryByText('No reward requests yet.')).not.toBeInTheDocument();fireEvent.click(screen.getByRole('button',{name:'Try again'}));expect(await screen.findByText('No reward requests yet.')).toBeInTheDocument();expect(api.redeem).not.toHaveBeenCalled();
});
it('labels delivery fields and locks duplicate reward requests until a failed submission settles',async()=>{
 let reject!:(error:Error)=>void;api.redeem.mockReturnValue(new Promise((_resolve,rejectValue)=>{reject=rejectValue;}));mount();await screen.findByText('No reward requests yet.');fireEvent.click(screen.getAllByRole('button',{name:'Get this reward'})[0]);
 const field=screen.getByRole('textbox',{name:/Discord/});fireEvent.change(field,{target:{value:'my.discord'}});for(const input of screen.getAllByRole('textbox'))if(!(input as HTMLInputElement).value)fireEvent.change(input,{target:{value:'delivery@example.invalid'}});
 const confirm=screen.getByRole('button',{name:/Confirm —/});fireEvent.click(confirm);fireEvent.click(confirm);expect(api.redeem).toHaveBeenCalledTimes(1);expect(confirm).toBeDisabled();await act(async()=>reject(Error('Offline')));await waitFor(()=>expect(confirm).toBeEnabled());expect(field).toHaveValue('my.discord');
});
it('does not show a numeric zero balance when the balance lookup failed',async()=>{
 api.balance.error=true;api.balance.tokenBalance=0;mount();await screen.findByText('No reward requests yet.');expect(screen.getByText('—')).toBeInTheDocument();expect(screen.queryByText('0')).not.toBeInTheDocument();expect(screen.queryByRole('button',{name:'Get this reward'})).not.toBeInTheDocument();
});
