import {useEffect,useRef} from 'react';
import './step-timeline.css';
export function StepTimeline({steps}:{steps:{title:string;body:string}[]}){
 const root=useRef<HTMLOListElement>(null);
 useEffect(()=>{const node=root.current;if(!node)return;if(typeof IntersectionObserver==='undefined'||matchMedia('(prefers-reduced-motion: reduce)').matches){node.dataset.visible='true';return}const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){node.dataset.visible='true';observer.disconnect()}},{threshold:.1});observer.observe(node);return()=>observer.disconnect()},[]);
 return <ol ref={root} className="step-timeline" data-steps={steps.length} style={{"--step-count":Math.max(1,steps.length)} as React.CSSProperties}>{steps.map((step,index)=><li className="step-timeline-item" key={step.title} style={{'--step-delay':index*60+'ms'} as React.CSSProperties}><span className="step-timeline-badge">{String(index+1).padStart(2,'0')}</span><div className="step-timeline-body"><h3>{step.title}</h3><p>{step.body}</p></div></li>)}</ol>;
}
