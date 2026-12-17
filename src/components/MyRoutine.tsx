import {ChevronDown} from "@/components/icons/ClutchIcon";
import {motionReduced,productMotion} from "@/lib/productMotion";
import {lazy,Suspense,useState,useRef,useLayoutEffect} from 'react';
import {Tabs,TabsContent,TabsList,TabsTrigger} from '@/components/ui/tabs';
import {useLocale} from '@/i18n/LocaleContext';
import {RoutineBuilder} from './RoutineBuilder';
import {PracticeCalendar} from './PracticeCalendar';
const TrainingHistory=lazy(()=>import('./TrainingHistory'));
export function MyRoutine({revision}:{revision:number}){
 const {t}=useLocale(),[tab,setTab]=useState('plan');
 const list=useRef<HTMLDivElement>(null),indicator=useRef<HTMLSpanElement>(null);
 useLayoutEffect(()=>{const root=list.current,node=indicator.current;if(!root||!node)return;let animation:Animation|undefined;
 const place=()=>{const selected=root.querySelector<HTMLElement>('[role=tab][data-state=active]');if(!selected||!selected.offsetWidth)return;const from=getComputedStyle(node).transform,scale=selected.offsetWidth/100,next='translateX('+selected.offsetLeft+'px) scaleX('+scale+')';node.style.transform=next;node.style.opacity='1';node.style.borderRadius=(6/scale)+'px / 6px';animation?.cancel();if(from!=='none'&&from!==next&&!motionReduced()&&node.animate){const timing=productMotion(root);animation=node.animate([{transform:from},{transform:next}],{duration:timing.base,easing:timing.ease})}};
 place();const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(place);observer?.observe(root);window.addEventListener('resize',place);return()=>{animation?.cancel();observer?.disconnect();window.removeEventListener('resize',place)};
 },[tab]);
 return <section id="my-routine" className="my-routine" aria-labelledby="my-routine-title"><h2 id="my-routine-title">{t('training.myRoutine')}</h2><Tabs value={tab} onValueChange={setTab}><TabsList ref={list} className="routine-tabs-list" aria-label={t('training.myRoutine')}><span ref={indicator} className="routine-tab-indicator" aria-hidden="true"/>{['plan','week','history'].map(value=><TabsTrigger key={value} value={value}>{t('training.tab'+value[0].toUpperCase()+value.slice(1))}</TabsTrigger>)}</TabsList><TabsContent value="plan" forceMount hidden={tab!=='plan'}><RoutineBuilder/></TabsContent><TabsContent value="week" forceMount hidden={tab!=='week'}><PracticeCalendar revision={revision} onPlan={()=>setTab('plan')}/></TabsContent><TabsContent value="history" forceMount hidden={tab!=='history'}><Suspense fallback={<p role="status">{t('common.loading')}</p>}><TrainingHistory revision={revision} active={tab==='history'}/></Suspense></TabsContent></Tabs><details className="routine-tips"><summary>{t('training.weekTitle')}<ChevronDown size={17}/></summary><p>{t('training.weekBody')}</p><p>{t('training.measure')}</p></details></section>;
}
