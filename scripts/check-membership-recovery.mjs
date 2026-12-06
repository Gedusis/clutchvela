// Local account fixtures only; no real cancellation or token redemption.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
const require=createRequire(import.meta.url),root=process.env.TEMP+'/cv-launch-qa/node_modules';
const {chromium,webkit}=require(root+'/playwright'),{default:AxeBuilder}=require(root+'/@axe-core/playwright'),report=[];
const id='22345678-1234-4234-8234-123456789abc',user={id,aud:'authenticated',role:'authenticated',email:'qa@example.invalid',app_metadata:{},user_metadata:{},created_at:new Date().toISOString()},payload=Buffer.from(JSON.stringify({sub:id,role:'authenticated',exp:Math.floor(Date.now()/1000)+3600})).toString('base64url'),session={access_token:'eyJhbGciOiJIUzI1NiJ9.'+payload+'.fixture',refresh_token:'fixture-refresh',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user};
for(const engine of ['chromium','webkit']){
 const browser=await(engine==='webkit'?webkit.launch({headless:true}):chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true}));
 try{for(const width of [390,1440]){
  const context=await browser.newContext({viewport:{width,height:950},reducedMotion:'reduce'}),page=await context.newPage(),errors=[];let historyFailed=true,cancelCalls=0;page.on('pageerror',error=>errors.push(error.message));
  await context.addInitScript(session=>localStorage.setItem('sb-vcpbytvylxklxhqbcgdq-auth-token',JSON.stringify(session)),session);
  await page.route('**/vcpbytvylxklxhqbcgdq.supabase.co/**',route=>{
   const url=route.request().url();if(url.includes('/functions/v1/stripe-membership-checkout')||url.includes('/rpc/redeem_tokens'))throw Error('Successful money/token mutations must not run in fixture QA');
   if(url.includes('/functions/v1/stripe-membership-cancel')){cancelCalls++;return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'QA offline'})});}
   if(url.includes('/token_redemptions')&&historyFailed)return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({message:'History offline'})});
   return route.fulfill({contentType:'application/json',body:JSON.stringify(url.includes('/auth/v1/user')?user:url.includes('/rest/v1/profiles')?{is_member:true,membership_tier:2,token_balance:1000,credit_balance:20}:[])});
  });
  const audit=async state=>{const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();assert.deepEqual(result.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)})),[]);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);report.push({engine,width,state,passed:true});};
  await page.goto('http://127.0.0.1:8175/membership',{waitUntil:'networkidle'});const cookie=page.getByRole('button',{name:'Essential only',exact:true});if(await cookie.count())await cookie.click();await page.getByText('Active tier ✓',{exact:true}).waitFor();assert.equal(await page.getByRole('link',{name:'Manage current membership',exact:true}).count(),2);
  const history=page.getByText('Your reward requests',{exact:true}).locator('..').locator('..');await history.getByRole('alert').waitFor();await audit('history-error');historyFailed=false;await history.getByRole('button',{name:'Try again',exact:true}).click();await history.getByText('No reward requests yet.',{exact:true}).waitFor();await audit('history-recovered');
  await page.getByRole('button',{name:'Get this reward',exact:true}).first().click();await page.getByRole('textbox',{name:/Discord/}).fill('qa.discord');await audit('reward-delivery-fields');await page.getByRole('button',{name:'Cancel',exact:true}).click();
  const cancel=page.getByRole('button',{name:'Cancel membership',exact:true});await cancel.click();const dialog=page.getByRole('alertdialog');await dialog.waitFor();assert.equal(cancelCalls,0);await audit('cancel-confirmation');await dialog.screenshot({path:`.openai/qa/membership-dialog-${engine}-${width}.png`});await dialog.getByRole('button',{name:'Cancel membership',exact:true}).click();await dialog.getByRole('alert').waitFor();assert.equal(cancelCalls,1);await audit('cancel-failed-retryable');await dialog.getByRole('button',{name:'Back',exact:true}).click();await dialog.waitFor({state:'hidden'});assert.equal(await cancel.evaluate(node=>node===document.activeElement),true);await audit('cancel-focus-restored');await context.close();
 }}finally{await browser.close();}
}
await writeFile('.openai/qa/membership-recovery.json',JSON.stringify(report,null,2));console.log(JSON.stringify({passed:report.length}));
