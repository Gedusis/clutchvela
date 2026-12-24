import { readSelection } from "../../supabase/functions/_shared/selection";
import { readSessionValue, writeSessionValue } from "./supportState";

const fields = ["game", "service", "focus", "plan", "region", "mode", "addons", "priority", "wins", "winRank", "winRR", "winRating", "fromRating", "toRating", "from", "to", "map", "bundle"];
export const isOrderId = (id: string | null | undefined): id is string => Boolean(id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id));

/** Restore product options only. Never copy checkout contact details or credentials. */
function cleanSelection(query:string|null|undefined){
  if(!query||query.length>1800)return null;
  try {
    const selection=readSelection(query);
    const source = new URLSearchParams(query), clean = new URLSearchParams();
    for (const field of fields) if (source.has(field)) clean.set(field, source.get(field)!);
    return {selection,params:clean};
  }catch{return null;}
}
export function calculatorReturnPath(query: string | null | undefined) {
  const clean=cleanSelection(query);if(!clean)return '/configure#calculator';
  if(clean.selection.input.coaching)return "/coaching?"+clean.params.toString()+"#coaching-packages";
  if(clean.selection.input.service==="leveling")return "/account-leveling?"+clean.params.toString();
  if(clean.selection.bundle)return '/bundles/'+clean.selection.bundle.id+(clean.selection.input.service==='map'?'?map='+encodeURIComponent(clean.params.get('map')!):'');
  return '/configure?'+clean.params.toString()+'#calculator';
}
export function rememberCheckoutSelection(id: string, query: string) {
  const clean=cleanSelection(query);
  if(isOrderId(id)&&clean)writeSessionValue('cv-checkout-return:'+id,clean.params.toString());
}
export function cachedCalculatorPath(id: string | null | undefined) {
  return calculatorReturnPath(isOrderId(id) ? readSessionValue("cv-checkout-return:" + id) : null);
}

const lastQuoteKey='cv-last-quote';
export function rememberQuote(query:string){
  const valid=cleanSelection(query);
  if(valid)writeSessionValue(lastQuoteKey,valid.params.toString());
}
export function lastQuote(){
  const valid=cleanSelection(readSessionValue(lastQuoteKey));
  return valid?'/checkout?'+valid.params.toString():null;
}
