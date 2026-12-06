// Isolated browser fixtures; no customer records, messages or credentials are sent to staging.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
const require=createRequire(import.meta.url),root=process.env.TEMP+'/cv-launch-qa/node_modules';
const {chromium}=require(root+'/playwright'),{default:AxeBuilder}=require(root+'/@axe-core/playwright');
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true}),report=[];
try{for(const width of [390,1440]){
 const context=await browser.newContext({viewport:{width,height:950},reducedMotion:'reduce'}),page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
 const id='22345678-1234-4234-8234-123456789abc',user={id,aud:'authenticated',role:'authenticated',email:'qa@example.invalid',app_metadata:{},user_metadata:{},created_at:new Date().toISOString()};
 const payload=Buffer.from(JSON.stringify({sub:id,role:'authenticated',exp:Math.floor(Date.now()/1000)+3600})).toString('base64url');
 const session={access_token:'eyJhbGciOiJIUzI1NiJ9.'+payload+'.fixture',refresh_token:'fixture-refresh',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user};
 await context.addInitScript(session=>localStorage.setItem('sb-vcpbytvylxklxhqbcgdq-auth-token',JSON.stringify(session)),session);
 let failed=true;
 await page.route('**/vcpbytvylxklxhqbcgdq.supabase.co/**',async route=>{
  const url=route.request().url();let data=[];
  if(url.includes('/auth/v1/user'))data=user;
  if(url.includes('/user_roles'))data=[{role:'admin'}];
  if(url.includes('/support_threads'))data=['A','B'].map(name=>({id:name,user_id:null,subject:'Ticket '+name,last_message_at:'2026-12-01T12:00:00Z',status:'open',ticket_type:'support',guest_name:'Customer '+name,guest_email:null,assigned_to:null,support_messages:[{sender_role:'customer',created_at:'2026-12-01T12:00:00Z'}]}));
  if(url.includes('/support_messages')&&failed)return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({message:'Unavailable'})});
  if(url.includes('/support_messages'))data=[{id:'m',message:'Recovered history',sender_id:null,sender_role:'customer',created_at:'2026-12-01T12:00:00Z'}];
  return route.fulfill({contentType:'application/json',body:JSON.stringify(data)});
 });
 await page.goto('http://127.0.0.1:8175/admin/support',{waitUntil:'networkidle'});const cookie=page.getByRole('button',{name:'Essential only',exact:true});if(await cookie.count())await cookie.click();
 await page.getByRole('button',{name:'Try again',exact:true}).waitFor();await page.getByRole('button',{name:'Unread only (2)',exact:true}).waitFor();failed=false;await page.getByRole('button',{name:'Try again',exact:true}).click();await page.getByText('Recovered history',{exact:true}).waitFor();await page.getByRole('button',{name:'Unread only (1)',exact:true}).waitFor();
 const input=page.getByRole('textbox',{name:'Reply to selected ticket'});await input.fill('Reply to A');await page.getByRole('button',{name:/^Ticket B/}).click();await page.waitForFunction(()=>document.querySelector('[aria-label="Reply to selected ticket"]')?.value==='');await input.fill('Reply to B');await page.getByRole('button',{name:/^Ticket A/}).click();await page.waitForFunction(()=>document.querySelector('[aria-label="Reply to selected ticket"]')?.value==='Reply to A');
 await page.getByRole('button',{name:'Unread only (0)',exact:true}).waitFor();await page.reload({waitUntil:'networkidle'});await page.getByRole('button',{name:'Unread only (0)',exact:true}).waitFor();await page.getByRole('button',{name:'Unread only (0)',exact:true}).click();await page.getByText('No unread tickets.',{exact:true}).waitFor();await page.getByRole('button',{name:'Unread only (0)',exact:true}).click();await page.getByLabel('Search tickets',{exact:true}).fill('Customer B');await page.getByRole('button',{name:/^Ticket B/}).waitFor();assert.equal(await page.getByRole('button',{name:/^Ticket A/}).count(),0);await page.getByLabel('Search tickets',{exact:true}).fill('missing');await page.getByText('No matching tickets. Try another search or clear the filters.',{exact:true}).waitFor();await page.getByRole('button',{name:'Clear filters',exact:true}).click();
 await input.fill('Hello!');await page.getByLabel('Insert reply template',{exact:true}).selectOption('coaching');assert.match(await input.inputValue(),/Hello!\n\nPlease tell us your game/);
 const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();assert.deepEqual(axe.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)})),[]);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
 await page.screenshot({path:`.openai/qa/admin-support-${width}.png`,fullPage:true});report.push({width,passed:true,accessibilityViolations:0,overflow:false});await context.close();
}await writeFile('.openai/qa/admin-support.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));}finally{await browser.close();}
