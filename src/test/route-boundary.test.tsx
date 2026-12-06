import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter,Link,useLocation,useSearchParams} from 'react-router-dom';
import {useState} from 'react';
import {afterEach,expect,it,vi} from 'vitest';
import {RouteBoundary} from '@/components/RouteBoundary';
import {LocaleProvider} from '@/i18n/LocaleContext';
afterEach(cleanup);
function Content(){if(useLocation().pathname==='/broken')throw Error('Private diagnostic detail');return <p>Recovered page</p>;}
function Draft(){const [text,setText]=useState(''),[,setParams]=useSearchParams();return <><input aria-label="Unsent draft" value={text} onChange={event=>setText(event.target.value)}/><button onClick={()=>setParams({game:'cs2'})}>Change filter</button></>;}
it('preserves working page state when query filters change',()=>{render(<LocaleProvider><MemoryRouter><RouteBoundary><Draft/></RouteBoundary></MemoryRouter></LocaleProvider>);fireEvent.change(screen.getByLabelText('Unsent draft'),{target:{value:'Do not erase'}});fireEvent.click(screen.getByRole('button',{name:'Change filter'}));expect(screen.getByLabelText('Unsent draft')).toHaveValue('Do not erase');});
it('shows a useful recovery state without leaking the exception and resets on navigation',()=>{
 const expected=(event:ErrorEvent)=>{if(event.message.includes('Private diagnostic detail'))event.preventDefault();};window.addEventListener('error',expected);
 const log=vi.spyOn(console,'error').mockImplementation(()=>{});try{render(<LocaleProvider><MemoryRouter initialEntries={['/broken']}><Link to="/safe">Go elsewhere</Link><RouteBoundary><Content/></RouteBoundary></MemoryRouter></LocaleProvider>);expect(screen.getByRole('heading',{name:'Something went wrong'})).toBeInTheDocument();expect(screen.getByRole('button',{name:'Reload page'})).toBeInTheDocument();expect(screen.queryByText('Private diagnostic detail')).not.toBeInTheDocument();fireEvent.click(screen.getByRole('link',{name:'Go elsewhere'}));expect(screen.getByText('Recovered page')).toBeInTheDocument();}finally{log.mockRestore();window.removeEventListener('error',expected);}
});
