import {useCallback,useEffect,useId,useLayoutEffect,useRef,type ReactNode} from 'react';
import {motionReduced,productMotion} from '@/lib/productMotion';
import './boost-controls.css';

/** Arrow keys focus ordinary buttons; only Enter/Space commits a choice. */
export function SegmentedControl<T extends string>({label,value,onChange,options,className=''}:{
 label:string;value:T;onChange:(value:T)=>void;
 options:{value:T;label:string;icon?:ReactNode;hint?:string;badge?:string}[];className?:string;
}){
 const id=useId();
 const ref=useRef<HTMLDivElement>(null),indicator=useRef<HTMLSpanElement>(null),tone=useRef<HTMLSpanElement>(null);
 const animation=useRef<Animation>(),colorAnimation=useRef<Animation>(),iconAnimation=useRef<Animation>();
 const previous=useRef(value),lastColor=useRef('');
 const keys=options.map(option=>option.value).join('|');
 const place=useCallback((animate=false)=>{
  const root=ref.current,node=indicator.current,selected=root?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');
  if(!root||!node||!selected)return;
  const from=getComputedStyle(node).transform;
  const next=`translate3d(${selected.offsetLeft}px,${selected.offsetTop}px,0) scale(${selected.offsetWidth/100},${selected.offsetHeight/48})`;
  const color=getComputedStyle(node).backgroundColor,timing=productMotion(root);
  animation.current?.cancel();colorAnimation.current?.cancel();
  node.style.borderRadius=`${8/(selected.offsetWidth/100||1)}px / ${8/(selected.offsetHeight/48||1)}px`;
  node.style.transform=next;node.style.opacity='1';root.dataset.indicator='';
  if(animate&&!motionReduced()&&node.animate){
   if(from!=='none'&&from!==next)animation.current=node.animate([{transform:from},{transform:next}],{duration:timing.base,easing:timing.ease});
   if(tone.current&&lastColor.current&&lastColor.current!==color){tone.current.style.backgroundColor=lastColor.current;colorAnimation.current=tone.current.animate([{opacity:1},{opacity:0}],{duration:timing.base,easing:timing.ease})}
  }
  lastColor.current=color;
 },[]);
 useLayoutEffect(()=>{
  place(true);
  if(previous.current!==value&&!motionReduced()){
   const icon=ref.current?.querySelector<HTMLElement>('button[aria-pressed="true"] .segment-icon');
   iconAnimation.current?.cancel();
   if(icon?.animate)iconAnimation.current=icon.animate([{transform:'scale(.82) rotate(-8deg)',opacity:.6},{transform:'scale(1) rotate(0)',opacity:1}],{duration:productMotion(icon).fast,easing:productMotion(icon).ease});
  }
  previous.current=value;
 },[value,keys,place]);
 useEffect(()=>{
  const root=ref.current;if(!root)return;
  const resize=()=>place(),media=matchMedia('(prefers-reduced-motion: reduce)');
  const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(resize);observer?.observe(root);
  window.addEventListener('resize',resize);
  const reduce=()=>{if(media.matches){animation.current?.cancel();colorAnimation.current?.cancel();iconAnimation.current?.cancel();place()}};
  media.addEventListener('change',reduce);
  return()=>{observer?.disconnect();window.removeEventListener('resize',resize);media.removeEventListener('change',reduce);animation.current?.cancel();colorAnimation.current?.cancel();iconAnimation.current?.cancel()};
 },[place]);
 return <div ref={ref} role="group" aria-label={label} className={`boost-segmented ${className}`} onKeyDown={event=>{
  if(event.altKey||event.ctrlKey||event.metaKey)return;
  const buttons=[...ref.current!.querySelectorAll<HTMLButtonElement>('button')],index=buttons.indexOf(event.target as HTMLButtonElement);
  if(index<0)return;
  const delta=['ArrowRight','ArrowDown'].includes(event.key)?1:['ArrowLeft','ArrowUp'].includes(event.key)?-1:0;
  if(!delta&&event.key!=='Home'&&event.key!=='End')return;
  event.preventDefault();buttons[event.key==='Home'?0:event.key==='End'?buttons.length-1:(index+delta+buttons.length)%buttons.length]?.focus();
 }}><span ref={indicator} className="segment-indicator" aria-hidden="true"><span ref={tone}/></span>
 {options.map(option=><button type="button" key={option.value} aria-label={option.hint ? option.label : undefined} aria-describedby={option.hint ? `${id}-${option.value}` : undefined} aria-pressed={option.value===value} onClick={()=>onChange(option.value)}>{option.icon&&<span className="segment-icon" aria-hidden="true">{option.icon}</span>}<span>{option.label}</span>{option.hint&&<span className="service-hint" id={`${id}-${option.value}`}>{option.hint}</span>}{option.badge&&<small>{option.badge}</small>}</button>)}
 </div>;
}
