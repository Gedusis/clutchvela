import {useEffect,useRef,useState,type RefObject} from "react";
import {getRanks} from "@/data/pricing";
import {motionReduced,productMotion} from "@/lib/productMotion";

export function useSeen(){
 const ref=useRef<HTMLSpanElement>(null);
 const [seen,set]=useState(false);
 useEffect(()=>{
  if(!ref.current||typeof IntersectionObserver==="undefined"||motionReduced()){set(true);return}
  const observer=new IntersectionObserver(([entry])=>{
   if(entry.isIntersecting){set(true);observer.disconnect()}
  });
  observer.observe(ref.current);
  return ()=>observer.disconnect();
 },[]);
 return {ref,seen};
}

export function rankOf(rank:string){
 const key=rank?.trim().toLowerCase().replace(/\s+/g,"-");
 return getRanks("valorant").find(r=>r.id===key||r.name.toLowerCase()+"-"+r.tier?.toLowerCase()===key||r.name.toLowerCase()===key);
}
export const rankAccent=(rank:string)=>rankOf(rank)?.color||"var(--cv-accent)";
export const lensBound=(point:number,size:number,diameter:number)=>Math.max(0,Math.min(size-diameter,point-diameter/2));
export const canPoint=(fine=matchMedia("(hover:hover) and (pointer:fine)").matches,reduced=motionReduced())=>fine&&!reduced;

const selector=".mk-card,.mk-skin,.mk-tiles>div,.mk-main,.mk-title,.mk-box .mk-actions>a,.mk-end .mk-actions>a:first-child";
export function useMarketEffects(ref:RefObject<HTMLElement>,slug:string|undefined,ready:boolean){
 useEffect(()=>{
  const root=ref.current;
  if(!root||!ready||typeof IntersectionObserver==="undefined")return;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const fine=matchMedia("(hover:hover) and (pointer:fine)");
  const title=root.querySelector<HTMLElement>(".mk-title"),bar=root.querySelector<HTMLElement>(".mk-fixed");
  const progress=window.CSS?.supports("animation-timeline:scroll()")?null:root.querySelector<HTMLElement>(".mk-progress");
  const box=root.querySelector<HTMLElement>(".mk-layout .mk-box");
  const {ease,reveal}=productMotion(root);
  const known=new WeakSet<Element>();
  const running=new Set<Animation>();
  let frame=0,dirty=true,px=0,py=0,x=0,y=0,pinned=false;
  let active:HTMLElement|null=null;
  function clear(){
   if(active){
    pointerObserver.disconnect();
    active.removeAttribute("data-point");
    for(const key of ["--rx","--ry","--dx","--dy"])active.style.removeProperty(key);
    active=null;
   }
   title?.style.removeProperty("--dx");title?.style.removeProperty("--dy");
  }
  const pointerObserver=new IntersectionObserver(entries=>{
   if(entries.some(entry=>entry.target===active&&!entry.isIntersecting))clear();
  });
  const revealObserver=new IntersectionObserver(entries=>{
   for(const entry of entries){
    const el=entry.target as HTMLElement;
    if(el.matches(".mk-skin,.mk-card,.mk-main,.mk-title,.mk-end,.mk-actions"))el.toggleAttribute("data-view",entry.isIntersecting);
    if(!entry.isIntersecting||known.has(el))continue;
    known.add(el);
    if(reduced.matches||!el.animate||running.size>=14||el.contains(document.activeElement))continue;
    const stagger=el.matches(".mk-tags span,.mk-tiles>div,.mk-skin")?Math.min(11,Array.from(el.parentElement!.children).indexOf(el)):0;
    const animation=el.animate([{opacity:0,transform:"translateY(12px)"},{opacity:1,transform:"none"}],
      {duration:el.matches(".mk-skin")?150:reveal,delay:stagger*60,easing:ease,fill:"backwards"});
    running.add(animation);
    animation.onfinish=animation.oncancel=()=>running.delete(animation);
   }
  });
  function observe(node:HTMLElement){
   revealObserver.observe(node);
  }
  const targets=".mk-tags span,.mk-tiles>div,.mk-layout section,.mk-layout~section,.mk-layout~.mk-grid,.mk-layout~h2,.mk-skin,.mk-card,.mk-title,.mk-actions,.mk-end";
  function register(el:HTMLElement){
   if(el.matches(targets))observe(el);
   el.querySelectorAll<HTMLElement>(targets).forEach(observe);
  }
  register(root);
  const changes=new MutationObserver(records=>{
   for(const record of records){
    for(const el of Array.from(record.removedNodes))if(el instanceof HTMLElement){
     if(active&&el.contains(active))clear();
     revealObserver.unobserve(el);el.querySelectorAll(targets).forEach(x=>revealObserver.unobserve(x));
    }
    for(const el of Array.from(record.addedNodes))if(el instanceof HTMLElement)register(el);
   }
   wake();
  });
  changes.observe(root,{childList:true,subtree:true});

  function update(){
   frame=0;
   if(document.hidden)return;
   if(dirty){
    dirty=false;
    const mobile=innerWidth<=850;
    const rect=mobile?null:box?.getBoundingClientRect();
    const pin=!!rect&&Math.abs(rect.top-96)<1&&innerWidth>850;
    const distance=progress?document.documentElement.scrollHeight-innerHeight:0;
    const show=mobile&&title&&title.getBoundingClientRect().bottom<68&&root.getBoundingClientRect().bottom>innerHeight+8;
    if(pin&&!pinned&&!reduced.matches)box?.animate?.([{transform:"translateY(6px)"},{transform:"translateY(0)"}],{duration:220,easing:ease});
    pinned=pin;
    bar?.toggleAttribute("data-show",!!show);
    if(progress)progress.style.transform="scaleX("+Math.max(0,Math.min(1,scrollY/Math.max(1,distance)))+")";
   }
   const el=active;
   if(!el)return;
   const b=el.getBoundingClientRect();
   if(px<b.left||px>b.right||py<b.top||py>b.bottom||!b.width||!b.height){clear();return}
   x+=(px-x)*.24;y+=(py-y)*.24;
   const u=x-b.left,v=y-b.top,dx=Math.max(-1,Math.min(1,u/b.width*2-1)),dy=Math.max(-1,Math.min(1,v/b.height*2-1));
   const lens=el.querySelector<HTMLElement>(".mk-lens"),icon=el.querySelector<HTMLElement>(".bundle-silhouette");
   const bounds=icon?.getBoundingClientRect();
   const diameter=lens?.offsetWidth??0;
   el.dataset.point="";
   const set=(key:string,value:string)=>el.style.setProperty(key,value);
   set("--px",u+"px");set("--py",v+"px");
   set("--rx",-dy*3.5+"deg");set("--ry",dx*3.5+"deg");
   set("--dx",dx*3+"px");set("--dy",dy*3+"px");
   if(title&&lens){title.style.setProperty("--dx",dx*8+"px");title.style.setProperty("--dy",dy*8+"px")}
   if(bounds&&icon){
    icon.style.setProperty("--mx",Math.min(120,Math.max(-20,(x-bounds.left)/bounds.width*100))+"%");
    icon.style.setProperty("--my",Math.min(120,Math.max(-20,(y-bounds.top)/bounds.height*100))+"%");
   }
   if(lens){
    const left=lensBound(u,b.width,diameter),top=lensBound(v,b.height,diameter);
    lens.style.transform="translate("+left+"px,"+top+"px)";
    const img=lens.querySelector("img");
    if(img)img.style.transform="translate("+(diameter/2-u*2)+"px,"+(diameter/2-v*2)+"px)";
   }
   if(Math.abs(x-px)+Math.abs(y-py)>.3)schedule();
  }
  function schedule(){
   if(!frame&&!document.hidden)frame=requestAnimationFrame(update);
  }
  function wake(){dirty=true;schedule()}
  function move(e:PointerEvent){
   if(!canPoint(fine.matches,reduced.matches)||e.pointerType==="touch")return;
   const node=(e.target as Element).closest<HTMLElement>(selector);
   if(active!==node){
    clear();pointerObserver.disconnect();
    if(node){active=node;pointerObserver.observe(node);x=e.clientX;y=e.clientY}
   }
   if(active){px=e.clientX;py=e.clientY;schedule()}
  }
  function reset(){
   running.forEach(a=>a.cancel());clear();cancelAnimationFrame(frame);frame=0;wake();
  }
  function interact(e:Event){
   (e.target as Element).closest(".mk-actions")?.setAttribute("data-used","");
  }
  const abort=new AbortController(),opts={signal:abort.signal,passive:true};
  root.addEventListener("pointermove",move,opts);
  root.addEventListener("pointerleave",clear,opts);
  for(const event of ["pointerover","focusin","pointerdown"])root.addEventListener(event,interact,opts);
  window.addEventListener("resize",wake,opts);if(title||bar||progress)window.addEventListener("scroll",wake,opts);
  document.addEventListener("visibilitychange",reset,opts);
  fine.addEventListener("change",reset,opts);reduced.addEventListener("change",reset,opts);
  wake();
  return ()=>{abort.abort();running.forEach(a=>a.cancel());clear();cancelAnimationFrame(frame);changes.disconnect();pointerObserver.disconnect();revealObserver.disconnect()};
 },[ref,slug,ready]);
}
