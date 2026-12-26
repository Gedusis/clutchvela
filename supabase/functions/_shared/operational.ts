import {checkoutKey} from "./payments.ts";

export function operationalConfiguration(get:(name:string)=>string|undefined){
 const key=get('STRIPE_SECRET_KEY')||'';
 const payments=/^(sk|rk|rkcs)_test_/.test(key)?'test':/^(sk|rk|rkcs)_live_/.test(key)? (checkoutKey(get)?'live':'paused'):'missing';
 let site=false;try{site=new URL(get('SITE_URL')||'').protocol==='https:';}catch{/* Missing deployment URL. */}
 return {payments,webhook:Boolean(get('STRIPE_WEBHOOK_SECRET')),email:Boolean(get('RESEND_API_KEY')&&get('EMAIL_FROM')&&site)};
}
