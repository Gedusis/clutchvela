import {lazy,Suspense,useState} from 'react';
import {Tabs,TabsContent,TabsList,TabsTrigger} from '@/components/ui/tabs';
import {useLocale} from '@/i18n/LocaleContext';
import {RoutineBuilder} from './RoutineBuilder';
import {PracticeCalendar} from './PracticeCalendar';
const TrainingHistory=lazy(()=>import('./TrainingHistory'));
export function MyRoutine({revision}:{revision:number}){
 const {t}=useLocale(),[tab,setTab]=useState('plan');
 return <section id="my-routine" className="my-routine" aria-labelledby="my-routine-title"><h2 id="my-routine-title">{t('training.myRoutine')}</h2><Tabs value={tab} onValueChange={setTab}><TabsList className="routine-tabs-list" aria-label={t('training.myRoutine')}>{['plan','week','history'].map(value=><TabsTrigger key={value} value={value}>{t('training.tab'+value[0].toUpperCase()+value.slice(1))}</TabsTrigger>)}</TabsList><TabsContent value="plan" forceMount hidden={tab!=='plan'}><RoutineBuilder/></TabsContent><TabsContent value="week" forceMount hidden={tab!=='week'}><PracticeCalendar revision={revision} onPlan={()=>setTab('plan')}/></TabsContent><TabsContent value="history" forceMount hidden={tab!=='history'}><Suspense fallback={<p role="status">{t('common.loading')}</p>}><TrainingHistory revision={revision} active={tab==='history'}/></Suspense></TabsContent></Tabs><details className="routine-tips"><summary>{t('training.weekTitle')}</summary><p>{t('training.weekBody')}</p><p>{t('training.measure')}</p></details></section>;
}
