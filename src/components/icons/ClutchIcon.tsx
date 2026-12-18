import {CrosshairIcon} from './CrosshairIcon';
export {CrosshairIcon} from './CrosshairIcon';
import {forwardRef,type SVGProps} from 'react';
type IconName='target'|'rank'|'trophy'|'duo'|'map'|'coaching'|'shield'|'bolt'|'chat'|'card'|'progress'|'arrow'|'chevron'|'check'|'info'|'close'|'menu'|'mail'|'caret-down'|'caret-up'|'user'|'globe'|'logout'|'dashboard'|'hand';
type Props=SVGProps<SVGSVGElement>&{size?:number|string};
export const ClutchIcon=forwardRef<SVGSVGElement,Props&{name:IconName}>(function ClutchIcon({name,size=24,className='',...props},ref){
 if(name==='target')return <CrosshairIcon {...props} size={size} ref={ref} className={className}/>;
 return <svg ref={ref} {...props} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" className={`cv-icon cv-icon-${name} ${className}`}>{name!=='arrow'&&<use href={`/clutch-icons.svg#${name}`}/>}{name==='arrow'&&<><use className="cv-arrow-shaft" href="/clutch-icons.svg#arrow-shaft"/><use className="cv-arrow-head" href="/clutch-icons.svg#arrow-head"/></>}</svg>;
});
const icon=(name:IconName)=>{const Component=forwardRef<SVGSVGElement,Props>((props,ref)=><ClutchIcon {...props} ref={ref} name={name}/>);Component.displayName='ClutchIcon('+name+')';return Component;};
export const CaretDown=icon('caret-down'),CaretUp=icon('caret-up'),Globe=icon('globe'),UserCircle2=icon('user'),LayoutDashboard=icon('dashboard'),LogOut=icon('logout'),Hand=icon('hand'),Headset=icon('chat'),Info=icon('info'),X=icon('close'),Menu=icon('menu'),Mail=icon('mail'),Check=icon('check'),Crosshair=CrosshairIcon,Target=Crosshair,Gamepad2=icon('target'),Swords=icon('rank'),Trophy=icon('trophy'),Users=icon('duo'),Map=icon('map'),GraduationCap=icon('coaching'),ShieldCheck=icon('shield'),Zap=icon('bolt'),Flame=Zap,Headphones=icon('chat'),CreditCard=icon('card'),ShoppingCart=CreditCard,Route=icon('progress'),Gift=Trophy,Sparkles=Zap,ArrowRight=icon('arrow'),ChevronDown=(props:Props)=><ClutchIcon {...props} name="chevron" className={`cv-chevron-down ${props.className||''}`}/>;
