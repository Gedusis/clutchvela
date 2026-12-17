import {LANGUAGES,type LanguageCode} from '@/i18n/config';
import {localDate} from './trainingPlan';
export const practiceLocale=(language:LanguageCode)=>LANGUAGES.find(item=>item.code===language)!.intlLocale;
export function practiceDate(date:Date,language:LanguageCode,withTime=false){return date.toLocaleString(practiceLocale(language),{day:'numeric',month:'short',year:'numeric',...(withTime?{hour:'2-digit' as const,minute:'2-digit' as const,hour12:false}:{})})}
export function practiceStreak(completed:Set<string>,today=new Date()){
 const date=new Date(today.getFullYear(),today.getMonth(),today.getDate(),12);let count=0;
 if(!completed.has(localDate(date)))date.setDate(date.getDate()-1);
 while(completed.has(localDate(date))){count++;date.setDate(date.getDate()-1)}return count;
}
