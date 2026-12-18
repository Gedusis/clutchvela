import {cleanup,render,screen,fireEvent,waitFor} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {afterEach,expect,it,vi} from 'vitest';
const presence=vi.hoisted(()=>({count:null as number|null}));
vi.mock('@/components/BoostersOnline',()=>({useBoostersOnline:()=>presence.count}));
import {BoostAvailability,BoostNextSteps,BoostPriceBreakdown} from '@/components/calculator/BoostSummaryDetails';
import {summaryLines} from '@/components/calculator/summaryLines';
import {calcBoostPrice,type CalcInput} from '@/data/pricing';
import {CURRENCIES} from '@/i18n/config';
import {LocaleProvider,translate,useLocale} from '@/i18n/LocaleContext';
const base:CalcInput={game:'valorant',service:'rank',fromIndex:0,toIndex:3,region:'NA',mode:'duo',addOns:['stream','appear-offline'],priority:true};
afterEach(()=>{cleanup();presence.count=null;localStorage.clear();});
function mount(node:React.ReactNode){return render(<LocaleProvider><MemoryRouter>{node}</MemoryRouter></LocaleProvider>);}

it.each([
 ['valorant','rank'],['valorant','placement'],['valorant','wins'],['cs2','rank'],['cs2','placement'],['cs2','map'],['cs2','wingman'],['cs2','wins'],
] as const)('itemizes %s %s using the unchanged price model, with exact displayed currency sums',(game,service)=>{
 const input={...base,game,service,fromRating:5173,toRating:10617,wins:7,winFromRankIndex:18,winFromRR:57,winFromRating:9217};
 for(const region of ['EU','NA'] as const)for(const mode of ['solo','duo'] as const)for(const priority of [false,true])for(const {rate} of CURRENCIES){
  const selection={...input,region,mode,priority};const lines=summaryLines(selection,rate);
  expect(lines.reduce((sum,line)=>sum+line.cents,0)).toBe(Math.round(calcBoostPrice(selection).total*rate*100));
  expect(lines.filter(line=>line.addOnId).map(line=>line.addOnId)).toEqual(['stream','appear-offline']);
  expect(lines.some(line=>line.id==='priority')).toBe(priority);
 }
});
it('shows each chosen add-on by translated name rather than a generic add-on subtotal',()=>{
 const {container}=mount(<BoostPriceBreakdown input={base}/>);
 expect(screen.getByRole('region',{name:'Price breakdown'})).toHaveTextContent('Stream Games');
 expect(container.querySelectorAll('[data-price-line]')).toHaveLength(6);
 expect(container.querySelector('[data-price-line=priority]')).toHaveTextContent('+€5.00');
 expect(screen.queryByText(/Account discounts and credits/)).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'About Price breakdown'}));
 expect(screen.getByRole('dialog',{name:'Price breakdown'})).toHaveTextContent(translate('boostSummary.checkoutNote'));
});
it.each([null,0,-1,Infinity,NaN])('renders a non-interactive muted status when presence is %s',count=>{
 presence.count=count;mount(<BoostAvailability/>);expect(screen.getByText('Orders open 24/7')).toHaveClass('booster-idle');expect(screen.queryByRole('link')).not.toBeInTheDocument();expect(screen.queryByText(/boosters online/)).not.toBeInTheDocument();
});
it('shows a real positive presence count without promising a start time',()=>{
 presence.count=8;mount(<BoostAvailability/>);expect(screen.getByRole('link')).toHaveTextContent('8 boosters online');expect(screen.getByRole('link')).toHaveAttribute('href','/contact');
});
it('links the next steps to real support and legal routes',()=>{
 mount(<BoostNextSteps/>);expect(screen.getByRole('list')).toBeVisible();
 expect(screen.getAllByRole('link').map(link=>link.getAttribute('href'))).toEqual(['/contact','/refund-policy','/terms','/privacy']);
});
it.each(['en','fr','de','es'] as const)('has localized summary rows and help copy in %s',lang=>{
 for(const key of ['base','region','duo','askAvailability','checkoutNote','nextTitle','rounding'])expect(translate('boostSummary.'+key,lang,{region:'NA'})).not.toMatch(/boostSummary\.|\{region\}/);
});

it('keeps the price notes keyboard dismissible and returns focus',async()=>{
 mount(<BoostPriceBreakdown input={base}/>);const trigger=screen.getByRole('button',{name:'About Price breakdown'});trigger.focus();fireEvent.click(trigger);
 const dialog=screen.getByRole('dialog',{name:'Price breakdown'});expect(dialog).toHaveTextContent(translate('boostSummary.rounding'));fireEvent.keyDown(dialog,{key:'Escape'});
 await waitFor(()=>expect(screen.queryByRole('dialog')).not.toBeInTheDocument());await waitFor(()=>expect(trigger).toHaveFocus());
});
function LocaleSwitch(){const {setLanguage}=useLocale();return <>{(['en','fr','de','es'] as const).map(lang=><button key={lang} onClick={()=>setLanguage(lang)}>{lang}</button>)}</>}
it.each(['en','fr','de','es'] as const)('preserves both full price explanations in the %s popover',lang=>{
 mount(<><LocaleSwitch/><BoostPriceBreakdown input={base}/></>);fireEvent.click(screen.getByRole('button',{name:lang}));
 const title=translate('boostSummary.breakdown',lang);fireEvent.click(screen.getByRole('button',{name:translate('boostControls.about',lang,{name:title})}));
 const dialog=screen.getByRole('dialog',{name:title});expect(dialog).toHaveTextContent(translate('boostSummary.rounding',lang));expect(dialog).toHaveTextContent(translate('boostSummary.checkoutNote',lang));
});
