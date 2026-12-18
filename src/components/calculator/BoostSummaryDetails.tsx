import {useId} from 'react';
import {Popover,PopoverTrigger,PopoverContent,PopoverClose} from '@/components/ui/popover';
import {SummaryPrice} from './SummaryPrice';
export {SummaryPrice} from './SummaryPrice';
import {Link} from 'react-router-dom';
import { CreditCard, Gift, Headphones, Route, ShieldCheck, Globe, Users, Info, X } from '@/components/icons/ClutchIcon';
import {useBoostersOnline} from '@/components/BoostersOnline';
import {formatEUR,getAddOns,type CalcInput} from '@/data/pricing';
import {useLocale} from '@/i18n/LocaleContext';
import {summaryLines} from './summaryLines';
import './boost-summary.css';

export function PriceInformation(){
 const {t}=useLocale(),id=useId();
 return <Popover><PopoverTrigger asChild><button type="button" className="price-info-trigger" aria-label={t('boostControls.about',{name:t('boostSummary.breakdown')})}><Info size={16} aria-hidden="true"/></button></PopoverTrigger>
 <PopoverContent className="commerce-type price-info-popover" aria-labelledby={id}>
  <h3 id={id}>{t('boostSummary.breakdown')}</h3><p>{t('boostSummary.rounding')}</p><p>{t('boostSummary.checkoutNote')}</p>
  <PopoverClose className="price-info-close" aria-label={t('boostControls.close')}><X size={16} aria-hidden="true"/></PopoverClose>
 </PopoverContent></Popover>;
}

export function BoostPriceBreakdown({input}:{input:CalcInput}){
 const {t,currency,language,currencies,languages}=useLocale();const options=getAddOns(input.game);
 const rate=currencies.find(option=>option.code===currency)!.rate;
 const money=new Intl.NumberFormat(languages.find(option=>option.code===language)!.intlLocale,{style:'currency',currency,maximumFractionDigits:2});
 return <section className="boost-price-breakdown" aria-label={t('boostSummary.breakdown')}>
  <div className="boost-breakdown-heading"><span>{t('boostSummary.breakdown')}</span><PriceInformation/></div>
  <dl>{summaryLines(input,rate).map(line=><div key={line.id} data-price-line={line.id}><dt>{line.addOnId?t(options.find(option=>option.id===line.addOnId)!.labelKey):t(line.key,line.values)}</dt><dd>{line.id==='base'?'':'+'}<SummaryPrice value={line.cents/100} formatted={money.format(line.cents/100)}/></dd></div>)}</dl>
  <div className="boost-selection-meta"><span><Globe size={14} aria-hidden="true"/>{t('calculator.region')}: <b>{input.region}</b></span><span><Users size={14} aria-hidden="true"/>{t('calculator.boostMode')}: <b>{t(input.mode==='duo'?'calculator.duo':'calculator.solo')}</b></span></div>
 </section>;
}

export function BoostAvailability(){
 const count=useBoostersOnline(),{t}=useLocale();
 const available=typeof count==='number'&&Number.isInteger(count)&&count>0;
 return available?<Link className="boost-availability" data-available="true" to="/contact" aria-live="polite"><span aria-hidden="true"/>{count} {t('boostersOnline.suffix')}<Headphones size={14} aria-hidden="true"/></Link>:<span className="booster-idle" aria-live="polite"><span aria-hidden="true"/>{t('boostersOnline.ordersOpen')}</span>;
}

export function SummaryTrust(){
 const {t}=useLocale();
 return <ul className="boost-summary-trust" aria-label={t('boostSummary.included')}>
  <li><CreditCard aria-hidden="true"/><span>{t('boostSummary.payment')}</span></li>
  <li><Route aria-hidden="true"/><span>{t('boostSummary.tracking')}</span></li>
  <li><Gift aria-hidden="true"/><span>{t('boostSummary.tokens')}</span></li>
 </ul>;
}

export function BoostNextSteps(){
 const {t}=useLocale();
 return <section className="boost-next-steps" aria-labelledby="boost-next-title">
  <div className="boost-next-heading"><div><p>{t('boostSummary.nextEyebrow')}</p><h2 id="boost-next-title">{t('boostSummary.nextTitle')}</h2></div><Link to="/contact"><Headphones size={16} aria-hidden="true"/>{t('boostSummary.help')}</Link></div>
  <ol>{['checkout','assignment','progress'].map((step,index)=><li key={step}><span aria-hidden="true">0{index+1}</span><div><h3>{t('boostSummary.'+step+'Title')}</h3><p>{t('boostSummary.'+step+'Text')}</p></div></li>)}</ol>
  <div className="boost-policy-links"><ShieldCheck size={16} aria-hidden="true"/><Link to="/refund-policy">{t('checkout.refundPolicy')}</Link><Link to="/terms">{t('checkout.termsOfService')}</Link><Link to="/privacy">{t('checkout.privacyNotice')}</Link></div>
 </section>;
}
