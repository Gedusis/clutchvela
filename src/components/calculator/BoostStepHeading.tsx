import {Check} from '@/components/icons/ClutchIcon';

export function StepBadge({number,complete=false,compact=false}:{number:number;complete?:boolean;compact?:boolean}){
 return <span aria-hidden="true" className={`boost-step-badge${compact?' is-compact':''}`} data-complete={complete}><span>{compact?number:String(number).padStart(2,'0')}</span><Check size={compact?14:28}/></span>;
}
export function BoostStepHeading({number,title,complete=false}:{number:number;title:string;complete?:boolean}){
 return <div className="boost-step-heading"><StepBadge number={number} complete={complete}/><h2 id={`boost-step-title-${number}`}>{title}</h2></div>;
}
