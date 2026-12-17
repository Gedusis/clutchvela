import {useLayoutEffect,useRef} from 'react';
import {useLocale} from '@/i18n/LocaleContext';
import {motionReduced,productMotion} from '@/lib/productMotion';

/** Only the aria-hidden painted value counts. Live regions receive the exact total once. */
export function SummaryPrice({value,className='',formatted,announce=false}:{value:number;className?:string;formatted?:string;announce?:boolean}){
 const {formatPrice,currency,language}=useLocale(),exact=formatted??formatPrice(value);
 const visual=useRef<HTMLSpanElement>(null),flash=useRef<HTMLSpanElement>(null);
 const displayed=useRef(value),locale=useRef(currency+'|'+language);
 useLayoutEffect(()=>{
  const node=visual.current,key=currency+'|'+language,changedLocale=key!==locale.current;locale.current=key;
  if(!node||formatted!==undefined){displayed.current=value;return}
  let frame=0,highlight:Animation|undefined;
  const snap=()=>{cancelAnimationFrame(frame);highlight?.cancel();displayed.current=value;node.dataset.priceFrame=exact};
  const start=displayed.current;
  if(changedLocale||start===value||motionReduced()||document.hidden){snap();return}
  const timing=productMotion(node),duration=Math.max(150,Math.min(300,timing.base));
  let began:number|undefined;
  node.dataset.priceFrame=formatPrice(start);
  const tick=(time:number)=>{
   began??=time;const fraction=Math.min(1,(time-began)/duration),ease=1-Math.pow(1-fraction,3);
   displayed.current=start+(value-start)*ease;
   node.dataset.priceFrame=fraction===1?exact:formatPrice(displayed.current);
   if(fraction<1)frame=requestAnimationFrame(tick);
  };
  frame=requestAnimationFrame(tick);
  if(flash.current?.animate)highlight=flash.current.animate([{opacity:.65,transform:'scale(.96)'},{opacity:0,transform:'scale(1.05)'}],{duration:timing.fast,easing:timing.ease});
  const media=matchMedia('(prefers-reduced-motion: reduce)'),reduce=()=>{if(media.matches)snap()},hide=()=>{if(document.hidden)snap()};
  media.addEventListener('change',reduce);document.addEventListener('visibilitychange',hide);
  return()=>{cancelAnimationFrame(frame);highlight?.cancel();media.removeEventListener('change',reduce);document.removeEventListener('visibilitychange',hide)};
 },[value,exact,formatted,currency,language,formatPrice]);
 if(formatted!==undefined)return <span className={className}>{formatted}</span>;
 return <span className={`summary-price ${className}`} data-price-value={value} aria-live={announce?'polite':undefined} aria-atomic={announce||undefined}><span className="summary-price-value">{exact}</span><span ref={visual} className="summary-price-visual" data-price-frame={exact} aria-hidden="true"/><span ref={flash} className="summary-price-flash" aria-hidden="true"/></span>;
}
