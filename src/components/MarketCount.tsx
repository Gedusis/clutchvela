import "./market-count.css";
import {useEffect,useRef} from "react";
import {useSeen} from "@/lib/marketMotion";
import {motionReduced} from "@/lib/productMotion";

// Keep the final width and accessible value while only the visual copy counts.
export function Count({value}:{value:number}){
 const {ref,seen}=useSeen();
 const previous=useRef(0);
 useEffect(()=>{
  const node=ref.current;
  if(!seen||!node)return;
  const from=previous.current;
  if(from===value||motionReduced()||document.hidden){
   previous.current=value;node.dataset.frame=String(value);return;
  }
  const start=performance.now();
  let frame=0;
  function tick(time:number){
   const f=document.hidden||motionReduced()?1:Math.min(1,Math.max(0,(time-start)/260));
   previous.current=Math.round(from+(value-from)*(1-(1-f)**3));
   node!.dataset.frame=String(previous.current);
   if(f<1)frame=requestAnimationFrame(tick);
  }
  frame=requestAnimationFrame(tick);
  return ()=>cancelAnimationFrame(frame);
 },[ref,value,seen]);
 return <b className="mk-number"><span>{value}</span><span aria-hidden="true" ref={ref} data-frame={value}/></b>
}
