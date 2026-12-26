import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {afterEach,expect,it,vi} from 'vitest';
vi.mock('@/components/sections/PageShell',()=>({PageShell:({title,subtitle,heroAside,heroActions,children}:{title:string;subtitle:string;heroAside:React.ReactNode;heroActions:React.ReactNode;children:React.ReactNode})=><main><h1>{title}</h1><p>{subtitle}</p>{heroActions}{heroAside}{children}</main>}));
// The public plan builder has no dependency on the signed-in coaching workspace.
vi.mock('@/pages/CoachingStudio',()=>({CoachingWorkspace:()=>{throw Error("Unexpected session view")}}));
import Coaching from '@/pages/Coaching';
import {LocaleProvider} from '@/i18n/LocaleContext';
afterEach(()=>{cleanup();localStorage.clear()});
it('sends the configured FACEIT package to checkout',()=>{
 render(<LocaleProvider><MemoryRouter initialEntries={['/coaching?game=cs2&service=faceit&focus=analysis&plan=weekly&region=NA&addons=voice']}><Coaching/></MemoryRouter></LocaleProvider>);
 expect(screen.getAllByRole('heading',{level:1})).toHaveLength(1);
 expect(screen.queryByText('Try the drill')).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:/Monthly/}));
 const link=screen.getByRole('link',{name:/Continue to checkout/});
 expect(link.getAttribute('href')).toBe('/checkout?game=cs2&service=faceit&focus=analysis&plan=monthly&region=NA&addons=voice');
});
it('shows Mirage, real CS2 lessons and no upload prompt before checkout',()=>{
 const {container}=render(<LocaleProvider><MemoryRouter initialEntries={['/coaching?game=cs2&focus=analysis']}><Coaching/></MemoryRouter></LocaleProvider>);
 expect(screen.getByText('Mirage · A site execute')).toBeVisible();
 expect(screen.getByRole('heading',{name:'Game sense & utility'})).toBeVisible();
 expect(screen.queryByText('Game sense & agents')).toBeNull();
 expect(screen.queryByText('Send your clip')).toBeNull();
 expect(screen.getByText(/After payment, share a view-only/)).toBeVisible();
 expect(container.querySelector('iframe')).toBeNull();
 for(const [name,id] of [['Crosshair placement','Sq2iKIg1zvw'],['Counter-strafing','OwWHGrqiDnE'],['Mirage A smokes','hcCWxV-tCPg']]){
   fireEvent.click(screen.getByRole('button',{name:new RegExp('^'+name)}));
   fireEvent.click(screen.getByRole('button',{name:new RegExp('^Play video .*'+name)}));
   expect(container.querySelector('iframe')?.src).toContain('youtube-nocookie.com/embed/'+id);
 }
});
it('shows Ascent B for the Valorant review',()=>{
 const {container}=render(<LocaleProvider><MemoryRouter initialEntries={['/coaching?game=valorant']}><Coaching/></MemoryRouter></LocaleProvider>);
 expect(container.querySelector('.round-cover img')).toHaveAttribute('src','/maps/valorant/ascent-b.jpg');
});

it.each(['valorant','cs2'])('shows distinct %s examples for all four coaching tabs',game=>{
 const {container}=render(<LocaleProvider><MemoryRouter initialEntries={['/coaching?game='+game]}><Coaching/></MemoryRouter></LocaleProvider>);
 const images=new Set([container.querySelector('.round-cover img')!.getAttribute('src')]);
 const tabs=screen.getAllByRole('tab');
 expect(tabs).toHaveLength(4);
 for(const tab of tabs){
   fireEvent.mouseDown(tab,{button:0});
   images.add(screen.getByRole('tabpanel').querySelector('.round-frame img')!.getAttribute('src'));
 }
 expect(images.size).toBe(5);
});

it('starts with one plan builder and keeps focus changes in place',()=>{
 const {container}=render(<LocaleProvider><MemoryRouter initialEntries={['/coaching?game=valorant&service=coaching']}><Coaching/></MemoryRouter></LocaleProvider>);
 const planner=container.querySelector('#coaching-packages')!;
 expect(screen.getByRole('heading',{level:1})).toHaveTextContent('Choose your coaching plan');
 expect(screen.getAllByRole('group',{name:'Coaching game'})).toHaveLength(1);
 expect(planner.compareDocumentPosition(screen.getByText('What a session looks like')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
 const choice=screen.getByRole('button',{name:'Game sense & agents'});
 fireEvent.click(choice);
 expect(choice).toHaveAttribute('aria-pressed','true');
 expect(screen.getByRole('tab',{name:'Game sense & agents'})).toHaveAttribute('aria-selected','true');
 expect(screen.getByText('Agents, abilities and lineups')).toBeVisible();
 fireEvent.click(screen.getByRole('button',{name:'CS2'}));
 expect(screen.getByRole('button',{name:'Game sense & utility'})).toHaveAttribute('aria-pressed','true');
 expect(screen.getByRole('tabpanel').querySelector('circle:last-child[cx="220"]')).not.toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'NA'}));
 fireEvent.click(screen.getByRole('button',{name:/Weekly/}));
 const receipt=screen.getByRole('complementary',{name:'Order summary'});
 const total=()=>receipt.querySelector('.coach-total [data-price-value]')?.getAttribute('data-price-value');
 expect(total()).toBe('41.4');
 fireEvent.click(within(receipt).getByRole('button',{name:'Additional written analysis'}));
 expect(total()).toBe('41.4');
 expect(within(receipt).getByRole('link',{name:/Check availability/})).toHaveAttribute('target','_blank');
 expect(within(receipt).getByRole('link',{name:/Continue to checkout/})).toHaveAttribute('href','/checkout?game=cs2&service=coaching&focus=sense&plan=weekly&region=NA&addons=written');
});

it('lets the user explore technique videos and examples without altering the plan',()=>{
 render(<LocaleProvider><MemoryRouter initialEntries={['/coaching?game=valorant&focus=live&plan=single']}><Coaching/></MemoryRouter></LocaleProvider>);
 const checkout=screen.getByRole('link',{name:/Continue to checkout/});
 const destination=checkout.getAttribute('href');
 expect(screen.getByRole('tab',{name:'Live 1-on-1'})).toHaveAttribute('aria-selected','true');
 fireEvent.mouseDown(screen.getByRole('tab',{name:'Game analysis'}),{button:0});
 fireEvent.click(screen.getByRole('button',{name:'Counter-Strike 2'}));
 expect(screen.getByRole('button',{name:/^Mirage A smokes/})).toBeVisible();
 expect(checkout.getAttribute('href')).toBe(destination);
});
