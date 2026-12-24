import {readSessionValue,writeSessionValue} from './supportState';

export type CheckoutDetails = {email:string;discord:string;country:string};
type SavedDetails = CheckoutDetails & {savedAt:number;revision:string};
const limits = {email:255,discord:50,country:64};
const key=(owner:string)=>'cv-checkout-details:v1:'+owner;
const attemptKey='cv-checkout-details-attempt:v1';
const lifetime=2*60*60*1000;

/** Tab-local contact fields only. Account credentials, notes and payment data are excluded. */
export function readCheckoutDetails(owner:string):SavedDetails|null {
  try {
    const raw=readSessionValue(key(owner));if(raw.length>1500)return null;
    const value=JSON.parse(raw||'null');
    if(!value||typeof value.savedAt!=='number'||value.savedAt>Date.now()||Date.now()-value.savedAt>lifetime||typeof value.revision!=='string'){forgetCheckoutDetails(owner);return null;}
    if(Object.entries(limits).some(([field,max])=>typeof value[field]!=='string'||value[field].length>max))return null;
    // Older drafts automatically saved Lithuania even if the buyer never touched the field.
    const country=value.country==="Lithuania" && value.countrySelected!==true ? "" : value.country;
    return {email:value.email,discord:value.discord,country,savedAt:value.savedAt,revision:value.revision};
  }catch{return null;}
}
export function saveCheckoutDetails(owner:string,details:CheckoutDetails) {
  const clean=Object.fromEntries(Object.entries(limits).map(([field,max])=>[field,details[field as keyof CheckoutDetails].slice(0,max)]));
  const saved={...clean,countrySelected:Boolean(details.country),savedAt:Date.now(),revision:crypto.randomUUID()};
  return writeSessionValue(key(owner),JSON.stringify(saved));
}
export function forgetCheckoutDetails(owner:string){writeSessionValue(key(owner),'');}
export const remembersCheckoutDetails=(owner:string)=>readSessionValue(key(owner)+':remember')!=='off';
export function setCheckoutDetailsPreference(owner:string,remember:boolean){writeSessionValue(key(owner)+':remember',remember?'':'off');}

/** Called only after the customer explicitly follows checkout's sign-in link. */
export function restoreCheckoutDetails(owner:string,fromGuest:boolean) {
  const guest=fromGuest&&owner!=='guest'?readCheckoutDetails('guest'):null;
  if(guest){if(saveCheckoutDetails(owner,guest))forgetCheckoutDetails('guest');return guest;}
  return readCheckoutDetails(owner);
}
export function rememberCheckoutDetailsAttempt(id:string,owner:string){
  const draft=readCheckoutDetails(owner);
  if(draft)writeSessionValue(attemptKey,JSON.stringify({id,owner,revision:draft.revision}));
}
/** A late confirmation must not erase a newer checkout draft. */
export function clearConfirmedCheckoutDetails(id:string){
  try{const attempt=JSON.parse(readSessionValue(attemptKey)||'null');if(attempt?.id!==id||typeof attempt.owner!=='string')return;
    if(readCheckoutDetails(attempt.owner)?.revision===attempt.revision)forgetCheckoutDetails(attempt.owner);
    writeSessionValue(attemptKey,'');
  }catch{/* Storage is optional. */}
}
