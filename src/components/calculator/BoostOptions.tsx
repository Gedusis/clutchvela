import { useId } from "react";
import { Check, Info, X, Zap } from '@/components/icons/ClutchIcon';
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { useLocale } from "@/i18n/LocaleContext";
import { ADDON_MULTIPLIER, MODE_MULTIPLIER, type AddOn } from "@/data/pricing";
import "./boost-controls.css";

export function BoostAddOnCard({option,checked,onChange,price}:{option:AddOn;checked:boolean;onChange:()=>void;price:string}){
  const {t,language}=useLocale();const id=useId();const label=t(option.labelKey);
  return <article className="boost-addon-card" data-selected={checked}>
    <label className="boost-addon-main">
      <span className="boost-addon-check">
        <input type="checkbox" checked={checked} onChange={onChange} aria-label={label} aria-describedby={`${id}-description ${id}-price`} />
        <Check size={16} aria-hidden="true" />
      </span>
      <span className="boost-addon-name">{label}</span>
      <span id={`${id}-description`} className="sr-only">{t(option.descriptionKey)}</span>
      <span id={`${id}-price`} className="boost-addon-price">+{price}</span>
    </label>
    <Popover><PopoverTrigger asChild><button type="button" className="boost-addon-info" aria-label={t("boostControls.about",{name:label})} title={t("boostControls.about",{name:label})}><Info size={19} aria-hidden="true"/></button></PopoverTrigger>
      <PopoverContent className="w-72 max-w-[calc(100vw-2rem)] rounded-xl border-border bg-popover p-4" aria-labelledby={`${id}-info`}>
        <h3 id={`${id}-info`} className="pr-9 text-sm font-bold">{label}</h3><p className="mt-2 text-sm text-muted-foreground">{t(option.descriptionKey)}</p><p className="mt-3 border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">{t("boostControls.addOnMath",{percent:(ADDON_MULTIPLIER*100).toLocaleString(language)})}</p>
        <PopoverClose className="absolute right-1 top-1 grid h-11 w-11 place-items-center rounded-lg hover:bg-secondary" aria-label={t("boostControls.close")}><X size={14}/></PopoverClose>
      </PopoverContent>
    </Popover>
  </article>;
}
export function PriorityOption({checked,onChange,fee}:{checked:boolean;onChange:(checked:boolean)=>void;fee:string}){
  const {t}=useLocale(),id=useId();
  return <div className="boost-priority"><div><span className="boost-priority-icon"><Zap size={18} aria-hidden="true"/></span><div><strong>{t("calculator.priorityOrder")}</strong><p id={id}>{t("boostControls.priorityHint")}</p><span id={`${id}-price`} className="boost-priority-price">+{fee}</span></div></div><Switch aria-label={t("calculator.priorityOrder")} aria-describedby={`${id} ${id}-price`} checked={checked} onCheckedChange={onChange}/></div>;
}
export function ModeComparison(){
  const {t}=useLocale();
  return <Accordion type="single" collapsible className="boost-mode-comparison"><AccordionItem value="modes" className="border-0"><AccordionTrigger className="gap-3 text-left text-sm font-semibold hover:no-underline">{t("experience.compareModes")}</AccordionTrigger><AccordionContent><table><thead><tr><th scope="col">{t("boostControls.comparison")}</th><th scope="col">{t("calculator.solo")}</th><th scope="col">{t("calculator.duo")}</th></tr></thead><tbody><tr><th scope="row">{t("boostControls.howItWorks")}</th><td>{t("experience.soloInfo")}</td><td>{t("experience.duoInfo")}</td></tr><tr><th scope="row">{t("boostControls.multiplier")}</th><td>×{MODE_MULTIPLIER.solo}</td><td>×{MODE_MULTIPLIER.duo}</td></tr></tbody></table></AccordionContent></AccordionItem></Accordion>;
}
