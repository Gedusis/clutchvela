import assert from 'node:assert/strict';
import {createClient} from '@supabase/supabase-js';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
await mkdir('.openai/qa',{recursive:true});
const require=createRequire(import.meta.url),{chromium}=require(process.env.TEMP+'/cv-launch-qa/node_modules/playwright');
const {default:AxeBuilder}=require(process.env.TEMP+'/cv-launch-qa/node_modules/@axe-core/playwright');
const url='https://vcpbytvylxklxhqbcgdq.supabase.co',origin='http://127.0.0.1:8175';
const service=process.env.CLUTCHVELA_QA_SERVICE_KEY,pub=process.env.CLUTCHVELA_QA_PUBLISHABLE_KEY;
assert.ok(service&&pub,'Explicit staging credentials');
const opts={auth:{persistSession:false,autoRefreshToken:false}},admin=createClient(url,service,opts),users=[],orders=[];
const must=(r,label)=>{if(r.error)throw Error(label+': '+r.error.message);return r.data;};
let browser;
async function account(role){const email=`cv-qa-support-${role}-${crypto.randomUUID()}@example.invalid`,password=`Cv!${crypto.randomUUID()}aZ9`;const user=must(await admin.auth.admin.createUser({email,password,email_confirm:true}),'Create QA user').user;users.push(user.id);if(role==='staff')must(await admin.from('user_roles').insert({user_id:user.id,role:'admin'}),'QA staff role');const client=createClient(url,pub,opts);const session=must(await client.auth.signInWithPassword({email,password}),'QA login').session;return {id:user.id,client,session};}
async function waitFor(get,predicate,label){for(let i=0;i<30;i++){const value=await get();if(predicate(value))return value;await new Promise(r=>setTimeout(r,200));}throw Error(label);}
async function audit(page,label){const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();assert.equal(result.violations.length,0,label+': '+JSON.stringify(result.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}))));}
try{
 const customer=await account('customer'),staff=await account('staff'),other=await account('other');
 browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 const context=await browser.newContext({viewport:{width:390,height:900},reducedMotion:'reduce'});
 await context.addInitScript(({origin,session})=>{if(location.origin===origin&&!localStorage.getItem('cv-qa-seeded')){localStorage.setItem('sb-vcpbytvylxklxhqbcgdq-auth-token',JSON.stringify(session));localStorage.setItem('cv-qa-seeded','1');}}, {origin,session:customer.session});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+'/contact?chat=open',{waitUntil:'networkidle'});
 const cookie=page.getByRole('button',{name:'Essential only',exact:true});if(await cookie.count())await cookie.click();
 const chat=page.getByRole('dialog',{name:'ClutchVela Support'}),input=chat.getByRole('textbox',{name:'Message to support'});
 await input.waitFor();await waitFor(()=>input.isEnabled(),Boolean,'Chat lookup did not finish');
 assert.equal(must(await admin.from('support_threads').select('id').eq('user_id',customer.id),'Read QA threads').length,0,'Opening chat created an empty thread');
 await input.fill('My private draft');await page.reload({waitUntil:'networkidle'});assert.equal(await input.inputValue(),'My private draft');
 await page.keyboard.press('Escape');await page.getByRole('button',{name:'Open support chat'}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Open support chat'}).evaluate(el=>el===document.activeElement),true);
 await page.getByRole('button',{name:'Open support chat'}).click();await input.fill('Lost-response QA message');
 let interrupted=false;const attemptedIds=[];
 await page.route('**/rest/v1/support_messages*',async route=>{
  if(route.request().method()==='POST'){
   attemptedIds.push(JSON.parse(route.request().postData()).id);
   if(!interrupted){interrupted=true;await route.fetch();await route.abort('failed');return;}
  }
  await route.continue();
 });
 await chat.getByRole('button',{name:'Send message',exact:true}).click();
 await page.getByText('Could not send',{exact:true}).first().waitFor();
 assert.equal(await input.inputValue(),'Lost-response QA message');
 await chat.getByRole('button',{name:'Send message',exact:true}).click();
 await waitFor(()=>input.inputValue(),v=>v==='','Retried draft not cleared');
 assert.equal(attemptedIds.length,2);assert.equal(attemptedIds[0],attemptedIds[1],'Retry changed message ID');
 const threads=must(await admin.from('support_threads').select('*').eq('user_id',customer.id),'QA threads');assert.equal(threads.length,1);
 const thread=threads[0];assert.equal(must(await admin.from('support_messages').select('id').eq('thread_id',thread.id),'QA messages').length,1,'Duplicate retry inserted two messages');
 must(await staff.client.from('support_messages').insert({thread_id:thread.id,sender_id:staff.id,sender_role:'admin',message:'QA staff reply arrived'}),'Staff reply');
 await chat.getByText('QA staff reply arrived',{exact:true}).waitFor();
 await chat.screenshot({path:'.openai/qa/support-chat-mobile.png'});await audit(page,'Open support chat');
 await chat.getByRole('button',{name:'Close ticket',exact:true}).click();
 const confirm=page.getByRole('alertdialog');await confirm.getByRole('button',{name:'Close ticket',exact:true}).click();
 await waitFor(async()=>must(await admin.from('support_threads').select('status').eq('id',thread.id).single(),'QA thread state').status,v=>v==='closed','Ticket did not close');
 await input.fill('QA reopen message');await chat.getByRole('button',{name:'Send message',exact:true}).click();await waitFor(()=>input.inputValue(),v=>v==='','Reopen send did not finish');
 await waitFor(async()=>must(await admin.from('support_threads').select('status').eq('id',thread.id).single(),'QA reopened state').status,v=>v==='open','Ticket did not reopen');
 console.log('PASS real support chat: no empty thread, private draft reload, Escape focus, lost-response retry without duplicate, staff realtime reply, close and reopen');
 const orderId=crypto.randomUUID();orders.push(orderId);
 must(await admin.rpc('reserve_checkout',{customer:customer.id,details:{id:orderId,session:'cs_qa_'+crypto.randomUUID(),game:'valorant',from_rank:'Iron I',to_rank:'Iron III',from_index:0,to_index:2,region:'EU',mode:'solo',addons:[],priority:false,base:10,total:10,tier:0,member_discount:0,friend:'',pct:0,friend_discount:0,credits:0,waived:false,contact_email:'qa-support@example.invalid',country:'LT',selection:'game=valorant&service=rank&from=0&to=2'}}),'QA pending order');
 let failOrder=true;await page.route('**/rest/v1/orders*',async route=>{if(failOrder&&route.request().method()==='GET'){await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({code:'temporarily_unavailable',message:'QA temporary network failure'})});return;}await route.continue();});
 await page.goto(origin+'/orders/'+orderId,{waitUntil:'networkidle'});await page.getByRole('button',{name:'Try again',exact:true}).waitFor();failOrder=false;await page.getByRole('button',{name:'Try again',exact:true}).click();
 await page.getByRole('heading',{name:'Order chat',exact:true}).waitFor();
 await audit(page,'Order detail');
 const orderInput=page.getByRole('textbox',{name:'Order chat',exact:true});await orderInput.fill('QA order message');await page.getByRole('button',{name:'Send',exact:true}).click();
 await waitFor(()=>orderInput.inputValue(),v=>v==='','Order draft not released');
 await waitFor(async()=>must(await admin.from('order_messages').select('id').eq('order_id',orderId),'QA order messages').length,v=>v===1,'Order message not sent');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 console.log('PASS real pending-order detail: recover from unavailable API, send message and mobile layout; no payment created or settled');
 await page.goto(origin+'/request?game=Counter-Strike+2&topic=Online+coaching',{waitUntil:'networkidle'});
 await page.getByLabel('Your name',{exact:true}).fill('QA customer');await page.getByLabel('Email',{exact:true}).fill('qa-support@example.invalid');await page.getByLabel('Message',{exact:true}).fill('QA coaching request with a durable reference');
 await page.reload({waitUntil:'networkidle'});assert.equal(await page.getByLabel('Message',{exact:true}).inputValue(),'QA coaching request with a durable reference');
 await page.getByRole('button',{name:'Request a personal quote',exact:true}).click();
 await page.getByRole('heading',{name:'Your request is saved',exact:true}).waitFor();const receipt=await page.getByLabel('Ticket reference',{exact:true}).inputValue();assert.match(receipt,/^[0-9a-f-]{36}$/);
 await page.reload({waitUntil:'networkidle'});assert.equal(await page.getByLabel('Ticket reference',{exact:true}).inputValue(),receipt);
 await audit(page,'Contact receipt');
 await page.screenshot({path:'.openai/qa/contact-receipt-mobile.png',fullPage:true});
 await page.evaluate(session=>{localStorage.setItem('sb-vcpbytvylxklxhqbcgdq-auth-token',JSON.stringify(session));},other.session);
 await page.reload({waitUntil:'networkidle'});assert.equal(await page.getByRole('heading',{name:'Your request is saved'}).count(),0);assert.equal(await page.getByLabel('Message',{exact:true}).inputValue(),'');
 assert.equal(errors.length,0);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 console.log('PASS real contact request: draft reload, persisted reference, account isolation and mobile layout');
 await context.close();
}catch(error){console.error(error.message);process.exitCode=1;}
finally{
 await browser?.close();
 if(orders.length){must(await admin.from('order_messages').delete().in('order_id',orders),'Clean QA order messages');must(await admin.from('orders').delete().in('id',orders),'Clean QA pending orders');}
 for(const id of users){const threads=must(await admin.from('support_threads').select('id').eq('user_id',id),'List QA cleanup threads');if(threads.length){must(await admin.from('support_messages').delete().in('thread_id',threads.map(t=>t.id)),'Clean QA messages');must(await admin.from('support_threads').delete().in('id',threads.map(t=>t.id)),'Clean QA threads');}}
 for(const id of users)must(await admin.auth.admin.deleteUser(id),'Clean QA identity');
}
