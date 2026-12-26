import {useEffect,useRef,useState} from 'react';
import {supabase} from '@/integrations/supabase/client';
import {boundedRead} from '@/lib/boundedRead';

type CodeState={valid:true;kind:'friend'|'promo';code:string;pct:number};
type CodeError='unavailable'|'invalid'|'signin'|'pending';
export function useCheckoutFriendCode(buyer?:string){
  const [code,setCodeValue]=useState(''),[status,setStatus]=useState<CodeState|null>(null),[checking,setChecking]=useState(false),[error,setError]=useState<CodeError|null>(null);
  const request=useRef<AbortController|null>(null);
  useEffect(()=>{
    setChecking(false);setStatus(null);setError(null);
    return ()=>request.current?.abort();
  },[buyer]);
  const setCode=(value:string)=>{request.current?.abort();setCodeValue(value.toUpperCase());setStatus(null);setError(null);setChecking(false);};
  const apply=async()=>{
    const value=code.trim().toUpperCase();if(!value||checking)return;
    const controller=new AbortController();request.current?.abort();request.current=controller;setChecking(true);setError(null);setStatus(null);
    try{
      const {data,error:failure}=await boundedRead(signal=>supabase.rpc('lookup_checkout_code',{_code:value}).abortSignal(signal),controller.signal);
      if(controller.signal.aborted)return;
      if(failure)throw failure;
      const row=Array.isArray(data)?data[0]:null;
      if(!row?.valid){
        setError(row?.reason==='signin'||row?.reason==='pending'?row.reason:'invalid');
        return;
      }
      if(!['friend','promo'].includes(row.kind)||!Number.isInteger(row.discount_percent)||row.discount_percent<=0||row.discount_percent>100){setError('invalid');return;}
      setStatus({valid:true,kind:row.kind,code:value,pct:row.discount_percent});
    }catch{if(!controller.signal.aborted)setError('unavailable');}
    finally{if(!controller.signal.aborted)setChecking(false);}
  };
  return {code,setCode,apply,checking,error,status:status?.code===code.trim().toUpperCase()?status:null};
}
