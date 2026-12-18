import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {afterEach,expect,it,vi} from 'vitest';
import {LocaleProvider} from '@/i18n/LocaleContext';
import {CoachingDateTime} from '@/components/CoachingDateTime';
afterEach(()=>{cleanup();localStorage.clear()});
it('shows a day-first English date while keeping the existing local ISO booking value',()=>{const change=vi.fn();render(<LocaleProvider><MemoryRouter><CoachingDateTime label="Preferred time" value="2026-12-18T15:00" onChange={change} required/></MemoryRouter></LocaleProvider>);expect(screen.getByRole('button',{name:'Preferred time · Date'})).toHaveTextContent('18 Dec 2026');fireEvent.change(screen.getByLabelText('Preferred time · Time'),{target:{value:'16:30'}});expect(change).toHaveBeenLastCalledWith('2026-12-18T16:30')});
