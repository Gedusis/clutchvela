import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter,useSearchParams,useLocation} from 'react-router-dom';
import {afterEach,beforeAll,expect,it} from 'vitest';
import {formatEUR,BUNDLES,CS2_MAPS,type GameId,type ServiceType} from '@/data/pricing';
import {bundleSelection} from '@/lib/bundleSelection';
import {readSelection,selectionPrice} from '../../supabase/functions/_shared/selection';
import {Bundles} from '@/components/sections/Bundles';
import {LocaleProvider} from '@/i18n/LocaleContext';
import {calculatorReturnPath,cachedCalculatorPath,rememberCheckoutSelection} from '@/lib/checkoutReturn';
beforeAll(()=>{HTMLElement.prototype.scrollIntoView=()=>{}});
afterEach(cleanup);
it('provides exactly three offers per game/mode and matches the Discord Valorant bundle prices',()=>{
 expect(BUNDLES.filter(bundle=>bundle.game==='valorant').map(bundle=>bundle.bundlePrice)).toEqual([19,33,51]);expect(BUNDLES.filter(bundle=>bundle.game==='cs2'&&bundle.service==='rank')).toHaveLength(3);expect(BUNDLES.filter(bundle=>bundle.service==='map')).toHaveLength(3);expect(new Set(BUNDLES.map(bundle=>bundle.id)).size).toBe(9);
});
it.each(BUNDLES)('uses the same validated fixed price for $id',bundle=>{
 const selection=readSelection(bundleSelection(bundle,CS2_MAPS[0].id).toString());expect(selection.bundle?.id).toBe(bundle.id);const price=selectionPrice(selection,false);expect(price.total).toBe(bundle.bundlePrice);expect(price.breakdown.reduce((sum,line)=>sum+line.amount,0)).toBe(price.total);if(bundle.game==='cs2')expect(bundle.bundlePrice).toBe(Math.round(bundle.originalPrice*.85*100)/100);
});
it.each(BUNDLES)('restores $id to its fixed-price page rather than a regular calculator quote',bundle=>{
 const params=bundleSelection(bundle,CS2_MAPS[0].id);params.set('account_password','must-not-cache');const expected='/bundles/'+bundle.id+(bundle.service==='map'?'?map='+CS2_MAPS[0].id:'');expect(calculatorReturnPath(params.toString())).toBe(expected);const id='22345678-1234-4234-8234-123456789abc';rememberCheckoutSelection(id,params.toString());expect(cachedCalculatorPath(id)).toBe(expected);expect(sessionStorage.getItem('cv-checkout-return:'+id)).not.toContain('must-not-cache');
});
it.each(BUNDLES)('rejects altered discounted parameters for $id',bundle=>{
 const params=bundleSelection(bundle);for(const [field,value] of [['region','NA'],['mode','duo'],['priority','1'],['addons','stream'],['game',bundle.game==='cs2'?'valorant':'cs2']]){const changed=new URLSearchParams(params);changed.set(field,value);expect(()=>readSelection(changed.toString())).toThrow();}
 const endpoint=new URLSearchParams(params);const field=bundle.fromRating!==undefined?'fromRating':'from';endpoint.set(field,String(Number(endpoint.get(field))+1));expect(()=>readSelection(endpoint.toString())).toThrow();
});
it('applies Competitive bundles to exactly one validated map',()=>{
 const bundle=BUNDLES.find(bundle=>bundle.service==='map')!;for(const map of CS2_MAPS){const params=bundleSelection(bundle,map.id);expect(readSelection(params.toString()).from).toContain(map.name);expect(selectionPrice(readSelection(params.toString()),false).total).toBe(bundle.bundlePrice);}const bad=bundleSelection(bundle);bad.set('map','not-a-map');expect(()=>readSelection(bad.toString())).toThrow();
});
function View(){const [params]=useSearchParams(),where=useLocation();return <><Bundles game={(params.get('game')||'valorant') as GameId} service={(params.get('service')||'rank') as ServiceType} mapId={params.get('map')||CS2_MAPS[0].id}/><div data-testid="url">{where.search}</div></>;}
it('switches the three CS2 cards between Premier and Competitive and preserves the map',()=>{
 render(<LocaleProvider><MemoryRouter initialEntries={['/configure?game=cs2&service=rank']}><View/></MemoryRouter></LocaleProvider>);expect(screen.getAllByRole('link')).toHaveLength(3);expect(screen.getAllByRole('link').every(link=>link.getAttribute('href')?.includes('cs2-premier'))).toBe(true);fireEvent.click(screen.getByRole('button',{name:'Competitive'}));expect(screen.getAllByRole('link').every(link=>link.getAttribute('href')?.includes('cs2-competitive'))).toBe(true);const map=CS2_MAPS[CS2_MAPS.length-1];fireEvent.keyDown(screen.getByRole('combobox',{name:'Competitive map'}),{key:'ArrowDown'});fireEvent.click(screen.getByRole('option',{name:map.name}));expect(screen.getAllByRole('link').every(link=>link.getAttribute('href')?.includes('map='+map.id))).toBe(true);
});
it('keeps the displayed fallback map and bundle links consistent for an unknown map',()=>{
 render(<LocaleProvider><MemoryRouter initialEntries={['/configure?game=cs2&service=map&map=unknown']}><View/></MemoryRouter></LocaleProvider>);
 expect(screen.getByRole('combobox',{name:'Competitive map'})).toHaveTextContent(CS2_MAPS[0].name);
 expect(screen.getAllByRole('link').every(link=>link.getAttribute('href')?.includes('map='+CS2_MAPS[0].id))).toBe(true);
});

it('shows actual Valorant savings, a map scene per offer and a single list of shared benefits',()=>{
 const {container}=render(<LocaleProvider><MemoryRouter><View/></MemoryRouter></LocaleProvider>);
 const offers=screen.getAllByRole('link');
 const scenes=new Set();
 for(const [index,bundle] of BUNDLES.filter(row=>row.game==='valorant').entries()){
  const offer=offers[index];
  if(bundle.id==='gold-diamond'){
   expect(offer.querySelector('.bundle-saving, .bundle-badge, del')).toBeNull();
   expect(offer).toHaveTextContent('Custom price €50.00');
  }else{
   expect(offer.querySelector('.bundle-saving')).toHaveTextContent(formatEUR(bundle.originalPrice-bundle.bundlePrice));
   expect(offer.querySelector('del')).toHaveTextContent(formatEUR(bundle.originalPrice));
  }
  expect(offer.querySelector('.bundle-prices strong')).toHaveTextContent(formatEUR(bundle.bundlePrice));
  expect(offer).toHaveAttribute('href','/bundles/'+bundle.id);
  scenes.add(offer.querySelector('.bundle-scene')?.getAttribute('src'));
 }
 expect(scenes.size).toBe(3);
 expect(container.querySelectorAll('.bundle-included')).toHaveLength(1);
});

it('shows the full original Valorant ranks and matches the glow to each target',()=>{
 const {container}=render(<LocaleProvider><MemoryRouter><View/></MemoryRouter></LocaleProvider>);
 const ranks=Array.from(container.querySelectorAll('.bundle-rank-journey img'));
 expect(ranks.map(img=>img.getAttribute('src'))).toEqual([
  'iron-1','silver-1','silver-1','platinum-1','gold-1','diamond-1',
 ].map(id=>'/ranks/valorant/'+id+'.png'));
 for(const img of ranks) expect(img).toHaveAttribute('alt','');
 const rewards=container.querySelectorAll('.bundle-reward-icon');
 expect(rewards).toHaveLength(3);
 for(const reward of rewards){
  const mask=reward.querySelector<HTMLElement>('.bundle-silhouette');
  expect(mask?.style.getPropertyValue('--rank-mask')).toContain(reward.querySelector('img')!.getAttribute('src'));
 }
});
