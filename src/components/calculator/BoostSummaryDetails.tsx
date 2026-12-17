import {useEffect,useRef} from 'react';
import {Link} from 'react-router-dom';
import { CreditCard, Gift, Headphones, Route, ShieldCheck } from '@/components/icons/ClutchIcon';
import {useBoostersOnline} from '@/components/BoostersOnline';
import {formatEUR,getAddOns,type CalcInput} from '@/data/pricing';
import {useLocale} from '@/i18n/LocaleContext';
import {summaryLines} from './summaryLines';
import './boost-summary.css';

export function SummaryPrice({value,className='',formatted,announce=false}:{value:number;className?:string;formatted?:string;announce?:boolean}){
 const ref=useRef<HTMLSpanElement>(null);
 useEffect(()=>{
  if(matchMedia('(prefers-reduced-motion: reduce)').matches||!ref.current?.animate)return;
  const animation=ref.current.animate([{opacity:.55,transform:'translateY(3px)'},{opacity:1,transform:'translateY(0)'}],{duration:240,easing:'ease-out'});
  return()=>animation.cancel();
 },[value]);
 // The authoritative amount updates immediately; animation never shows a stale intermediate price.
 return <span ref={ref} className={className} aria-live={announce?'polite':undefined} aria-atomic={announce||undefined}>{formatted??formatEUR(value)}</span>;
}

export function BoostPriceBreakdown({input}:{input:CalcInput}){
 const {t,currency,language,currencies,languages}=useLocale();const options=getAddOns(input.game);
 const rate=currencies.find(option=>option.code===currency)!.rate;
 const money=new Intl.NumberFormat(languages.find(option=>option.code===language)!.intlLocale,{style:'currency',currency,maximumFractionDigits:2});
 return <section className="boost-price-breakdown" aria-label={t('boostSummary.breakdown')}>
  <div className="boost-selection-meta"><span>{t('calculator.region')}: <b>{input.region}</b></span><span>{t('calculator.boostMode')}: <b>{t(input.mode==='duo'?'calculator.duo':'calculator.solo')}</b></span></div>
  <dl>{summaryLines(input,rate).map(line=><div key={line.id} data-price-line={line.id}><dt>{line.addOnId?t(options.find(option=>option.id===line.addOnId)!.labelKey):t(line.key,line.values)}</dt><dd>{line.id==='base'?'':'+'}<SummaryPrice value={line.cents/100} formatted={money.format(line.cents/100)}/></dd></div>)}</dl>
  <p className="boost-rounding-note">{t('boostSummary.rounding')}</p>
  <p>{t('boostSummary.checkoutNote')}</p>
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
