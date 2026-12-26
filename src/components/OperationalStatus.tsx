import {useEffect,useState} from 'react';
import {supabase} from '@/integrations/supabase/client';
import {useLocale} from '@/i18n/LocaleContext';
import {Button} from './ui/button';
import {StatePanel} from './StatePanel';
type Status={backend:boolean;payments:'test'|'live'|'paused'|'missing';webhook:boolean;email:boolean;checkedAt:string};
export function OperationalStatus(){
 const {t,language}=useLocale(),[status,setStatus]=useState<Status|null>(null),[error,setError]=useState(false),[busy,setBusy]=useState(false),[retry,setRetry]=useState(0);
 useEffect(()=>{let active=true;const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),12000);setBusy(true);setError(false);
  void(async()=>{try{const {data,error}=await supabase.functions.invoke('operational-status',{body:{},signal:controller.signal});if(error||!data||typeof data.backend!=='boolean'||!['test','live','paused','missing'].includes(data.payments)||typeof data.webhook!=='boolean'||typeof data.email!=='boolean'||!Number.isFinite(Date.parse(data.checkedAt)))throw Error('Unavailable');if(active)setStatus(data as Status);}catch{if(active){setStatus(null);setError(true);}}finally{clearTimeout(timeout);if(active)setBusy(false);}})();
  return()=>{active=false;controller.abort();clearTimeout(timeout);};
 },[retry]);
 return <section aria-labelledby="operational-title" className="mt-8 rounded-2xl border border-border bg-card/60 p-5 sm:p-6"><div className="flex flex-wrap items-center justify-between gap-3"><h2 id="operational-title" className="text-xl font-bold">{t('polish.diagnostics')}</h2><Button variant="outline" disabled={busy} onClick={()=>setRetry(value=>value+1)}>{t(busy?'common.loading':'polish.refresh')}</Button></div><p className="my-4 max-w-3xl text-sm text-muted-foreground">{t('polish.configHint')}</p>{error&&<StatePanel error body={t('polish.unavailable')}/>}<div aria-busy={busy} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{status&&[['backend',status.backend?'ready':'missing'],['payments',status.payments==='missing'?'missing':status.payments],['webhook',status.webhook?'ready':'missing'],['email',status.email?'ready':'missing']].map(([key,value])=><div key={key} className="min-w-0 rounded-xl border border-border bg-background/50 p-4"><h3 className="text-sm text-muted-foreground">{t('polish.'+key)}</h3><p className="mt-2 font-semibold">{t('polish.'+value)}</p></div>)}</div>{status&&<p className="mt-4 text-xs text-muted-foreground">{t('polish.checked')}: <time dateTime={status.checkedAt}>{new Date(status.checkedAt).toLocaleString(language)}</time></p>}</section>;
}
