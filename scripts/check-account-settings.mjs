// Real disposable staging identities only. No emails, payments or production users.
import assert from 'node:assert/strict';
import {createClient} from '@supabase/supabase-js';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
const require=createRequire(import.meta.url),root=process.env.TEMP+'/cv-launch-qa/node_modules';
const {chromium}=require(root+'/playwright'),{default:AxeBuilder}=require(root+'/@axe-core/playwright');
const url='https://vcpbytvylxklxhqbcgdq.supabase.co',origin='http://127.0.0.1:8175',pub=process.env.CLUTCHVELA_QA_PUBLISHABLE_KEY,service=process.env.CLUTCHVELA_QA_SERVICE_KEY;
assert.ok(pub&&service,'Explicit staging credentials required');
const options={auth:{persistSession:false,autoRefreshToken:false}},admin=createClient(url,service,options),users=[],report=[];
const email='cv-settings-'+crypto.randomUUID()+'@example.invalid';let password='Cv!'+crypto.randomUUID()+'aZ9',browser;
const must=(r,label)=>{if(r.error)throw Error(label+': '+r.error.message);return r.data;};
async function login(secret){const c=createClient(url,pub,options);return c.auth.signInWithPassword({email,password:secret});}
async function audit(page,label,width){const a=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();assert.equal(a.violations.length,0,label+': '+JSON.stringify(a.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}))));assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,label+' overflow');report.push({width,label,violations:0});}
async function contextFor(session,width){const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});await context.addInitScript(({session})=>{if(location.origin==='http://127.0.0.1:8175'&&!localStorage.getItem('cv-settings-seeded')){localStorage.setItem('sb-vcpbytvylxklxhqbcgdq-auth-token',JSON.stringify(session));localStorage.setItem('cv-settings-seeded','1');}},{session});return context;}
try{
 const user=must(await admin.auth.admin.createUser({email,password,email_confirm:true}),'Create settings QA account').user;users.push(user.id);
 browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 for(const width of [390,1440]){
  const session=must(await login(password),'QA sign in').session,context=await contextFor(session,width),page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
  let failProfile=true;await page.route('**/rest/v1/profiles*',async route=>{if(failProfile&&route.request().method()==='GET'&&new URL(route.request().url()).searchParams.get('select')==='display_name'){await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({message:'QA temporary failure'})});return;}await route.continue();});
  await page.goto(origin+'/account',{waitUntil:'networkidle'});const cookie=page.getByRole('button',{name:'Essential only',exact:true});if(await cookie.count())await cookie.click();
  await page.getByText('We could not load your profile.',{exact:true}).waitFor();failProfile=false;await page.getByRole('button',{name:'Try again',exact:true}).click();
  const name=page.getByLabel('Display name',{exact:true});await name.fill('QA name '+width);await page.getByRole('button',{name:'Save',exact:true}).click();await page.getByText('Your name has been saved.',{exact:true}).waitFor();
  assert.equal(must(await admin.from('profiles').select('display_name').eq('user_id',user.id).single(),'Read saved name').display_name,'QA name '+width);await page.reload({waitUntil:'networkidle'});assert.equal(await name.inputValue(),'QA name '+width);await audit(page,'Profile loaded and saved',width);
  await page.getByRole('link',{name:'Forgot your current password?',exact:true}).click();await page.getByRole('button',{name:'Send reset link',exact:true}).waitFor();assert.equal(new URL(page.url()).searchParams.get('mode'),'recovery');await page.goBack({waitUntil:'networkidle'});await name.waitFor();
  const current=page.getByLabel('Current password',{exact:true}),next=page.getByLabel('New password',{exact:true}),confirm=page.getByLabel('Confirm new password',{exact:true}),submit=page.getByRole('button',{name:'Update password',exact:true});
  const replacement='Cv!'+crypto.randomUUID()+'B7';await current.fill('WrongPassword99!');await next.fill(replacement);await confirm.fill(replacement);await submit.click();await page.getByText('Your current password is incorrect. Please try again.',{exact:true}).waitFor();assert.equal((await login(password)).error,null);await audit(page,'Incorrect current password rejected',width);
  let failPassword=true;await page.route('**/auth/v1/user',async route=>{if(failPassword&&route.request().method()==='PUT'){await route.abort('failed');return;}await route.continue();});
  await current.fill(password);await submit.click();await page.getByText('Your password could not be changed. Retry or use password recovery.',{exact:true}).waitFor();assert.equal(await next.inputValue(),replacement);failPassword=false;
  await submit.click();await page.getByText('Your password has been updated.',{exact:true}).waitFor();assert.equal(await next.inputValue(),'');assert.equal(await current.inputValue(),'');assert.ok((await login(password)).error,'Old password still accepted');password=replacement;assert.equal((await login(password)).error,null,'New password rejected');
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('sb-vcpbytvylxklxhqbcgdq-auth-token')).user.id),user.id);await audit(page,'Password changed after failed request retry',width);
  await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:'.openai/qa/account-settings-'+width+'.png',fullPage:true});
  await page.route('**/auth/v1/logout*',route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({msg:'QA logout unavailable'})}));
  await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.waitForURL('**/auth');assert.equal(await page.evaluate(()=>localStorage.getItem('sb-vcpbytvylxklxhqbcgdq-auth-token')),null);assert.equal(errors.length,0,errors.join('\n'));await context.close();
  console.log('PASS '+width+'px: real profile persistence, incorrect current password, password retry and old/new sign-in, session identity, local logout despite unavailable server');
 }
 const guest=createClient(url,pub,options),guestSession=must(await guest.auth.signInAnonymously(),'Create QA guest').session;users.push(guestSession.user.id);const context=await contextFor(guestSession,390),page=await context.newPage();await page.goto(origin+'/account',{waitUntil:'networkidle'});const cookie=page.getByRole('button',{name:'Essential only',exact:true});if(await cookie.count())await cookie.click();await page.getByRole('heading',{name:'Guest checkout account',exact:true}).waitFor();assert.equal(await page.getByLabel('Current password',{exact:true}).count(),0);await page.getByRole('button',{name:'Sign out',exact:true}).click();const dialog=page.getByRole('alertdialog');await dialog.waitFor();await audit(page,'Guest sign-out confirmation',390);await dialog.getByRole('button',{name:'Cancel',exact:true}).click();assert.equal(new URL(page.url()).pathname,'/account');await context.close();
 await mkdir('.openai/qa',{recursive:true});await writeFile('.openai/qa/account-settings.json',JSON.stringify(report,null,2));
}catch(error){console.error(error.message);process.exitCode=1;}
finally{await browser?.close();for(const id of users)must(await admin.auth.admin.deleteUser(id),'Clean QA identity');console.log('QA identities removed. No email or payment sent.');}
