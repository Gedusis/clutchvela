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
it('does not embed CS2 TODO references',()=>{const {container}=render(<LocaleProvider><MemoryRouter initialEntries={['/coaching?game=cs2']}><Coaching/></MemoryRouter></LocaleProvider>);expect(screen.getByText('Take A on Mirage')).toBeVisible();expect(screen.getByRole('heading',{name:'Game sense & utility'})).toBeVisible();expect(screen.queryByText('Game sense & agents')).toBeNull();expect(screen.getByText('CS2 references coming soon')).toBeVisible();expect(container.querySelector('iframe')).toBeNull();expect(container.querySelector('img[src*="ytimg"]')).toBeNull()});
