import {COACHING_PLANS,coachingQuote,type CoachingPlan} from '@/data/coachingPackages';
import {useLocale} from '@/i18n/LocaleContext';

export function CoachingPriceChart({selected,onSelect}:{selected:CoachingPlan;onSelect:(plan:CoachingPlan)=>void}){
 const {t,formatPrice,language}=useLocale();
 return <div className="session-rates" role="group" aria-label={t('coachingPage.sessionOptions')}>
   {COACHING_PLANS.map(plan=>{
     const quote=coachingQuote(plan);
     return <button type="button" key={plan} aria-pressed={selected===plan} onClick={()=>onSelect(plan)}>
       <span className="session-choice" aria-hidden="true"/>
       <span className="session-name">{t('coachingPage.'+plan)}</span>
       <span className="session-duration">{quote.sessions} × {quote.minutes} min</span>
       {plan!=='demo' && quote.saving>0 && <span className="coaching-saving">
         {t('coachingPage.save',{percent:(quote.saving*100).toLocaleString(language)})}
       </span>}
       <strong>{formatPrice(quote.total)}</strong>
     </button>
   })}
 </div>;
}
