import {COACHING_PLANS,coachingQuote,type CoachingPlan} from '@/data/coachingPackages';
import {useLocale} from '@/i18n/LocaleContext';

export function CoachingPriceChart({selected,onSelect}:{selected:CoachingPlan;onSelect:(plan:CoachingPlan)=>void}){
 const {t,formatPrice}=useLocale();
 return <div className="session-rates" role="group" aria-label={t('coachingPage.plans')}>
   {COACHING_PLANS.map(plan=>{
     const quote=coachingQuote(plan);
     return <button type="button" key={plan} aria-pressed={selected===plan} onClick={()=>onSelect(plan)}>
       <span>{t('coachingPage.'+plan)}<small>{quote.sessions} × {quote.minutes} min</small></span>
       <strong>{formatPrice(quote.total)}</strong>
     </button>
   })}
 </div>;
}
