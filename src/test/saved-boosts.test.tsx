import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {afterEach,expect,it,vi} from 'vitest';
import {SaveQuote,SavedQuotes} from '@/components/SavedQuotes';
import {LocaleProvider} from '@/i18n/LocaleContext';

vi.mock('@/hooks/useAuth',()=>({useAuth:()=>({user:null})}));
afterEach(()=>{cleanup();localStorage.removeItem('cv-saved-quotes:guest')});

it('keeps the calculator uncluttered until a quote is saved, then links to its saved choices',async()=>{
 const query='game=valorant&service=rank&from=6&to=12&mode=duo';
 render(<LocaleProvider><MemoryRouter>
  <SaveQuote query={query} title="Valorant · Rank Boost" price={10}/>
  <SavedQuotes compact/>
 </MemoryRouter></LocaleProvider>);
 expect(screen.queryByText('My saved quotes')).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Save this quote'}));
 fireEvent.click(screen.getByText('My saved quotes'));
 expect(await screen.findByRole('link',{name:/Valorant/})).toHaveAttribute('href','/configure?'+query);
});
it('keeps the support link to an empty quote history useful',()=>{
 render(<LocaleProvider><MemoryRouter initialEntries={['/configure#saved-quotes']}><SavedQuotes compact/></MemoryRouter></LocaleProvider>);
 expect(screen.getByText(/Save a quote from the calculator/)).toBeVisible();
});
