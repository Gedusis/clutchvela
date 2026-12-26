import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
const api=vi.hoisted(()=>({invoke:vi.fn(),rpc:vi.fn(),guest:true,tier:0}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{functions:{invoke:api.invoke},rpc:api.rpc}}));
vi.mock('@/hooks/useAuth',()=>({useAuth:()=>({user:{id:api.guest?'guest':'buyer',is_anonymous:api.guest},loading:false})}));
vi.mock('@/hooks/useMembership',()=>({useMembership:()=>({isMember:api.tier>0,membershipTier:api.tier||null,creditBalance:0,priorityRemaining:0,loading:false,error:null,refresh:vi.fn()})}));
vi.mock('@/hooks/use-toast',()=>({useToast:()=>({toast:vi.fn()})}));
vi.mock('@/components/sections/Header',()=>({Header:()=>null}));
vi.mock('@/components/BoostersOnline',()=>({useBoostersOnline:()=>null}));
vi.mock('@/components/MembershipUpsell',()=>({MembershipUpsell:()=>null}));
import Checkout from '@/pages/Checkout';
import {saveCheckoutDetails} from '@/lib/checkoutDetails';
import {formatOrderTotal} from '@/lib/orderHelpers';
import {LocaleProvider,translate,useLocale} from '@/i18n/LocaleContext';
function Languages(){const {setLanguage}=useLocale();return <>{(['en','fr','de','es'] as const).map(lang=><button key={lang} onClick={()=>setLanguage(lang)}>{lang}</button>)}</>}
beforeEach(()=>{localStorage.clear();sessionStorage.clear();vi.clearAllMocks();api.guest=true;api.tier=0;});afterEach(cleanup);
it.each([0,1,2])("shows a single 10% saving and preserves an equally good membership at tier %i",async tier=>{
 api.guest=false;api.tier=tier;
 api.rpc.mockReturnValue({abortSignal:async()=>({data:[{kind:'promo',valid:true,discount_percent:10}],error:null})});
 const {container}=render(<LocaleProvider><MemoryRouter initialEntries={['/checkout?game=cs2&service=coaching&plan=single&focus=analysis&region=NA']}><Checkout/></MemoryRouter></LocaleProvider>);
 const input=screen.getByLabelText('Promo or friend code');
 if(!tier)fireEvent.click(input.closest('details')!.querySelector('summary')!);
 expect(container).not.toHaveTextContent(/VELA2027/i);
 fireEvent.change(input,{target:{value:'vela2027'}});
 fireEvent.keyDown(input,{key:'Enter'});
 await screen.findByText(tier===2?translate('purchase.promoCovered'):/Once per account/);
 expect(container.querySelector('.checkout-total')).toHaveTextContent('€13.50');
 expect(container.querySelector('#checkout-lines')).toHaveTextContent(tier===2?translate('finish.memberDiscount'):'Promo code (−10%)');
 expect(screen.getByRole('button',{name:/Pay with Stripe/})).toHaveTextContent('13.50');
 expect(api.invoke).not.toHaveBeenCalled();
 if(!tier){
   fireEvent.click(screen.getByRole('button',{name:translate('orderGuide.plans')}));
   const dialog=screen.getByRole('dialog');
   expect(within(dialog).getByRole('link')).toHaveAttribute('href','/membership?order=1500&promo=10');
   expect(dialog).toHaveTextContent('€17.70');
   expect(dialog.querySelector('details dl')).toHaveTextContent('Order discount€1.50');
   fireEvent.click(within(dialog).getByRole('button',{name:'Return to order'}));
   fireEvent.change(input,{target:{value:''}});
   expect(container.querySelector('.checkout-total')).toHaveTextContent('€15.00');
 }
});
it("offers sign-in for a guest promo without changing the amount",async()=>{
 api.rpc.mockReturnValue({abortSignal:async()=>({data:[{kind:'promo',valid:false,reason:'signin',discount_percent:10}],error:null})});
 const {container}=render(<LocaleProvider><MemoryRouter initialEntries={['/checkout?game=cs2&service=coaching&plan=single&focus=analysis&region=NA']}><Checkout/></MemoryRouter></LocaleProvider>);
 const input=screen.getByLabelText('Promo or friend code');
 fireEvent.click(input.closest('details')!.querySelector('summary')!);
 fireEvent.change(input,{target:{value:'VELA2027'}});
 fireEvent.click(screen.getByRole('button',{name:'Apply'}));
 expect(await screen.findByRole('link',{name:translate('purchase.promoSignIn')})).toHaveAttribute('href','/auth');
 expect(container.querySelector('.checkout-total')).toHaveTextContent('€15.00');
});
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
it("explains quote conflicts without exposing internal errors and preserves notes on cancelled refresh",async()=>{
 const confirm=vi.spyOn(window,"confirm").mockReturnValue(false);
 try{
  api.invoke.mockResolvedValueOnce({data:null,error:{context:{status:409,json:async()=>({error:'internal error details'})}}});
  const {container}=render(<LocaleProvider><MemoryRouter initialEntries={['/checkout?game=valorant&from=0&to=6']}><Checkout/></MemoryRouter></LocaleProvider>);
  fireEvent.change(container.querySelector('#email')!,{target:{value:'buyer@example.invalid'}});
  fireEvent.change(container.querySelector('#country')!,{target:{value:'Canada'}});
  fireEvent.change(container.querySelector('#notes')!,{target:{value:'Keep my schedule'}});
  fireEvent.click(container.querySelector('section input[type=checkbox]')!);
  fireEvent.submit(container.querySelector('form')!);
  const retry=await screen.findByRole('button',{name:translate('checkoutFeedback.reloadQuote')});
  expect(container).not.toHaveTextContent('internal error details');
  fireEvent.click(retry);
  expect(confirm).toHaveBeenCalledWith(translate('purchase.loseDraft'));
  expect(container.querySelector('#notes')).toHaveValue('Keep my schedule');
  expect(api.invoke).toHaveBeenCalledTimes(1);
 }finally{confirm.mockRestore();}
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
 expect(container.querySelector('.checkout-total')).toHaveTextContent('23.00');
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

it('lets a buyer switch to the cheaper Gold to Diamond custom price at checkout',()=>{
 const {container}=render(<LocaleProvider><MemoryRouter initialEntries={['/checkout?game=valorant&service=rank&from=9&to=15&bundle=gold-diamond']}><Checkout/></MemoryRouter></LocaleProvider>);
 const summary=container.querySelector('aside')!;
 expect(summary.querySelector('.checkout-total')).toHaveTextContent('€51.00');
 fireEvent.click(within(summary).getByRole('button',{name:/Use custom price €50.00/}));
 expect(summary.querySelector('.checkout-total')).toHaveTextContent('€50.00');
 expect(within(summary).queryByRole('button',{name:translate('journey.switch')})).toBeNull();
});
it("keeps the order and notes when comparing memberships or switching to a bundle",()=>{
 const {container}=render(<LocaleProvider><MemoryRouter initialEntries={['/checkout?game=valorant&from=0&to=6&region=EU&mode=solo']}><Checkout/></MemoryRouter></LocaleProvider>);
 const notes=screen.getByLabelText(translate('checkout.notesLabel'));
 fireEvent.change(notes,{target:{value:'Do not persist this note'}});
 const summary=container.querySelector('aside')!;
 expect(summary).toHaveTextContent('Save €4.00');
 fireEvent.click(within(summary).getByRole('button',{name:translate('journey.switch')}));
 expect(summary.querySelector('.checkout-total')).toHaveTextContent('€19.00');
 fireEvent.click(screen.getByRole('button',{name:translate('orderGuide.plans')}));
 const comparison=screen.getByRole('dialog');
 expect(comparison).toHaveTextContent('€19.00');
 expect(comparison).toHaveTextContent('€22.25');
 expect(within(comparison).getByRole('link')).toHaveAttribute('href','/membership?order=1900');
 fireEvent.click(within(comparison).getByRole('button',{name:'Return to order'}));
 expect(screen.queryByRole('dialog')).toBeNull();
 fireEvent.click(within(summary).getByRole('button',{name:/Use custom price/}));
 expect(summary.querySelector('.checkout-total')).toHaveTextContent('€23.00');
 expect(screen.getByLabelText(translate('checkout.notesLabel'))).toHaveValue('Do not persist this note');
 expect(JSON.stringify([localStorage,sessionStorage])).not.toContain('Do not persist this note');
 expect(api.invoke).not.toHaveBeenCalled();
});
it('shows login inclusion while collapsed and lets the buyer remove both optional fields',()=>{
 const {container}=render(<LocaleProvider><MemoryRouter initialEntries={['/checkout?game=valorant&from=0&to=6&addons=specific-agent']}><Checkout/></MemoryRouter></LocaleProvider>);
 const input=container.querySelector('#accUser')!;
 const login=input.closest('details')!;
 fireEvent.click(login.querySelector('summary')!);
 fireEvent.change(input,{target:{value:'local test only'}});
 fireEvent.click(login.querySelector('summary')!);
 expect(login).not.toHaveAttribute('open');
 expect(login).toHaveTextContent('Game login included');
 fireEvent.click(screen.getByRole('button',{name:'Remove login'}));
 expect(input).toHaveValue('');
 expect(container.querySelector('#accPass')).toHaveValue('');
 expect(login).toHaveTextContent(translate('orderGuide.add'));
 expect(container.querySelector('#notes')).toHaveAccessibleDescription(translate('leveling.agentHint'));
 expect(container.querySelector('#checkout-lines')).toHaveTextContent('1 add-on');
 expect(container.querySelector('#checkout-lines')).not.toHaveTextContent('1 add-ons');
 expect(api.invoke).not.toHaveBeenCalled();
});
it("sorts billing countries in the active language while preserving the original value",()=>{
 render(<LocaleProvider><MemoryRouter initialEntries={['/checkout?game=cs2&service=coaching&plan=single&focus=analysis&region=NA']}><Languages/><Checkout/></MemoryRouter></LocaleProvider>);
 expect(screen.getByLabelText('Notes for your coach')).toBeVisible();
 const select=screen.getByRole('combobox',{name:translate('checkoutLabels.country')}) as HTMLSelectElement;
 expect(select).toHaveValue('');
 fireEvent.change(select,{target:{value:'Germany'}});
 for(const lang of ['fr','de','es','en']){
  fireEvent.click(screen.getByRole('button',{name:lang}));
  const labels=Array.from(select.options).slice(1,-1).map(option=>option.text);
  expect(labels).toEqual([...labels].sort((a,b)=>a.localeCompare(b,lang)));
  expect(select).toHaveValue('Germany');
  if(lang==='de')expect(select.selectedOptions[0].text).toBe('Deutschland');
 }
});

it("warns before editing a selection and keeps sensitive fields out of storage",()=>{
 const {container}=render(<LocaleProvider><MemoryRouter initialEntries={['/checkout?game=valorant&from=5&to=6']}><Checkout/></MemoryRouter></LocaleProvider>);
 const note=container.querySelector("#notes")!;
 fireEvent.change(note,{target:{value:"Private note"}});
 fireEvent.change(container.querySelector("#accPass")!,{target:{value:"Private login"}});
 fireEvent.click(screen.getByRole("link",{name:translate("polish.edit")}));
 const warning=screen.getByRole("alertdialog");
 fireEvent.click(within(warning).getByRole("button",{name:translate("purchase.stay")}));
 expect(note).toHaveValue("Private note");
 expect(JSON.stringify([sessionStorage,localStorage])).not.toContain("Private");
 expect(api.invoke).not.toHaveBeenCalled();
});

it("keeps the Premier label and local rating format in the checkout recap",()=>{
 localStorage.setItem("ekb.language","de");
 const {container}=render(<LocaleProvider><MemoryRouter initialEntries={['/checkout?game=cs2&service=rank&region=EU&mode=solo&fromRating=1000&toRating=2500']}><Checkout/></MemoryRouter></LocaleProvider>);
 const summary=container.querySelector("aside");
 expect(summary).toHaveTextContent("Premier");
 expect(summary).toHaveTextContent("1.000 → 2.500");
 expect(container.querySelector(".checkout-explanation")).not.toHaveAttribute("open");
});
