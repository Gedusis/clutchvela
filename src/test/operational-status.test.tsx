import {act,cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
const api=vi.hoisted(()=>({invoke:vi.fn()}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{functions:{invoke:api.invoke}}}));
import {OperationalStatus} from '@/components/OperationalStatus';
import {LocaleProvider} from '@/i18n/LocaleContext';
import {operationalConfiguration} from '../../supabase/functions/_shared/operational';
const data={backend:true,payments:'test',webhook:true,email:false,checkedAt:'2026-12-06T14:00:00Z'};
beforeEach(()=>{localStorage.clear();vi.clearAllMocks();api.invoke.mockResolvedValue({data,error:null});});afterEach(cleanup);
const mount=()=>render(<LocaleProvider><OperationalStatus/></LocaleProvider>);
it('returns only safe configuration flags and rejects a non-HTTPS email site',()=>{
 const env:Record<string,string>={STRIPE_SECRET_KEY:'sk_test_fixture',STRIPE_WEBHOOK_SECRET:'whsec_fixture',RESEND_API_KEY:'fixture-mail-secret',EMAIL_FROM:'private@example.invalid',SITE_URL:'http://localhost'};
 const result=operationalConfiguration(name=>env[name]);expect(result).toEqual({payments:'test',webhook:true,email:false});expect(JSON.stringify(result)).not.toMatch(/fixture|private/);expect(operationalConfiguration(()=>undefined)).toEqual({payments:'missing',webhook:false,email:false});env.SITE_URL='https://clutchvela.com';expect(operationalConfiguration(name=>env[name]).email).toBe(true);
});
it('shows actual configuration without claiming that email delivery works',async()=>{
 mount();expect(await screen.findByText('Test mode')).toBeInTheDocument();expect(screen.getByText('Not configured')).toBeInTheDocument();expect(screen.getByText(/do not prove successful payment/)).toBeInTheDocument();
});
it('recovers after a rejected diagnostic request and rejects malformed results',async()=>{
 api.invoke.mockRejectedValueOnce(Error('Offline'));mount();await screen.findByRole('alert');fireEvent.click(screen.getByRole('button',{name:'Run checks'}));await screen.findByText('Test mode');api.invoke.mockResolvedValueOnce({data:{...data,payments:'secret'},error:null});fireEvent.click(screen.getByRole('button',{name:'Run checks'}));await screen.findByRole('alert');expect(screen.queryByText('secret')).not.toBeInTheDocument();
});
it('aborts the diagnostic request on unmount',async()=>{
 let signal:AbortSignal|undefined;api.invoke.mockImplementation((_name:string,options:{signal:AbortSignal})=>{signal=options.signal;return new Promise(()=>{});});const view=mount();view.unmount();expect(signal?.aborted).toBe(true);
});

it("does not report live checkout while activation is missing or tied to a different project",async()=>{
 const env:Record<string,string>={STRIPE_SECRET_KEY:"rk_live_fixture",STRIPE_WEBHOOK_SECRET:"whsec_fixture",SITE_URL:"https://clutchvela.com",SUPABASE_URL:"https://abcdefghijklmnopqrst.supabase.co"};
 const read=()=>operationalConfiguration(key=>env[key]);
 expect(read().payments).toBe("paused");
 api.invoke.mockResolvedValueOnce({data:{...data,...read()},error:null});
 mount();
 expect(await screen.findByText("Live checkout paused")).toBeInTheDocument();
 env.STRIPE_LIVE_PROJECT_REF="abcdefghijklmnopqrsx";
 expect(read().payments).toBe("paused");
 env.STRIPE_LIVE_PROJECT_REF="abcdefghijklmnopqrst";
 expect(read().payments).toBe("live");
 env.STRIPE_WEBHOOK_SECRET="";
 expect(read().payments).toBe("paused");
});
