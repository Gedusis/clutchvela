import type {SVGProps} from 'react';
type IconName='target'|'rank'|'trophy'|'duo'|'map'|'coaching'|'shield'|'bolt'|'chat'|'card'|'progress'|'arrow'|'chevron'|'check';
type Props=SVGProps<SVGSVGElement>&{size?:number|string};
export function ClutchIcon({name,size=24,className='',...props}:Props&{name:IconName}){
 return <svg {...props} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" className={`cv-icon cv-icon-${name} ${className}`}>{name!=='arrow'&&<use href={`/clutch-icons.svg#${name}`}/>}{name==='target'&&<use className="cv-icon-ring" href="/clutch-icons.svg#ring"/>}{name==='arrow'&&<><use className="cv-arrow-shaft" href="/clutch-icons.svg#arrow-shaft"/><use className="cv-arrow-head" href="/clutch-icons.svg#arrow-head"/></>}</svg>;
}
const icon=(name:IconName)=>(props:Props)=><ClutchIcon {...props} name={name}/>;
export const Check=icon('check'),Crosshair=icon('target'),Target=Crosshair,Gamepad2=icon('target'),Swords=icon('rank'),Trophy=icon('trophy'),Users=icon('duo'),Map=icon('map'),GraduationCap=icon('coaching'),ShieldCheck=icon('shield'),Zap=icon('bolt'),Flame=Zap,Headphones=icon('chat'),CreditCard=icon('card'),ShoppingCart=CreditCard,Route=icon('progress'),Gift=Trophy,Sparkles=Zap,ArrowRight=icon('arrow'),ChevronDown=(props:Props)=><ClutchIcon {...props} name="chevron" className={`cv-chevron-down ${props.className||''}`}/>;
