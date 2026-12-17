import type {ReactNode} from 'react';
import {Check} from '@/components/icons/ClutchIcon';
import {useLocale} from '@/i18n/LocaleContext';
import {localDate} from '@/lib/trainingPlan';
import {practiceDate,practiceLocale,practiceStreak} from '@/lib/practiceDates';
export function PracticeWeekStrip({dates,completed,children}:{dates:Date[];completed:Set<string>;children?:(date:Date,key:string)=>ReactNode}){
 const {t,language}=useLocale(),count=dates.filter(date=>completed.has(localDate(date))).length;
 return <div className="routine-week"><div className="routine-week-summary"><span>{t('training.streak')}: <b>{practiceStreak(completed)}</b> {t('training.days')}</span><span>{t('training.weeklyProgress')}: <b>{count}/7</b></span></div><div className="routine-week-progress" role="progressbar" aria-label={t('training.weeklyProgress')} aria-valuemin={0} aria-valuemax={7} aria-valuenow={count}><span style={{transform:'scaleX('+count/7+')'}}/></div><div className="routine-week-strip" role="list" aria-label={t('training.calendar')}>{dates.map(date=>{const key=localDate(date),done=completed.has(key);return <div role="listitem" key={key} className={'routine-day'+(done?' is-done':'')} data-today={key===localDate()}><div className="routine-day-date"><time dateTime={key} title={practiceDate(date,language)} aria-current={key===localDate()?'date':undefined}><span>{date.toLocaleDateString(practiceLocale(language),{weekday:'short'})}</span><b>{date.toLocaleDateString(practiceLocale(language),{day:'2-digit',month:'2-digit'})}</b></time>{done&&<><Check size={16}/><span className="sr-only">{t('finish.completed')}</span></>}</div>{children?.(date,key)}</div>})}</div></div>;
}
