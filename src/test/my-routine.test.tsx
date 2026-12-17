import {act,cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {MyRoutine} from '@/components/MyRoutine';
import TrainingHistory from '@/components/TrainingHistory';
import {LocaleProvider} from '@/i18n/LocaleContext';
import {localDate,readPracticePlan,writePracticePlan} from '@/lib/trainingPlan';
import {practiceDate,practiceLocale,practiceStreak} from '@/lib/practiceDates';
vi.mock('@/hooks/useAuth',()=>({useAuth:()=>({user:null})}));
vi.mock('@/components/TrainingChart',()=>({default:()=>null}));
beforeEach(()=>{localStorage.clear();HTMLElement.prototype.scrollIntoView=()=>{}});
afterEach(()=>{cleanup();vi.restoreAllMocks()});
function mount(){return render(<LocaleProvider><MemoryRouter><MyRoutine revision={0}/></MemoryRouter></LocaleProvider>)}
function tab(name:string){fireEvent.mouseDown(screen.getByRole('tab',{name}),{button:0,ctrlKey:false})}
it('restores legacy routine text without rewriting its storage and exposes custom comboboxes',()=>{
 const saved={game:'CS2',minutes:30,focus:'tracking',text:'Saved routine\n\nSaved aim\n\nSaved map\n\nSaved review\n\nSaved notes',created:'2026-12-01T10:00:00.000Z'},raw=JSON.stringify(saved);
 localStorage.setItem('cv-personal-routine:guest',raw);mount();
 expect(screen.getByRole('combobox',{name:'Your game'})).toHaveTextContent('CS2');expect(screen.getByRole('combobox',{name:'Available practice time'}).tagName).toBe('BUTTON');
 expect(screen.getByText('Saved review')).toBeVisible();expect(localStorage.getItem('cv-personal-routine:guest')).toBe(raw);
});
it('creates and schedules the same stored routine format, persists completion and keeps Plan state across tabs',async()=>{
 const {container}=mount();fireEvent.click(screen.getByRole('button',{name:'Create my routine'}));
 const routine=JSON.parse(localStorage.getItem('cv-personal-routine:guest')!);expect(Object.keys(routine).sort()).toEqual(['created','focus','game','minutes','text']);expect(container.querySelectorAll('.routine-step-card')).toHaveLength(3);
 fireEvent.click(screen.getByRole('button',{name:'Schedule the next 7 days'}));expect(readPracticePlan('guest')).toHaveLength(7);
 tab('Week');const panel=screen.getByRole('tabpanel',{name:'Week'});expect(panel.querySelectorAll('.routine-day')).toHaveLength(7);
 const mark=within(panel).getAllByRole('button',{name:'Mark done'}).find(button=>!(button as HTMLButtonElement).disabled)!;fireEvent.click(mark);
 expect(readPracticePlan('guest').find(day=>day.date===localDate())?.done).toBe(true);expect(within(panel).getByRole('progressbar')).toHaveAttribute('aria-valuenow','1');
 tab('History');await waitFor(()=>expect(screen.getByRole('tabpanel',{name:'History'}).querySelectorAll('.routine-day')).toHaveLength(7));
 expect(within(screen.getByRole('tabpanel',{name:'History'})).getByRole('progressbar')).toHaveAttribute('aria-valuenow','1');
 tab('Plan');expect(screen.getByText('Routine saved on this browser.')).toBeVisible();expect(screen.getByRole('combobox',{name:'Your game'})).toHaveTextContent('Valorant');
});
it('shows a trainer CTA for an empty history and preserves custom filters',()=>{
 render(<LocaleProvider><TrainingHistory revision={0} active={false}/></LocaleProvider>);
 expect(screen.getByRole('link',{name:'Play the 30-second drill'})).toHaveAttribute('href','#practice');
 const filter=screen.getByRole('combobox',{name:'Main focus'});fireEvent.keyDown(filter,{key:'ArrowDown'});fireEvent.click(screen.getByRole('option',{name:'Tracking'}));expect(filter).toHaveTextContent('Tracking');
});
it('formats English dates day-first and calculates streaks across month boundaries',()=>{
 const date=new Date(2026,11,18,14,30);expect(practiceDate(date,'en')).toBe('18 Dec 2026');expect(practiceLocale('en')).toBe('en-GB');expect(practiceDate(date,'de')).toContain('18. Dez. 2026');
 expect(practiceStreak(new Set(['2026-11-29','2026-11-30','2026-12-01']),new Date(2026,11,1,12))).toBe(3);
 expect(practiceStreak(new Set(['2026-11-29','2026-11-30']),new Date(2026,11,1,12))).toBe(2);
});
it('does not migrate or overwrite existing scheduled days when switching tabs',()=>{
 writePracticePlan('guest',[{date:localDate(),game:'CS2',minutes:45,focus:'movement',done:true}]);const before=localStorage.getItem('cv-practice-plan:guest');mount();act(()=>tab('Week'));expect(localStorage.getItem('cv-practice-plan:guest')).toBe(before);
});
it('supports keyboard tab navigation without discarding the saved plan',async()=>{
 mount();fireEvent.click(screen.getByRole('button',{name:'Create my routine'}));const saved=localStorage.getItem('cv-personal-routine:guest');
 const plan=screen.getByRole('tab',{name:'Plan'});plan.focus();fireEvent.keyDown(plan,{key:'ArrowRight'});
 await waitFor(()=>expect(screen.getByRole('tab',{name:'Week'})).toHaveFocus());expect(screen.getByRole('tab',{name:'Week'})).toHaveAttribute('aria-selected','true');expect(localStorage.getItem('cv-personal-routine:guest')).toBe(saved);
});
it('opens and closes the routine selector with the keyboard while keeping its value',async()=>{
 mount();const select=screen.getByRole('combobox',{name:'Your game'});select.focus();fireEvent.keyDown(select,{key:'ArrowDown'});await waitFor(()=>expect(screen.getByRole('option',{name:'CS2'})).toBeInTheDocument());
 fireEvent.keyDown(screen.getByRole('option',{name:'CS2'}),{key:'Enter'});await waitFor(()=>expect(select).toHaveTextContent('CS2'));
 fireEvent.keyDown(select,{key:'ArrowDown'});await waitFor(()=>expect(screen.getByRole('option',{name:'Valorant'})).toBeInTheDocument());fireEvent.keyDown(screen.getByRole('option',{name:'Valorant'}),{key:'Escape'});await waitFor(()=>expect(screen.queryByRole('option',{name:'Valorant'})).toBeNull());expect(select).toHaveTextContent('CS2');
});
