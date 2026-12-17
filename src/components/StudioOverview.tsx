import {StepTimeline} from "./StepTimeline";
import {useLocale} from '@/i18n/LocaleContext';
import {Button} from '@/components/ui/button';
import {Accordion,AccordionContent,AccordionItem,AccordionTrigger} from '@/components/ui/accordion';
import {Crosshair,ArrowRight,Check,ShieldCheck,Route,Headset} from '@/components/icons/ClutchIcon';
export function StudioHero(){const {t}=useLocale();return <aside className="studio-hero-card"><Crosshair size={34}/><h2>{t('training.studioHero')}</h2><p>{t('training.fileLimit')}</p><Button asChild variant="outline" size="lg"><a href="#studio-upload">{t('training.studioCta')}<ArrowRight size={18}/></a></Button></aside>}
export function StudioOverview(){
 const {t}=useLocale(),copy=(key:string)=>t('training.'+key);
 return <div className="studio-overview"><section aria-labelledby="studio-steps-title"><span className="studio-eyebrow">{copy('eyebrow')}</span><h2 id="studio-steps-title">{copy('studioSteps')}</h2><StepTimeline steps={[1,2,3].map(step=>({title:copy('studioStep'+step),body:copy('studioStep'+step+'Body')}))}/></section><section className="studio-benefits" aria-labelledby="studio-benefits-title"><div><Route size={26}/><h2 id="studio-benefits-title">{copy('studioBenefits')}</h2><p>{copy('studioIntro')}</p></div><ul>{[1,2,3,4].map(item=><li key={item}><Check size={17}/><span>{copy('studioBenefit'+item)}</span></li>)}</ul></section><p className="studio-privacy"><ShieldCheck size={18}/><span>{copy('studioPrivacy')}</span></p>{/* TODO(content): Add confirmed package pricing, review turnaround and follow-up scope before advertising specific offers. */}</div>;
}
export function StudioFaq(){const {t}=useLocale(),copy=(key:string)=>t('training.'+key);return <section className="studio-faq" aria-labelledby="studio-faq-title"><div><Headset size={24}/><h2 id="studio-faq-title">{copy('studioFaq')}</h2></div><Accordion type="single" collapsible>{[1,2,3].map(item=><AccordionItem value={String(item)} key={item}><AccordionTrigger>{copy('studioQ'+item)}</AccordionTrigger><AccordionContent>{copy('studioA'+item)}</AccordionContent></AccordionItem>)}</Accordion></section>}
