import {useState} from 'react';
import {useLocale} from '@/i18n/LocaleContext';
import {Button} from '@/components/ui/button';

export function CopyValue({value,label}:{value:string;label:string}){
 const {t}=useLocale();
 const [status,setStatus]=useState<'idle'|'pending'|'done'|'error'>('idle');
 async function copy(){
   setStatus('pending');
   try{await navigator.clipboard.writeText(value);setStatus('done')}
   catch{setStatus('error')}
 }
 return <div className="flex min-w-0 flex-wrap items-center justify-center gap-2 text-sm">
   <span>{label}</span>
   <code className="select-all break-all">{value}</code>
   <Button type="button" className="min-h-11" variant="outline" disabled={status==='pending'} onClick={copy}>
     {t(status==='error'?'common.tryAgain':'orderGuide.copy')}
   </Button>
   {status!=="idle" && <span role="status">{status==='done'?t('orderGuide.copied'):status==='error'?t('orderGuide.manual'):''}</span>}
 </div>;
}
