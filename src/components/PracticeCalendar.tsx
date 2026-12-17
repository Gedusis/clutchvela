import {useEffect,useState} from 'react';
import {ChevronLeft,ChevronRight} from 'lucide-react';
import {useAuth} from '@/hooks/useAuth';
import {useLocale} from '@/i18n/LocaleContext';
import {Button} from '@/components/ui/button';
import {localDate,readPracticePlan,writePracticePlan,type PlannedPractice} from '@/lib/trainingPlan';
import {readTrainingResults} from '@/lib/trainingResults';
import {practiceDate} from '@/lib/practiceDates';
import {PracticeWeekStrip} from './PracticeWeekStrip';
function Calendar({revision=0,onPlan}:{revision?:number;onPlan?:()=>void}){
 const {user}=useAuth(),{t,language}=useLocale(),owner=user?.id||'guest';
 const [days,setDays]=useState<PlannedPractice[]>(()=>readPracticePlan(owner)),[results,setResults]=useState(()=>readTrainingResults(owner)),[offset,setOffset]=useState(0),[error,setError]=useState(false);
 useEffect(()=>{const refresh=()=>{setDays(readPracticePlan(owner));setResults(readTrainingResults(owner))};refresh();window.addEventListener('cv-practice-plan',refresh);window.addEventListener('storage',refresh);return()=>{window.removeEventListener('cv-practice-plan',refresh);window.removeEventListener('storage',refresh)}},[owner,revision]);
 const today=new Date(),dates=Array.from({length:7},(_,i)=>new Date(today.getFullYear(),today.getMonth(),today.getDate()+offset*7+i,12));
 const completed=new Set([...days.filter(day=>day.done).map(day=>day.date),...results.map(result=>localDate(new Date(result.at)))]);
 function toggle(day:PlannedPractice){try{const next=days.map(item=>item.date===day.date?{...item,done:!item.done}:item);writePracticePlan(owner,next);setDays(next);setError(false)}catch{setError(true)}}
 return <section id="practice-calendar" className="routine-panel"><div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-lg font-bold">{t('finish.practiceCalendar')}</h3><p className="mt-2 text-sm text-muted-foreground">{t('finish.calendarIntro')}</p></div><div className="flex items-center gap-2"><Button size="icon" variant="outline" disabled={offset<=-4} aria-label={t('finish.previousWeek')} onClick={()=>setOffset(value=>value-1)}><ChevronLeft size={18}/></Button><Button variant="ghost" onClick={()=>setOffset(0)}>{t('finish.thisWeek')}</Button><Button size="icon" variant="outline" disabled={offset>=4} aria-label={t('finish.nextWeek')} onClick={()=>setOffset(value=>value+1)}><ChevronRight size={18}/></Button></div></div><p className="mb-4 text-sm font-medium" aria-live="polite">{practiceDate(dates[0],language)} – {practiceDate(dates[6],language)}</p><PracticeWeekStrip dates={dates} completed={completed}>{(_date,key)=>{const day=days.find(item=>item.date===key);return day?<><p className="mt-3 text-xs font-bold">{day.game}</p><p className="my-2 text-xs text-muted-foreground">{day.minutes} min · {t('training.'+day.focus+'Focus')}</p><Button variant={day.done?'secondary':'outline'} className="h-auto min-h-11 w-full whitespace-normal px-2 py-2 text-xs" disabled={key>localDate()} aria-pressed={day.done} onClick={()=>toggle(day)}>{t(day.done?'finish.completed':'finish.markDone')}</Button></>:<p className="mt-3 text-xs text-muted-foreground">{t('finish.restDay')}</p>}}</PracticeWeekStrip>{!days.length&&<Button asChild variant="outline" className="mt-5"><a href="#routine-builder" onClick={onPlan}>{t('finish.planWeek')}</a></Button>}{error&&<p role="alert" className="mt-4 text-sm text-destructive">{t('training.saveError')}</p>}<p className="mt-4 text-xs text-muted-foreground">{t('training.localResults')}</p></section>;
}
export function PracticeCalendar(props:{revision?:number;onPlan?:()=>void}){const {user}=useAuth();return <Calendar key={user?.id||'guest'} {...props}/>}
