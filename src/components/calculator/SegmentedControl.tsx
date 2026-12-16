import { useRef, type ReactNode } from "react";
import "./boost-controls.css";

/** Ordinary buttons preserve action semantics for service links. Arrows move
 * focus; Enter/Space commits, so focusing Coaching never navigates by itself. */
export function SegmentedControl<T extends string>({label,value,onChange,options,className=""}:{
  label:string;value:T;onChange:(value:T)=>void;
  options:{value:T;label:string;icon?:ReactNode;badge?:string}[];className?:string;
}) {
  const ref=useRef<HTMLDivElement>(null);
  return <div ref={ref} role="group" aria-label={label} className={`boost-segmented ${className}`} onKeyDown={event=>{
    if(event.altKey||event.ctrlKey||event.metaKey)return;
    const buttons=[...ref.current!.querySelectorAll<HTMLButtonElement>("button")];
    const index=buttons.indexOf(event.target as HTMLButtonElement);
    if(index<0)return;
    const delta=["ArrowRight","ArrowDown"].includes(event.key)?1:["ArrowLeft","ArrowUp"].includes(event.key)?-1:0;
    if(!delta&&event.key!=="Home"&&event.key!=="End")return;
    event.preventDefault();buttons[event.key==="Home"?0:event.key==="End"?buttons.length-1:(index+delta+buttons.length)%buttons.length]?.focus();
  }}>
    {options.map(option=><button type="button" key={option.value} aria-pressed={option.value===value} onClick={()=>onChange(option.value)}>
      {option.icon&&<span className="segment-icon" aria-hidden="true">{option.icon}</span>}<span>{option.label}</span>{option.badge&&<small>{option.badge}</small>}
    </button>)}
  </div>;
}
