import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
const api=vi.hoisted(()=>({invoke:vi.fn()}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{functions:{invoke:api.invoke}}}));
vi.mock('@/hooks/useAuth',()=>({useAuth:()=>({user:{id:'guest',is_anonymous:true},loading:false})}));
vi.mock('@/hooks/useMembership',()=>({useMembership:()=>({isMember:false,membershipTier:null,creditBalance:0,priorityRemaining:0,loading:false,error:null,refresh:vi.fn()})}));
vi.mock('@/hooks/useCheckoutFriendCode',()=>({useCheckoutFriendCode:()=>({code:'',setCode:vi.fn(),status:null,checking:false,error:null,apply:vi.fn()})}));
vi.mock('@/hooks/use-toast',()=>({useToast:()=>({toast:vi.fn()})}));
vi.mock('@/components/sections/Header',()=>({Header:()=>null}));
vi.mock('@/components/BoostersOnline',()=>({useBoostersOnline:()=>null}));
vi.mock('@/components/MembershipUpsell',()=>({MembershipUpsell:()=>null}));
import Checkout from '@/pages/Checkout';
import {saveCheckoutDetails} from '@/lib/checkoutDetails';
import {formatOrderTotal} from '@/lib/orderHelpers';
import {LocaleProvider,translate,useLocale} from '@/i18n/LocaleContext';
function Languages(){const {setLanguage}=useLocale();return <>{(['en','fr','de','es'] as const).map(lang=><button key={lang} onClick={()=>setLanguage(lang)}>{lang}</button>)}</>}
beforeEach(()=>{localStorage.clear();sessionStorage.clear();vi.clearAllMocks()});afterEach(cleanup);
it.each([["USD","USD","16.20"],["CAD","CAD","22.20"],["GBP","EUR","15.00"]])("shows the amount Stripe will charge for %s", (choice,code,amount)=>{
 localStorage.setItem("ekb.currency",choice);
 const {container}=render(<LocaleProvider><MemoryRouter initialEntries={['/checkout?game=cs2&service=coaching&plan=single&focus=analysis&region=NA']}><Checkout/></MemoryRouter></LocaleProvider>);
 expect(screen.getByRole("combobox",{name:"Payment currency"})).toHaveTextContent(code);
 expect(screen.getByText(/Stripe will charge/)).toHaveTextContent(amount+" in "+code);
 expect(screen.getByRole("button",{name:/Pay with Stripe/})).toHaveTextContent(amount);
 expect(container.textContent).toContain("PayPal");
 expect(Boolean(screen.queryByText(translate("payment.stablecoin")))).toBe(code==="USD");
 expect(container.querySelector('a[href*="discord.gg"]')).toBeNull();
});
it("keeps historical receipts in their original currency",()=>{
 expect(formatOrderTotal({payment_currency:"cad",payment_cents:1480,total_price:10},"en")).toMatch(/CAD\s*14\.80/);
 expect(formatOrderTotal({payment_currency:"eur",payment_cents:null,total_price:10},"en")).toContain("€10.00");
});
it.each(['valorant','cs2'])('keeps entered %s checkout details and correct placement copy through all language switches',game=>{
 const {container}=render(<LocaleProvider><MemoryRouter initialEntries={['/checkout?game='+game+'&service=placement&region=EU&mode=solo']}><Languages/><Checkout/></MemoryRouter></LocaleProvider>);
 const email=screen.getByLabelText(translate('checkout.contactEmail'));
 const discord=screen.getByLabelText(translate('checkout.discordHandle'));
 const notes=screen.getByLabelText(translate('checkout.notesLabel'));
 const country=screen.getByRole('combobox',{name:translate('checkoutLabels.country')});
 fireEvent.change(email,{target:{value:'player@example.invalid'}});fireEvent.change(discord,{target:{value:'player.test'}});fireEvent.change(notes,{target:{value:'ą č ę ė į š ų ū ž — session notes'}});
 for(const lang of ['fr','de','es','en'] as const){
  fireEvent.click(screen.getByRole('button',{name:lang}));expect(email).toHaveValue('player@example.invalid');expect(discord).toHaveValue('player.test');expect(notes).toHaveValue('ą č ę ė į š ų ū ž — session notes');expect(country).toHaveTextContent(translate('checkoutLabels.chooseCountry',lang));
  const summary=within(container.querySelector('aside')!);expect(summary.getAllByText(translate(game==='cs2'?'calculator.service.premierPlacements':'calculator.service.placementGames',lang),{exact:false}).length).toBeGreaterThan(0);
  expect(screen.getByLabelText(translate('checkout.contactEmail',lang))).toBe(email);
  const details=screen.getByText(translate('payment.secureCardPaymentTitle',lang)).closest('details')!;expect(details).toBeTruthy();expect(details).not.toHaveAttribute('open');
 }
 expect(api.invoke).not.toHaveBeenCalled();
});

it('requires a billing country before sending a guest order and focuses the missing field',()=>{
 const {container}=render(<LocaleProvider><MemoryRouter initialEntries={['/checkout?game=valorant&from=0&to=6']}><Languages/><Checkout/></MemoryRouter></LocaleProvider>);
 const country=screen.getByRole('combobox',{name:translate('checkoutLabels.country')});
 expect(country).toHaveTextContent(translate('checkoutLabels.chooseCountry'));
 fireEvent.change(screen.getByLabelText(translate('checkout.contactEmail')),{target:{value:'buyer@example.com'}});
 fireEvent.submit(container.querySelector('form')!);
 expect(country).toHaveFocus();
 expect(country).toHaveAttribute('aria-invalid','true');
 expect(country).toHaveAccessibleDescription(translate('checkoutFeedback.country'));
 fireEvent.click(screen.getByRole('button',{name:'fr'}));
 expect(country).toHaveAccessibleDescription(translate('checkoutFeedback.country','fr'));
 expect(country).toHaveTextContent(translate('checkoutLabels.chooseCountry','fr'));
 expect(api.invoke).not.toHaveBeenCalled();
});

it('shows one editable Solo quote, restores a chosen country and keeps credentials optional',()=>{
 saveCheckoutDetails('guest',{country:'Canada',email:'buyer@example.com',discord:''});
 const {container}=render(<LocaleProvider><MemoryRouter initialEntries={['/checkout?game=valorant&from=0&to=6']}><Checkout/></MemoryRouter></LocaleProvider>);
 expect(screen.getByRole('combobox',{name:translate('checkoutLabels.country')})).toHaveTextContent('Canada');
 expect(container.querySelectorAll('.checkout-total')).toHaveLength(1);
 expect(container.querySelector('.checkout-total')).toHaveTextContent('13.70');
 expect(screen.getByRole('link',{name:translate('polish.edit')})).toHaveAttribute('href',expect.stringContaining('/configure?'));
 const toggle=screen.getByRole('button',{name:translate('boostSummary.breakdown')});
 expect(toggle).toHaveAttribute('aria-expanded','false');
 fireEvent.click(toggle);
 expect(toggle).toHaveAttribute('aria-expanded','true');
 expect(container.querySelector('#accPass')?.closest('details')).not.toHaveAttribute('open');
 expect(screen.getByText(translate('journey.risk'))).toHaveAttribute('href','/disclaimer');
 expect(container).not.toHaveTextContent(/100% safe|send these later via Discord/i);
 expect(api.invoke).not.toHaveBeenCalled();
});

it('reviews the FACEIT plan and feedback without collecting a game login',()=>{
 const {container}=render(<LocaleProvider><MemoryRouter initialEntries={['/checkout?game=cs2&service=faceit&focus=sense&plan=weekly&region=NA&addons=voice,written']}><Checkout/></MemoryRouter></LocaleProvider>);
 expect(container.textContent).toContain('FACEIT coaching');
 expect(container.textContent).toContain('Weekly · 3 × 60 min');
 expect(container.textContent).toContain('Voice-call analysis · Additional written analysis');
 expect(container.querySelector('#accUser,#accPass,input[type=password]')).toBeNull();
 expect(container.querySelector('a[href^="/coaching?"]')?.getAttribute('href')).toContain('plan=weekly');
});
