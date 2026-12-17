import {lazy,Suspense,useEffect,useState} from 'react';
const TrainingChart=lazy(()=>import('./TrainingChart'));
import {readTrainingResults,type TrainingResult} from '@/lib/trainingResults';
import {readPracticePlan,localDate} from '@/lib/trainingPlan';
import {practiceDate} from '@/lib/practiceDates';
import {useAuth} from '@/hooks/useAuth';
import {useLocale} from '@/i18n/LocaleContext';
import {Select,SelectContent,SelectItem,SelectTrigger,SelectValue} from '@/components/ui/select';
import {Button} from '@/components/ui/button';
import {Crosshair,ArrowRight} from '@/components/icons/ClutchIcon';
import {PracticeWeekStrip} from './PracticeWeekStrip';
function HistoryResults({revision,active}:{revision:number;active:boolean}){
 const {user}=useAuth(),{t,language}=useLocale(),copy=(key:string)=>t('training.'+key),owner=user?.id||'guest';
 const [results,setResults]=useState<TrainingResult[]>(()=>readTrainingResults(owner)),[plans,setPlans]=useState(()=>readPracticePlan(owner)),[mode,setMode]=useState('flick'),[device,setDevice]=useState('pointer');
 useEffect(()=>{const refresh=()=>{setResults(readTrainingResults(owner));setPlans(readPracticePlan(owner))};refresh();window.addEventListener('cv-practice-plan',refresh);window.addEventListener('storage',refresh);return()=>{window.removeEventListener('cv-practice-plan',refresh);window.removeEventListener('storage',refresh)}},[owner,revision]);
 const dates=Array.from({length:7},(_,i)=>{const now=new Date();return new Date(now.getFullYear(),now.getMonth(),now.getDate()-6+i,12)}),completed=new Set([...results.map(item=>localDate(new Date(item.at))),...plans.filter(day=>day.done).map(day=>day.date)]);
 const selected=results.filter(item=>item.mode===mode&&item.device===device),data=selected.slice(-20).map((item,i)=>({session:i+1,accuracy:item.accuracy}));
 return <section id="training-history" className="routine-panel"><h3 className="text-lg font-bold">{copy('history')}</h3><p className="mb-5 mt-2 text-xs text-muted-foreground">{copy('localResults')}</p><PracticeWeekStrip dates={dates} completed={completed}>{(_date,key)=>{const count=results.filter(item=>localDate(new Date(item.at))===key).length;return <p className="mt-3 text-xs text-muted-foreground">{count} {copy('sessions')}</p>}}</PracticeWeekStrip><div className="routine-history-filters"><Select value={mode} onValueChange={setMode}><SelectTrigger aria-label={copy('mainFocus')} className="routine-select"><SelectValue/></SelectTrigger><SelectContent className="routine-select-content">{['flick','tracking'].map(value=><SelectItem key={value} value={value}>{copy(value)}</SelectItem>)}</SelectContent></Select><Select value={device} onValueChange={setDevice}><SelectTrigger aria-label={copy('inputDevice')} className="routine-select"><SelectValue/></SelectTrigger><SelectContent className="routine-select-content">{['pointer','touch'].map(value=><SelectItem key={value} value={value}>{copy(value)}</SelectItem>)}</SelectContent></Select></div>{data.length?active&&<div className="h-52 w-full"><Suspense fallback={<p role="status">{t('common.loading')}</p>}><TrainingChart data={data}/></Suspense></div>:<div className="routine-empty"><Crosshair size={30} aria-hidden="true"/><h4>{copy('emptyTitle')}</h4><p>{copy('emptyBody')}</p><Button asChild variant="hero"><a href="#practice">{copy('playDrill')}<ArrowRight size={16}/></a></Button></div>}<div className="mt-4 max-h-52 overflow-auto">{selected.slice(-10).reverse().map(item=><div key={item.id} className="flex flex-wrap justify-between gap-3 border-t border-border py-3 text-xs"><time dateTime={item.at}>{practiceDate(new Date(item.at),language,true)}</time><span>{item.mode==='flick'?item.hits+' '+copy('hits')+' · ':''}{item.accuracy}%</span></div>)}</div></section>;
}
export default function TrainingHistory({revision,active=true}:{revision:number;active?:boolean}){const {user}=useAuth();return <HistoryResults key={user?.id||'guest'} revision={revision} active={active}/>}
