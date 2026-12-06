import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {useLocale} from '@/i18n/LocaleContext';
import {workflowQueue,nextStep,type QueueView} from '@/lib/orderWorkflow';
import type {OrderRow} from '@/lib/orderHelpers';
import {Button} from './ui/button';
import {StatePanel} from './StatePanel';
function useMinute(){const [now,setNow]=useState(Date.now);useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),60000);return()=>clearInterval(timer);},[]);return now;}
export function OrderWorkflow({orders}:{orders:OrderRow[]}){
 const {t}=useLocale(),now=useMinute(),[view,setView]=useState<QueueView>('waiting'),[limit,setLimit]=useState(10),rows=workflowQueue(orders,view,now);
 return <section aria-labelledby="workflow-title" className="mt-8 rounded-2xl border border-border bg-card/60 p-5 sm:p-6"><h2 id="workflow-title" className="mb-4 text-xl font-bold">{t('workflow.title')}</h2><div className="mb-5 flex flex-wrap gap-2" role="group" aria-label={t('workflow.title')}>{(['waiting','active','overdue'] as QueueView[]).map(key=><Button key={key} variant={view===key?'default':'outline'} aria-pressed={view===key} onClick={()=>{setView(key);setLimit(10);}}>{t('workflow.'+key)} ({workflowQueue(orders,key,now).length})</Button>)}</div>{rows.length===0?<StatePanel body={t('workflow.empty')}/>:<ul className="space-y-2">{rows.slice(0,limit).map(order=><li key={order.id}><Link to={'/orders/'+order.id} className="block rounded-xl border border-border bg-background/40 p-4 transition hover:border-accent/60"><div className="flex flex-wrap justify-between gap-2 text-sm"><b className="font-mono">{order.order_number}</b><span>{order.game==='cs2'?'CS2':'Valorant'} · {order.region} · {order.mode}</span></div><p className="mt-2 text-sm [overflow-wrap:anywhere]">{order.from_rank} → {order.to_rank}</p>{order.eta_at&&<time dateTime={order.eta_at} className="mt-2 block text-xs text-muted-foreground">ETA: {new Date(order.eta_at).toLocaleString()}</time>}</Link></li>)}</ul>}{rows.length>limit&&<Button className="mt-4" variant="outline" onClick={()=>setLimit(value=>value+10)}>{t('workflow.more')}</Button>}</section>;
}
export function OrderNextStep({order,canReview}:{order:OrderRow;canReview:boolean}){
 const {t}=useLocale(),now=useMinute(),state=nextStep(order,now);
 const href=state==='payment'?'/checkout/success/'+order.id:state==='completed'&&canReview?'#order-review':'#order-chat';
 return <section aria-labelledby="next-step-title" className="mb-6 rounded-2xl border border-accent/30 bg-card/70 p-5 sm:p-6"><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-accent">{t('workflow.next')}</p><h2 id="next-step-title" className="text-xl font-bold">{t('workflow.'+state)}</h2><p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{t('workflow.'+state+'Body')}</p><Button asChild variant="outline" className="mt-4">{state==='payment'?<Link to={href}>{t('workflow.check')}</Link>:<a href={href}>{t(state==='completed'&&canReview?'workflow.review':'workflow.chat')}</a>}</Button></section>;
}
