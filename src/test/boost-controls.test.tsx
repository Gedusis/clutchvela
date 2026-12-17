import {cleanup,fireEvent,render,screen,waitFor,within} from "@testing-library/react";
import {MemoryRouter} from "react-router-dom";
import {afterEach,expect,it,vi} from "vitest";
vi.mock("@/components/BoostersOnline",()=>({BoostersOnline:()=>null,useBoostersOnline:()=>null}));
vi.mock("@/components/SavedQuotes",()=>({SaveQuote:()=>null,SavedQuotes:()=>null}));
import {PriceCalculator} from "@/components/calculator/PriceCalculator";
import {SegmentedControl} from "@/components/calculator/SegmentedControl";
import {LocaleProvider} from "@/i18n/LocaleContext";
import {calcBoostPrice,formatEUR,type CalcInput} from "@/data/pricing";
afterEach(cleanup);
function mount(query:string){return render(<LocaleProvider><MemoryRouter initialEntries={['/configure?'+query]}><PriceCalculator/></MemoryRouter></LocaleProvider>)}
it('counts a repeated add-on in a copied URL only once in the selection and total',()=>{
 const {container}=mount('game=valorant&service=rank&addons=stream,stream');
 expect(container.querySelectorAll('[data-price-line=stream]')).toHaveLength(1);
 const price=calcBoostPrice({game:'valorant',service:'rank',fromIndex:0,toIndex:3,region:'EU',mode:'solo',addOns:['stream'],priority:false}).total;
 expect(container.querySelector('.boost-summary-total')).toHaveTextContent(formatEUR(price));
});
it.each(['valorant','cs2'] as const)('shows exact %s add-on costs after region/mode multipliers, excluding priority',game=>{
 const service=game==='cs2'?'map':'rank';const {container}=mount(`game=${game}&service=${service}&region=NA&mode=duo&priority=1`);
 const stream=screen.getByRole('checkbox',{name:'Stream Games'});fireEvent.click(stream);expect(stream).toBeChecked();
 const input:Omit<CalcInput,"addOns">={game,service,fromIndex:0,toIndex:3,region:'NA' as const,mode:'duo' as const,priority:true};
 const result=calcBoostPrice({...input,addOns:['stream']}),without=calcBoostPrice({...input,addOns:[]});
 expect(container.querySelector('.boost-addon-total strong')).toHaveTextContent('+'+formatEUR(result.total-without.total));
 expect(within(container.querySelector('aside')!).getByText(formatEUR(result.total),{exact:true})).toBeVisible();
 expect(screen.queryByRole('checkbox',{name:'Specific Agent'})!==null).toBe(game==='valorant');
});
it('opens an add-on explanation without changing its selection and restores focus',async()=>{
 mount('game=valorant&service=rank');const trigger=screen.getByRole('button',{name:'About Stream Games'});fireEvent.click(trigger);
 const panel=screen.getByRole('dialog',{name:'Stream Games'});expect(panel).toHaveTextContent('20%');
 expect(screen.getByRole('checkbox',{name:'Stream Games'})).not.toBeChecked();
 fireEvent.click(within(panel).getByRole('button',{name:'Close details'}));
 await waitFor(()=>expect(trigger).toHaveFocus());
});
it('moves segmented focus without firing a coaching navigation action',()=>{
 const onChange=vi.fn();render(<SegmentedControl label="Services" value="rank" onChange={onChange} options={[{value:'rank',label:'Rank'},{value:'wins',label:'Wins'},{value:'coaching',label:'Coaching'}]}/>);
 const group=within(screen.getByRole('group',{name:'Services'}));group.getByRole('button',{name:'Rank'}).focus();
 fireEvent.keyDown(group.getByRole('button',{name:'Rank'}),{key:'End'});expect(group.getByRole('button',{name:'Coaching'})).toHaveFocus();expect(onChange).not.toHaveBeenCalled();
 fireEvent.click(group.getByRole('button',{name:'Coaching'}));expect(onChange).toHaveBeenCalledWith('coaching');
});
it.each([[23,237,'237 RR'],[22,50,'100 RR']] as const)('initializes rank %s RR %s using the existing rank bounds',(rank,rr,label)=>{
 mount(`game=valorant&service=wins&winRank=${rank}&winRR=${rr}`);expect(screen.getByRole('combobox',{name:'Current RR'})).toHaveTextContent(label);
 if(rank===23){fireEvent.click(within(screen.getByRole('radiogroup',{name:'Your current rank · Tier'})).getByRole('radio',{name:'Silver'}));expect(screen.getByRole('combobox',{name:'Current RR'})).toHaveTextContent('95 RR');}
});
