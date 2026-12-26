import {useLayoutEffect,useState} from 'react';

/** Hysteresis prevents wheel jitter near the top from reversing the animation. */
export function useScrolledNavigation(enabled=true){
 const [scrolled,setScrolled]=useState(false);
 useLayoutEffect(()=>{
  if(!enabled)return;
  let current=false,frame=0;
  const update=()=>{
   frame=0;
   const next=current?window.scrollY>=8:window.scrollY>48;
   if(next!==current){current=next;setScrolled(next);}
  };
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(update);};
  update();window.addEventListener('scroll',schedule,{passive:true});
  return()=>{window.removeEventListener('scroll',schedule);cancelAnimationFrame(frame);};
 },[enabled]);
 return scrolled;
}
