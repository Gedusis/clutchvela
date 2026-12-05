// UI acceptance only: API responses are fixtures; no payment or email is sent.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
const require=createRequire(import.meta.url),root=process.env.CLUTCHVELA_BROWSER_TOOLS||process.env.TEMP+'/cv-launch-qa/node_modules';
const {chromium}=require(root+'/playwright'),{default:AxeBuilder}=require(root+'/@axe-core/playwright');
const origin='http://127.0.0.1:8175',id='12345678-1234-4234-8234-123456789abc',owner='22345678-1234-4234-8234-123456789abc';
const query='game=cs2&service=map&from=0&to=4&map=mirage&region=EU&mode=solo';
const fixture={id,user_id:owner,status:'pending',order_number:'CV-QA-RETURN',game:'cs2',service_type:'map',from_rank:'Mirage · Silver I',to_rank:'Gold Nova I',region:'EU',mode:'solo',total_price:10,contact_email:'qa@example.invalid',checkout_selection:query,created_at:'2026-12-05T12:00:00Z',updated_at:'2026-12-05T12:00:00Z'};
const user={id:owner,aud:'authenticated',role:'authenticated',is_anonymous:true,app_metadata:{},user_metadata:{},created_at:fixture.created_at};
const tokenPart=Buffer.from(JSON.stringify({sub:owner,role:'authenticated',exp:Math.floor(Date.now()/1000)+3600})).toString('base64url');
const session={access_token:'eyJhbGciOiJIUzI1NiJ9.'+tokenPart+'.fixture',refresh_token:'fixture-refresh',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user};
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true}),report=[];
await mkdir('.openai/qa',{recursive:true});
try{
 for(const width of [390,1440]){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
  let state='pending',failOrders=false,failEmail=true,emailAttempts=0;
  await context.addInitScript(({session})=>{localStorage.setItem('sb-vcpbytvylxklxhqbcgdq-auth-token',JSON.stringify(session));},{session});
  await context.route('https://vcpbytvylxklxhqbcgdq.supabase.co/**',async route=>{
   const url=new URL(route.request().url()),path=url.pathname;
   let status=200,body=[];
   if(path==='/rest/v1/orders'){
    if(failOrders){status=503;body={code:'unavailable',message:'QA temporary failure'};}
    else {const row={...fixture,status:state};body=url.searchParams.has('id')?row:[row];}
   }else if(path==='/auth/v1/user'){
    emailAttempts++;
    if(failEmail){status=503;body={msg:'QA email temporarily unavailable'};}else body=user;
   }else if(path.startsWith('/auth/')){status=400;body={msg:'Fixture auth endpoint'};}
   else if(path==='/rest/v1/profiles')body={user_id:owner,credit_balance:0,membership_tier:0};
   else if(path.startsWith('/functions/'))body={};
   await route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
  });
  const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
  async function visit(path){await page.goto(origin+path,{waitUntil:'networkidle'});const cookie=page.getByRole('button',{name:'Essential only',exact:true});if(await cookie.count())await cookie.click();}
  async function audit(label){assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,label+' overflow');const a=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();assert.equal(a.violations.length,0,label+': '+JSON.stringify(a.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}))));report.push({width,label,violations:0});}
  await visit('/checkout/success/'+id);await page.getByRole('heading',{name:'Waiting for payment confirmation',exact:true}).waitFor();await audit('Pending confirmation');
  failOrders=true;await page.getByRole('button',{name:'Check again',exact:true}).click();await page.getByRole('heading',{name:'We could not check your payment',exact:true}).waitFor();await audit('Payment lookup failure');
  failOrders=false;state='paid';await page.getByRole('button',{name:'Check again',exact:true}).click();await page.getByRole('heading',{name:'Order confirmed!',exact:true}).waitFor();
  await page.getByRole('button',{name:'Save this order to my email',exact:true}).click();await page.getByRole('alert').filter({hasText:'Email linking failed'}).waitFor();assert.equal(await page.getByRole('button',{name:'Save this order to my email',exact:true}).isEnabled(),true);
  failEmail=false;await page.getByRole('button',{name:'Save this order to my email',exact:true}).click();await page.getByText('Check your email to confirm the address and choose a password.',{exact:true}).waitFor();assert.equal(emailAttempts,2);await audit('Confirmed receipt and email retry');
  await page.screenshot({path:'.openai/qa/checkout-receipt-'+width+'.png',fullPage:true});
  state='pending';await visit('/checkout/cancel?order='+id);const back=page.getByRole('link',{name:'Back to calculator',exact:true});await back.waitFor();await page.getByRole('link',{name:'Open order',exact:true}).waitFor();
  const restored=new URL(await back.getAttribute('href'),origin),expected=new URLSearchParams(query);restored.searchParams.sort();expected.sort();assert.equal(restored.pathname,'/configure');assert.equal(restored.searchParams.toString(),expected.toString());assert.equal(restored.hash,'#calculator');await audit('Cancelled checkout selection');
  await back.click();await page.getByRole('button',{name:'Counter-Strike 2',exact:true}).waitFor();assert.equal(new URL(page.url()).searchParams.get('game'),'cs2');assert.equal(new URL(page.url()).searchParams.get('map'),'mirage');
  failOrders=true;await visit('/dashboard');await page.getByRole('heading',{name:'Your orders could not be loaded',exact:true}).waitFor();assert.equal(await page.getByText('No orders yet',{exact:true}).count(),0);await audit('Dashboard API error');
  failOrders=false;await page.getByRole('button',{name:'Check again',exact:true}).click();await page.getByText('CV-QA-RETURN',{exact:true}).waitFor();assert.equal(errors.length,0,errors.join('\n'));
  console.log('PASS '+width+'px: pending, lookup retry, receipt, guest-email retry, CS2 cancellation restore, dashboard recovery; all API responses mocked');
  await context.close();
 }
 await writeFile('.openai/qa/checkout-return-interface.json',JSON.stringify(report,null,2));
}finally{await browser.close();}
