import {calcBoostPrice, getAddOns, MODE_MULTIPLIER,REGION_MULTIPLIER,type CalcInput} from '@/data/pricing';

export type SummaryLine={id:string; key:string; values?:Record<string,string|number>; cents:number; addOnId?:string};

/** Display-only deltas from the shared pricing model. Cumulative rounding keeps
 * the visible line items equal to the displayed total, including fractional cents. */
export function summaryLines(input:CalcInput,displayRate=1):SummaryLine[]{
 const valid=new Set(getAddOns(input.game).map(option=>option.id));
 const addOns=[...new Set(input.addOns.filter(id=>valid.has(id)))];
 const baseInput={...input,region:'EU' as const,mode:'solo' as const,addOns:[],priority:false};
 const lines:SummaryLine[]=[];let previous=0;
 const append=(line:Omit<SummaryLine,'cents'>,total:number)=>{const cents=Math.round(total*displayRate*100);lines.push({...line,cents:cents-previous});previous=cents;};
 append({id:'base',key:'boostSummary.base'},calcBoostPrice(baseInput).total);
 const regionInput={...baseInput,region:input.region};
 if(input.region!=='EU')append({id:'region',key:'boostSummary.region',values:{region:input.region,multiplier:REGION_MULTIPLIER[input.region]}},calcBoostPrice(regionInput).total);
 const modeInput={...regionInput,mode:input.mode};
 if(input.mode!=='solo')append({id:'mode',key:'boostSummary.duo',values:{multiplier:MODE_MULTIPLIER[input.mode]}},calcBoostPrice(modeInput).total);
 addOns.forEach((id,index)=>append({id,key:'',addOnId:id},calcBoostPrice({...modeInput,addOns:addOns.slice(0,index+1)}).total));
 if(input.priority)append({id:'priority',key:'calculator.priorityOrder'},calcBoostPrice({...modeInput,addOns,priority:true}).total);
 return lines;
}
