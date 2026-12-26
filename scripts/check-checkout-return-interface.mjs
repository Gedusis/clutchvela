// UI acceptance only: API responses are fixtures; no payment or email is sent.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
const require=createRequire(import.meta.url),root=process.env.CLUTCHVELA_BROWSER_TOOLS||process.env.TEMP+'/cv-launch-qa/node_modules';
const {chromium}=require(root+'/playwright'),{default:AxeBuilder}=require(root+'/@axe-core/playwright');
const origin='http://127.0.0.1:8175',id='12345678-1234-4234-8234-123456789abc',owner='22345678-1234-4234-8234-123456789abc';
const query='game=cs2&service=map&from=0&to=4&map=mirage&region=EU&mode=solo';
const fixture={id,user_id:owner,status:'pending',order_number:'CV-QA-RETURN',game:'cs2',service_type:'map',from_rank:'Mirage · Silver I',to_rank:'Gold Nova I',region:'EU',mode:'solo',total_price:10,add_ons:[],priority:false,progress_pct:0,eta_at:null,contact_email:'qa@example.invalid',checkout_selection:query,created_at:'2026-12-05T12:00:00Z',updated_at:'2026-12-05T12:00:00Z'};
const secondId='12345678-1234-4234-8234-123456789def';
const user={id:owner,aud:'authenticated',role:'authenticated',is_anonymous:true,app_metadata:{},user_metadata:{},created_at:fixture.created_at};
const tokenPart=Buffer.from(JSON.stringify({sub:owner,role:'authenticated',exp:Math.floor(Date.now()/1000)+3600})).toString('base64url');
const session={access_token:'eyJhbGciOiJIUzI1NiJ9.'+tokenPart+'.fixture',refresh_token:'fixture-refresh',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user};
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true}),report=[];
await mkdir('.openai/qa',{recursive:true});
try{
 for(const width of [390,1440]){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
  let state='pending',failOrders=false,failEmail=true,emailAttempts=0,failMessage=false;const messages=[];
  await context.addInitScript(({session})=>{localStorage.setItem('sb-vcpbytvylxklxhqbcgdq-auth-token',JSON.stringify(session));},{session});
  await context.route('https://vcpbytvylxklxhqbcgdq.supabase.co/**',async route=>{
   const url=new URL(route.request().url()),path=url.pathname;
   let status=200,body=[];
   if(path==='/rest/v1/orders'||path==='/rest/v1/order_receipts'){
    if(failOrders){status=503;body={code:'unavailable',message:'QA temporary failure'};}
    else {const row={...fixture,status:state};body=url.searchParams.has('id')?{...row,id:url.searchParams.get('id').slice(3)}:[row,{...row,id:secondId,order_number:'CV-QA-VALORANT',game:'valorant',status:'completed'},{...row,id:'12345678-1234-4234-8234-123456789aaa',order_number:'CV-QA-CS2-COMPLETE',status:'completed'}];}
   }else if(path==='/rest/v1/rpc/send_order_message'){
    if(failMessage){status=503;body={code:'unavailable',message:'QA message failure'};}
    else {
     const {_order_id,_message}=route.request().postDataJSON();
     messages.push({order_id:_order_id,message:_message,sender_id:owner,sender_role:'customer',id:crypto.randomUUID(),created_at:new Date().toISOString()});
     body='sent';
    }
   }else if(path==='/rest/v1/order_messages'){
    body=messages.filter(message=>'eq.'+message.order_id===url.searchParams.get('order_id'));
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
  const history=page.getByRole('region',{name:'Order history',exact:true});await history.getByRole('searchbox',{name:'Search orders',exact:true}).waitFor();
  await history.getByLabel('Game',{exact:true}).selectOption('cs2');await history.getByLabel('Order status',{exact:true}).selectOption('completed');await history.getByRole('link').filter({hasText:'CV-QA-CS2-COMPLETE'}).waitFor();assert.equal(await history.getByRole('link').count(),1);
  await history.getByRole('searchbox',{name:'Search orders',exact:true}).fill('missing-order');await history.getByRole('heading',{name:'No matching orders',exact:true}).waitFor();await audit('No matching order filters');
  await history.getByRole('button',{name:'Clear filters',exact:true}).click();await history.getByRole('link').filter({hasText:'CV-QA-VALORANT'}).waitFor();assert.equal(await history.getByRole('link').count(),3);
  await history.getByLabel('Game',{exact:true}).selectOption('cs2');await history.getByLabel('Order status',{exact:true}).selectOption('pending');await history.getByRole('searchbox',{name:'Search orders',exact:true}).fill('CV-QA-RETURN');await page.reload({waitUntil:'networkidle'});assert.equal(await history.getByRole('link').count(),1);await audit('Filtered order history');
  await history.screenshot({path:'.openai/qa/order-filters-'+width+'.png'});await history.getByRole('link').click();
  const draft=page.getByRole('textbox',{name:'Order chat',exact:true});await draft.fill('Private draft for this order');await page.reload({waitUntil:'networkidle'});assert.equal(await draft.inputValue(),'Private draft for this order');
  const returnLink=page.getByRole('link',{name:'Back to dashboard',exact:true});assert.equal(new URL(await returnLink.getAttribute('href'),origin).searchParams.get('q'),'CV-QA-RETURN');
  await visit('/orders/'+secondId);assert.equal(await draft.inputValue(),'');await visit('/orders/'+id);assert.equal(await draft.inputValue(),'Private draft for this order');
  failMessage=true;await page.getByRole('button',{name:'Send',exact:true}).click();await page.getByText('Could not send',{exact:true}).first().waitFor();assert.equal(await draft.inputValue(),'Private draft for this order');
  await audit('Preserved order draft after failed send');failMessage=false;await page.getByRole('button',{name:'Send',exact:true}).click();await page.waitForFunction(()=>document.querySelector('input[aria-label="Order chat"]').value==='');await page.reload({waitUntil:'networkidle'});assert.equal(await draft.inputValue(),'');assert.equal(messages.length,1);
  await draft.fill('Clear me');await page.getByRole('button',{name:'Clear draft',exact:true}).click();assert.equal(await draft.inputValue(),'');assert.equal(errors.length,0,errors.join('\n'));
  console.log('PASS '+width+'px: checkout recovery, combined URL filters, no matches, back navigation, private order drafts, failed send retention, send and clear; all API responses mocked');
  await context.close();
 }
 await writeFile('.openai/qa/checkout-return-interface.json',JSON.stringify(report,null,2));
}finally{await browser.close();}
