import {readFileSync} from "node:fs";
import {MapSelect} from "@/components/calculator/MapSelect";
import {cleanup,fireEvent,render,screen,waitFor,within} from "@testing-library/react";
import {MemoryRouter} from "react-router-dom";
import {afterEach,expect,it,vi} from "vitest";
vi.mock("@/components/BoostersOnline",()=>({BoostersOnline:()=>null,useBoostersOnline:()=>null}));
vi.mock("@/components/SavedQuotes",()=>({SaveQuote:()=>null,SavedQuotes:()=>null}));
import {PriceCalculator} from "@/components/calculator/PriceCalculator";
import {SegmentedControl} from "@/components/calculator/SegmentedControl";
import {LocaleProvider} from "@/i18n/LocaleContext";
import {calcBoostPrice,formatEUR,CS2_MAPS,type CalcInput} from "@/data/pricing";
afterEach(cleanup);
function mount(query:string){return render(<LocaleProvider><MemoryRouter initialEntries={['/configure?'+query]}><PriceCalculator/></MemoryRouter></LocaleProvider>)}
it('counts a repeated add-on in a copied URL only once in the selection and total',()=>{
 const {container}=mount('game=valorant&service=rank&addons=stream,stream');
 fireEvent.click(screen.getByRole('button',{name:/price breakdown/i}));
 expect(container.querySelectorAll('[data-price-line=stream]')).toHaveLength(1);
 const price=calcBoostPrice({game:'valorant',service:'rank',fromIndex:0,toIndex:3,region:'EU',mode:'solo',addOns:['stream'],priority:false}).total;
 expect(container.querySelector('.boost-summary-total')).toHaveTextContent(formatEUR(price));
});
it('keeps the lower Gold to Diamond custom quote available without suggesting a more expensive bundle',()=>{
 const {container}=mount('game=valorant&service=rank&from=9&to=15&bundle=gold-diamond');
 expect(container.querySelector('.boost-summary-total')).toHaveTextContent('€51.00');
 expect(container.querySelector('#bundle-extras')).not.toHaveTextContent('discount');
 fireEvent.click(screen.getByRole('button',{name:/Use custom price €50.00/}));
 expect(container.querySelector('.boost-summary-total')).toHaveTextContent('€50.00');
 expect(screen.queryByRole('button',{name:/Use bundle/})).toBeNull();
});
it('previews the complete payable amount when an extra or priority replaces the bundle',()=>{
 const {container}=mount('game=valorant&service=rank&from=0&to=6&bundle=iron-silver');
 expect(container.querySelector('#bundle-extras')).toHaveTextContent('€4.00');
 expect(container.querySelector('#bundle-extras')).toHaveTextContent('€23.00');
 expect(container.querySelector('.boost-addon-price')).toHaveTextContent('Total €27.60');
 expect(container.querySelector('.boost-priority-price')).toHaveTextContent('Total €28.00');
 fireEvent.click(screen.getByRole('switch',{name:'Priority order'}));
 expect(container.querySelector('.boost-summary-total')).toHaveTextContent('€28.00');
 fireEvent.click(screen.getByRole('switch',{name:'Priority order'}));
 expect(container.querySelector('.boost-summary-total')).toHaveTextContent('€19.00');
});
it('restores a preferred bundle only after removing the incompatible extra',()=>{
 const {container}=mount('game=valorant&service=rank&from=0&to=6&addons=stream&preferredBundle=iron-silver');
 expect(container.querySelector('.boost-summary-total')).toHaveTextContent('€27.60');
 fireEvent.click(screen.getByRole('checkbox',{name:'Stream Games'}));
 expect(container.querySelector('.boost-summary-total')).toHaveTextContent('€19.00');
});
it('counts region or mode selection as reviewing the options step',()=>{
 const {container}=mount('game=valorant&service=rank');
 const step=container.querySelector('#boost-step-options')!;
 expect(step).toHaveAttribute('data-complete','false');
 fireEvent.click(within(step as HTMLElement).getByRole('button',{name:/^NA/}));
 expect(step).toHaveAttribute('data-complete','true');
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
it.each(['valorant','cs2'])('keeps %s add-on prices and independent help buttons in their own rows',game=>{
 mount(`game=${game}&service=rank`);
 const list=screen.getByRole('group',{name:/Add-ons/});
 const rows=within(list).getAllByRole('article');
 expect(rows).toHaveLength(game==='valorant'?4:3);
 for(const row of rows){
  const checkbox=within(row).getByRole('checkbox');
  const help=within(row).getByRole('button',{name:'About '+checkbox.getAttribute('aria-label')});
  expect(help.parentElement).toBe(row);
  expect(checkbox.closest('label')).toContainElement(row.querySelector('.boost-addon-price'));
 }
 const stream=within(list).getByRole('checkbox',{name:'Stream Games'});
 fireEvent.click(within(list).getByText('Stream Games'));
 expect(stream).toBeChecked();
 expect(within(list).getAllByRole('checkbox',{checked:true})).toHaveLength(1);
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

it('ships a local JPEG for every supported Competitive map',()=>{
 for(const map of CS2_MAPS){const bytes=readFileSync('public/maps/cs2/'+map.id+'.jpg');expect([...bytes.subarray(0,3)]).toEqual([255,216,255]);}
});
it('keeps map names accessible and updates the background with the selected map',()=>{
 const {rerender}=render(<MapSelect label="Competitive map" value="mirage" onChange={()=>{}}/>);
 expect(screen.getByRole('combobox',{name:'Competitive map'})).toHaveTextContent('Mirage');
 expect(screen.getByRole('combobox')).toHaveStyle({'--map-image':'url("/maps/cs2/mirage.jpg")'});
 rerender(<MapSelect label="Competitive map" value="inferno" onChange={()=>{}}/>);
 expect(screen.getByRole('combobox')).toHaveTextContent('Inferno');
 expect(screen.getByRole('combobox')).toHaveStyle({'--map-image':'url("/maps/cs2/inferno.jpg")'});
});
it('shows distinct decorative game badges without changing game button names',()=>{
 const {container}=mount('game=valorant&service=rank');
 const change=screen.getByRole("button",{name:/Change game or service/});
 expect(change).toHaveAttribute("aria-expanded","false");
 fireEvent.click(change);
 expect(change).toHaveAttribute("aria-expanded","true");
 for(const game of ['valorant','cs2']){const icon=container.querySelector('#boost-step-game .boost-game-icon[data-game="'+game+'"] img')!;expect(icon).toHaveAttribute('alt','');expect(icon).toHaveAttribute('src',game==='valorant'?'/games/valorant.svg':'/games/counterstrike.svg');}
 expect(screen.getByRole('button',{name:'Valorant'})).toHaveAttribute('aria-pressed','true');
 expect(screen.getByRole('button',{name:'Counter-Strike 2'})).toHaveAttribute('aria-pressed','false');
});

it.each([['valorant',4],['cs2',7]] as const)('shows %s service artwork and short descriptions for every option',(game,count)=>{
 const {container}=mount('game='+game+'&service=rank');
 fireEvent.click(screen.getByRole("button",{name:/Change game or service/}));
 const group=within(container.querySelector('#boost-step-service .is-services') as HTMLElement);
 expect(group.getByRole("link",{name:"Account leveling"})).toHaveAttribute("href","/account-leveling?game="+game);
 const tiles=group.getAllByRole('button');
 expect(tiles).toHaveLength(count);
 for (const tile of tiles) {
  expect(tile).toHaveAccessibleName();
  expect(tile).toHaveAccessibleDescription();
  expect(tile.textContent).not.toContain('boostControls.');
  const url=tile.querySelector('.service-scene')!.getAttribute('src')!;
  expect(url.startsWith('/maps/'+game+'/')).toBe(true);
  expect(readFileSync('public'+url).length).toBeGreaterThan(0);
 }
});
it('keeps mode choices in sync with comparison and turns the priority light off again',()=>{
 const {container}=mount('game=valorant&service=rank');
 const mode=within(screen.getByRole('group',{name:'Boost mode'}));
 fireEvent.click(screen.getByRole('button',{name:'Compare Solo & Duo'}));
 const comparison=within(container.querySelector('.mode-choices') as HTMLElement);
 fireEvent.click(comparison.getByRole('button',{name:'Duo'}));
 expect(mode.getByRole('button',{name:/Duo/})).toHaveAttribute('aria-pressed','true');
 fireEvent.click(mode.getByRole('button',{name:'Solo'}));
 expect(comparison.getByRole('button',{name:'Solo'})).toHaveAttribute('aria-pressed','true');
 const priority=screen.getByRole('switch',{name:'Priority order'});
 for(const enabled of [true,false]){
  fireEvent.click(priority);
  expect(priority).toHaveAttribute('aria-checked',String(enabled));
  expect(priority.closest('.boost-priority')).toHaveAttribute('data-enabled',String(enabled));
 }
});

it('connects each add-on emblem to its checkbox, with independent on and off states',()=>{
 const {container}=mount('game=valorant&service=rank');
 const cards=container.querySelectorAll('.boost-addon-card');
 expect(Array.from(cards,card=>card.getAttribute('data-addon'))).toEqual(['specific-agent','stream','appear-offline','extra-win']);
 for(const card of cards){
  const emblem=card.querySelector('.addon-emblem')!;
  expect(emblem).toHaveAttribute('aria-hidden','true');
  const input=card.querySelector('input')!;
  fireEvent.click(emblem);
  expect(input).toBeChecked();
  expect(card).toHaveAttribute('data-selected','true');
  expect(container.querySelectorAll('.boost-addon-card[data-selected=true]')).toHaveLength(1);
  fireEvent.click(input);
  expect(card).toHaveAttribute('data-selected','false');
 }
 const priority=screen.getByRole('switch',{name:'Priority order'});
 fireEvent.click(screen.getByText('Priority order'));
 expect(priority).toBeChecked();
});
