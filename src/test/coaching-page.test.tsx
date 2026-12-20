import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {afterEach,expect,it,vi} from 'vitest';
vi.mock('@/components/sections/PageShell',()=>({PageShell:({title,subtitle,heroAside,heroActions,children}:{title:string;subtitle:string;heroAside:React.ReactNode;heroActions:React.ReactNode;children:React.ReactNode})=><main><h1>{title}</h1><p>{subtitle}</p>{heroActions}{heroAside}{children}</main>}));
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
