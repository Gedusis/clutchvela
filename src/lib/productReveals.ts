import {productMotion} from './productMotion';

/** Configure uses a short, once-only reveal; other routes retain their existing choreography. */
export function mountProductReveals(){
 const root=document.getElementById('root');
 if(!root||!window.IntersectionObserver||!Element.prototype.animate)return;
 root.dataset.pageMotion='';
 const media=matchMedia('(prefers-reduced-motion: reduce)'),seen=new WeakSet<Element>(),targets=new Set<HTMLElement>(),animations=new Map<HTMLElement,Animation>();
 let frame=0;
 const selector='.boost-step,.boost-next-heading,.boost-next-steps li,.boost-policy-links,#calculator>.text-center,#bundles>.text-center,.bundle-card,footer .container>div';
 const reveal=(node:HTMLElement)=>{
   if(!node.isConnected||seen.has(node))return;
   seen.add(node);observer.unobserve(node);
   if(media.matches||node.contains(document.activeElement))return;
   const timing=productMotion(node),siblings=node.parentElement?[...node.parentElement.children].filter(child=>child.matches('.bundle-card,.boost-next-steps li')):[];
   const delay=Math.max(0,siblings.indexOf(node))*60;
   const frames=node.closest('footer')?[{opacity:0},{opacity:1}]:[{opacity:0,transform:'translate3d(0,12px,0)'},{opacity:1,transform:'translate3d(0,0,0)'}];
   const animation=node.animate(frames,{duration:timing.reveal,delay,easing:timing.ease,fill:'backwards'});
   animations.set(node,animation);animation.onfinish=()=>animations.delete(node);
 };
 const observer=new IntersectionObserver(entries=>{
  entries.forEach(entry=>{if(entry.isIntersecting)reveal(entry.target as HTMLElement)});
 },{threshold:.06,rootMargin:'0px 0px 12px 0px'});
 let initial=true;
 const scan=()=>{
  frame=0;
  targets.forEach(node=>{if(!node.isConnected){observer.unobserve(node);targets.delete(node);animations.get(node)?.cancel();animations.delete(node)}});
  root.querySelector('.product-page')?.querySelectorAll<HTMLElement>(selector).forEach(node=>{
   if(targets.has(node)||node.closest('[hidden],[aria-hidden="true"],[role="dialog"],[aria-live]'))return;
   targets.add(node);
   const anchor=document.getElementById(location.hash.slice(1));
   if(media.matches||node.contains(document.activeElement)||(anchor&&(anchor.contains(node)||node.contains(anchor))))seen.add(node);
   else {
    const rect=node.getBoundingClientRect();
    if(rect.top>=innerHeight||rect.bottom<=0)observer.observe(node);
    else if(initial)reveal(node);
    else seen.add(node);
   }
  });
  initial=false;
 };
 const mutations=new MutationObserver(()=>{if(!frame)frame=requestAnimationFrame(scan)});
 const focus=(event:FocusEvent)=>{if(!(event.target instanceof Element)||!event.target.matches(':focus-visible'))return;targets.forEach(node=>{if(node.contains(event.target as Node)){seen.add(node);observer.unobserve(node);animations.get(node)?.cancel();animations.delete(node)}})};
 const reduce=()=>{if(media.matches){observer.disconnect();animations.forEach(animation=>animation.cancel());animations.clear();targets.forEach(node=>seen.add(node))}};
 mutations.observe(root,{childList:true,subtree:true});root.addEventListener('focusin',focus);media.addEventListener('change',reduce);scan();
 return()=>{delete root.dataset.pageMotion;cancelAnimationFrame(frame);observer.disconnect();mutations.disconnect();animations.forEach(animation=>animation.cancel());root.removeEventListener('focusin',focus);media.removeEventListener('change',reduce)};
}
