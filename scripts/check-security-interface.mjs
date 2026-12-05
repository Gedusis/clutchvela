// Local production UI fixtures only. Does not upload to Supabase or send mail/payment.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
const require=createRequire(import.meta.url),root=process.env.TEMP+'/cv-launch-qa/node_modules';
const {chromium}=require(root+'/playwright'),{default:AxeBuilder}=require(root+'/@axe-core/playwright');
const origin='http://127.0.0.1:8176',report=[];
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
async function audit(page,label){
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,label+' overflow');
 const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
 assert.deepEqual(axe.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)})),[],label+' accessibility');
 assert.equal(await page.locator('a[href*="elokings"],a[href*="ekbservice"],a[href*="valorantrankups"]').count(),0,'Legacy active link');report.push(label);
}
try{
 await mkdir('.openai/qa',{recursive:true});
 for(const width of [390,1440]){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(10000);
  for(const path of ['/contact','/become-a-booster','/coming-soon/instagram','/coming-soon/tiktok']){
   await page.goto(origin+path,{waitUntil:'networkidle'});const cookie=page.getByRole('button',{name:'Essential only',exact:true});if(await cookie.count())await cookie.click();
   await audit(page,width+' '+path);
   if(path.startsWith('/coming-soon/')){assert.equal(await page.locator('form').count(),0,'Unpersisted email form remains');assert.ok(await page.locator('a[href="/contact"]').count());}
  }
  await page.screenshot({path:`.openai/qa/social-pending-${width}.png`,fullPage:true});
  assert.deepEqual(errors,[]);await context.close();
  const signed=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'}),app=await signed.newPage();
  app.setDefaultTimeout(10000);
  app.on('pageerror',error=>errors.push(error.message));
  const id='22345678-1234-4234-8234-123456789abc',user={id,aud:'authenticated',role:'authenticated',email:'qa@example.invalid',app_metadata:{},user_metadata:{},created_at:new Date().toISOString()};
  const payload=Buffer.from(JSON.stringify({sub:id,role:'authenticated',exp:Math.floor(Date.now()/1000)+3600})).toString('base64url');
  const session={access_token:'eyJhbGciOiJIUzI1NiJ9.'+payload+'.fixture',refresh_token:'fixture-refresh',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user};
  const clip={id:'32345678-1234-4234-8234-123456789abc',user_id:id,title:'QA private clip',game:'valorant',storage_path:id+'/qa.mp4',publication_consent:true};
  await signed.addInitScript(session=>localStorage.setItem('sb-vcpbytvylxklxhqbcgdq-auth-token',JSON.stringify(session)),session);
  let loadFailed=true,postFailed=true,deleted=0,uploaded=0,consentFailed=true;
  await signed.route('https://vcpbytvylxklxhqbcgdq.supabase.co/**',route=>{
   const path=new URL(route.request().url()).pathname,method=route.request().method();let status=200,body=[];
   if(path==='/rest/v1/booster_applications'){
    if(method==='GET'){status=loadFailed?503:200;body=loadFailed?{message:'Temporary lookup failure'}:null;}
    else {status=postFailed?503:201;body=postFailed?{message:'Temporary submission failure'}:null;}
   }else if(path==='/rest/v1/coaching_clips'){
    if(method==='PATCH'){status=consentFailed?503:200;body=consentFailed?{message:'Temporary consent failure'}:{id:clip.id,publication_consent:false};}
    else body=[clip];
   }else if(path.startsWith('/storage/v1/object/')){
    if(method==='DELETE')deleted++;else if(method==='POST')uploaded++;
    body={Key:'QA proof'};
   }else if(path==='/rest/v1/profiles')body={user_id:id};else if(path==='/auth/v1/user')body=user;
   return route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
  });
  await app.goto(origin+'/become-a-booster',{waitUntil:'networkidle'});
  const cookie=app.getByRole('button',{name:'Essential only',exact:true});if(await cookie.count())await cookie.click();
  await app.getByRole('alert').waitFor();assert.equal(await app.locator('#handle').count(),0,'Application form shown after failed status lookup');
  loadFailed=false;await app.getByRole('button',{name:'Try again',exact:true}).click();await app.locator('#handle').waitFor();
  for(const [field,value] of Object.entries({handle:'QA applicant',discord:'qa.player',rank:'Immortal',region:'EU',games:'Valorant',languages:'English',why:'Temporary QA application for retry testing'}))await app.locator('#'+field).fill(value);
  await app.locator('#proofFile').setInputFiles({name:'proof.png',mimeType:'image/png',buffer:Buffer.from('QA fixture')});
  const submit=app.locator('form button[type="submit"]');await submit.click();
  await app.waitForFunction(()=>document.querySelector('form button[type="submit"]')&&!document.querySelector('form button[type="submit"]').disabled);
  assert.equal(await app.locator('#handle').inputValue(),'QA applicant');assert.equal(deleted,1,'Failed metadata submission did not attempt orphan cleanup');
  await audit(app,width+' failed application with preserved fields');
  postFailed=false;await submit.click();await app.locator('#handle').waitFor({state:'detached'});assert.equal(uploaded,2);
  await audit(app,width+' pending application after retry');
  await app.goto(origin+'/coaching-studio',{waitUntil:'networkidle'});await app.getByRole('button',{name:/QA private clip/}).click();
  const consent=app.getByRole('checkbox',{name:'I allow ClutchVela to use this clip in public examples.',exact:true}).last();
  assert.equal(await consent.isChecked(),true);await consent.click();await app.waitForFunction(()=>[...document.querySelectorAll('input[type="checkbox"]')].every(input=>!input.disabled));
  assert.equal(await consent.isChecked(),true,'Failed consent update was presented as saved');
  consentFailed=false;await consent.click();await app.waitForFunction(()=>[...document.querySelectorAll('input[type="checkbox"]')].every(input=>!input.disabled));assert.equal(await consent.isChecked(),false);
  await audit(app,width+' consent failure and withdrawal retry');assert.deepEqual(errors,[]);await signed.close();
 }
 await writeFile('.openai/qa/security-interface.json',JSON.stringify(report,null,2));console.log(JSON.stringify({checks:report.length,passed:report}));
}finally{await browser.close();}
