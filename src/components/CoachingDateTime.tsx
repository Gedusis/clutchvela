import {useEffect,useId,useState} from 'react';
import { CalendarDays } from 'lucide-react';
import './coaching-date-time.css';
import {Calendar} from '@/components/ui/calendar';
import {Popover,PopoverTrigger,PopoverContent} from '@/components/ui/popover';
import {Button} from '@/components/ui/button';
import {useLocale} from '@/i18n/LocaleContext';
import {enGB,fr,de,es} from 'date-fns/locale';
import {localDate} from '@/lib/trainingPlan';
export function CoachingDateTime({value,onChange,label,required=false}:{value:string;onChange:(value:string)=>void;label:string;required?:boolean}){
 const {t,language}=useLocale(),id=useId(),[date,setDate]=useState(value.split('T')[0]),[time,setTime]=useState(value.split('T')[1]||''),[open,setOpen]=useState(false);
 useEffect(()=>{if(!value){setDate('');setTime('')}else{const [d,tm]=value.split('T');setDate(d);setTime(tm||'')}},[value]);
 const update=(d:string,tm:string)=>{setDate(d);setTime(tm);onChange(d&&tm?d+'T'+tm:'')};
 return <div className="coaching-date-time"><span>{label}</span><div><div><label htmlFor={id+'-date'}>{t('coachingPage.date')}</label><Popover open={open} onOpenChange={setOpen}><PopoverTrigger asChild><Button id={id+'-date'} type="button" variant="outline" aria-label={label+' · '+t('coachingPage.date')}><CalendarDays aria-hidden/>{date?new Intl.DateTimeFormat(language==='en'?'en-GB':language,{day:'2-digit',month:'short',year:'numeric'}).format(new Date(date+'T12:00:00')):t('studio.chooseDate')}</Button></PopoverTrigger><PopoverContent className="coaching-date-popover w-auto max-w-[calc(100vw-1rem)] overflow-x-auto p-2"><Calendar mode="single" locale={{en:enGB,fr,de,es}[language]} selected={date?new Date(date+'T12:00:00'):undefined} onSelect={day=>{if(day){update(localDate(day),time);setOpen(false)}}} initialFocus/></PopoverContent></Popover></div><div><label htmlFor={id+'-time'}>{t('coachingPage.time')}</label><input id={id+'-time'} type="time" required={required} value={time} onChange={event=>update(date,event.target.value)} aria-label={label+' · '+t('coachingPage.time')} lang={language==='en'?'en-GB':language}/></div></div></div>
}
