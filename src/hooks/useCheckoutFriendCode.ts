import {useEffect,useRef,useState} from 'react';
import {supabase} from '@/integrations/supabase/client';
import {boundedRead} from '@/lib/boundedRead';

type CodeState={valid:true;code:string;pct:number};
export function useCheckoutFriendCode(){
  const [code,setCodeValue]=useState(''),[status,setStatus]=useState<CodeState|null>(null),[checking,setChecking]=useState(false),[error,setError]=useState<'unavailable'|'invalid'|null>(null);
  const request=useRef<AbortController|null>(null),version=useRef(0);
  useEffect(()=>()=>{version.current++;request.current?.abort();},[]);
  const setCode=(value:string)=>{version.current++;request.current?.abort();setCodeValue(value.toUpperCase());setStatus(null);setError(null);setChecking(false);};
  const apply=async()=>{
    const value=code.trim().toUpperCase();if(!value||checking)return;
    const current=++version.current,controller=new AbortController();request.current?.abort();request.current=controller;setChecking(true);setError(null);setStatus(null);
    try{
      const {data,error:failure}=await boundedRead(signal=>supabase.rpc('lookup_friend_code',{_code:value}).abortSignal(signal),controller.signal);
      if(version.current!==current)return;
      if(failure)throw failure;
      const row=Array.isArray(data)?data[0]:null;
      if(!row?.valid||!Number.isFinite(row.discount_percent)||row.discount_percent<=0||row.discount_percent>100){setError('invalid');return;}
      setStatus({valid:true,code:value,pct:row.discount_percent});
    }catch{if(version.current===current)setError('unavailable');}
    finally{if(version.current===current)setChecking(false);}
  };
  return {code,setCode,apply,checking,error,status:status?.code===code.trim().toUpperCase()?status:null};
}
