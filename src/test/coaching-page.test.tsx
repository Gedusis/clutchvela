import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {afterEach,expect,it,vi} from 'vitest';
vi.mock('@/components/sections/PageShell',()=>({PageShell:({title,subtitle,heroAside,heroActions,children}:{title:string;subtitle:string;heroAside:React.ReactNode;heroActions:React.ReactNode;children:React.ReactNode})=><main><h1>{title}</h1><p>{subtitle}</p>{heroActions}{heroAside}{children}</main>}));
import Coaching from '@/pages/Coaching';
import {LocaleProvider} from '@/i18n/LocaleContext';
afterEach(()=>{cleanup();localStorage.clear()});
it('sells human coaching with pending prices and no self-serve trainer',()=>{render(<LocaleProvider><MemoryRouter><Coaching/></MemoryRouter></LocaleProvider>);expect(screen.getAllByRole('heading',{level:1})).toHaveLength(1);expect(screen.queryByText('Try the drill')).not.toBeInTheDocument();expect(screen.queryByText('My routine')).not.toBeInTheDocument();expect(screen.getAllByText('Price confirmed when you order').length).toBeGreaterThan(0);fireEvent.click(screen.getByRole('button',{name:'Monthly'}));expect(screen.getAllByText('12 sessions').length).toBeGreaterThan(0);const link=screen.getByRole('link',{name:'Request this plan'});expect(link.getAttribute('href')).toContain('details=');expect(decodeURIComponent(link.getAttribute('href')!.replace(/\+/g,' '))).toContain('Monthly')});
it('does not embed CS2 TODO references',()=>{const {container}=render(<LocaleProvider><MemoryRouter initialEntries={['/coaching?game=cs2']}><Coaching/></MemoryRouter></LocaleProvider>);expect(screen.getByText('CS2 references coming soon')).toBeVisible();expect(container.querySelector('iframe')).toBeNull();expect(container.querySelector('img[src*="ytimg"]')).toBeNull()});
