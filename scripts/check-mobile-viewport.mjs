// Local production UI checks. Keyboard geometry is simulated, not a physical iOS keyboard test.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
const require=createRequire(import.meta.url),root=process.env.CLUTCHVELA_BROWSER_TOOLS||process.env.TEMP+'/cv-launch-qa/node_modules';
const {chromium}=require(root+'/playwright'),{default:AxeBuilder}=require(root+'/@axe-core/playwright');
const origin=process.env.CLUTCHVELA_PREVIEW||'http://127.0.0.1:8176';
assert.match(origin,/^http:\/\/(127\.0\.0\.1|localhost):\d+$/);
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true}),report=[];
await mkdir('.openai/qa',{recursive:true});
async function keyboard(page,height,offsetTop=0){await page.evaluate(({height,offsetTop})=>{
 Object.defineProperties(visualViewport,{height:{configurable:true,value:height},offsetTop:{configurable:true,value:offsetTop}});
 visualViewport.dispatchEvent(new Event('resize'));
},{height,offsetTop});}
async function visibleWithin(page,locator,height,offsetTop=0){
 await page.waitForFunction(({height,offsetTop})=>document.documentElement.style.getPropertyValue('--cv-viewport-height')===height+'px',{height,offsetTop});
 const rect=await locator.boundingBox();
 if(!rect||rect.y<offsetTop-1||rect.y+rect.height>height+offsetTop+1)console.log(await page.evaluate(()=>({height:innerHeight,vars:document.documentElement.getAttribute('style'),panel:[...document.querySelectorAll('.support-panel,.chat:not([hidden])')].map(el=>({rect:el.getBoundingClientRect().toJSON(),maxHeight:getComputedStyle(el).maxHeight,bottom:getComputedStyle(el).bottom,position:getComputedStyle(el).position,transform:getComputedStyle(el).transform}))})));
 assert.ok(rect&&rect.y>=offsetTop-1&&rect.y+rect.height<=height+offsetTop+1,'Control outside visible viewport: '+JSON.stringify(rect));
}
async function audit(page,label){
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,label+' horizontal overflow');
 const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
 assert.deepEqual(result.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)})),[],label+' accessibility');report.push(label);
}
try{
 for(const width of [360,390]){
  const context=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true}),page=await context.newPage(),errors=[];
  page.setDefaultTimeout(10000);console.log('Checking mobile width '+width);
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'/');await page.locator('.avatars img').first().waitFor();
  await page.waitForTimeout(1700);
  assert.equal(await page.locator('video').getAttribute('src'),null,'Mobile hero automatically loaded video');
  assert.equal(await page.locator('image[href*="pay-"]').count(),0,'Below-fold payment images eagerly loaded');
  await page.locator('.methodTiles').first().scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>[...document.querySelectorAll('.methodTiles image')].slice(0,5).every(image=>image.hasAttribute('href')));
  await page.evaluate(()=>scrollTo(0,0));
  const menu=page.getByRole('button',{name:'Toggle navigation',exact:true});
  await menu.click();await page.keyboard.press('Escape');assert.equal(await menu.getAttribute('aria-expanded'),'false');await menu.click();await page.locator('h1').click();assert.equal(await menu.getAttribute('aria-expanded'),'false');
  await page.getByRole('button',{name:'Open service assistant',exact:true}).click();
  const chat=page.locator('.chat'),question=chat.getByRole('textbox',{name:'Your question'});
  await question.fill('How can I book coaching?');
  for(const [height,offsetTop] of [[420,0],[420,60],[320,0]]){
   await keyboard(page,height,offsetTop);await visibleWithin(page,question,height,offsetTop);await visibleWithin(page,chat.getByRole('button',{name:'Send',exact:true}),height,offsetTop);
  }
  await chat.screenshot({path:`.openai/qa/guide-keyboard-${width}.png`});await audit(page,`Guide with 320px visual viewport at ${width}px`);
  await keyboard(page,844);await page.getByRole('button',{name:'Close assistant',exact:true}).click();
  await page.locator('.motion').click();await page.waitForFunction(()=>Boolean(document.querySelector('video').getAttribute('src')));
  await context.close();

  // Fixture-only signed-in support state: requests cannot reach a real account or database.
  const signed=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'}),support=await signed.newPage();
  support.setDefaultTimeout(10000);
  const id='22345678-1234-4234-8234-123456789abc',user={id,aud:'authenticated',role:'authenticated',email:'qa@example.invalid',app_metadata:{},user_metadata:{},created_at:new Date().toISOString()};
  const payload=Buffer.from(JSON.stringify({sub:id,role:'authenticated',exp:Math.floor(Date.now()/1000)+3600})).toString('base64url');
  const session={access_token:'eyJhbGciOiJIUzI1NiJ9.'+payload+'.fixture',refresh_token:'fixture-refresh',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user};
  await signed.addInitScript(session=>localStorage.setItem('sb-vcpbytvylxklxhqbcgdq-auth-token',JSON.stringify(session)),session);
  await signed.route('https://vcpbytvylxklxhqbcgdq.supabase.co/**',route=>{
   const path=new URL(route.request().url()).pathname;
   const body=path==='/auth/v1/user'?user:path==='/rest/v1/profiles'?{user_id:id,display_name:'QA player',credit_balance:0}:path==='/rest/v1/support_threads'?null:[];
   return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
  });
  support.on('pageerror',e=>errors.push(e.message));
  await support.goto(origin+'/contact?chat=open',{waitUntil:'networkidle'});
  const cookie=support.getByRole('button',{name:'Essential only',exact:true});if(await cookie.count())await cookie.click();
  const panel=support.getByRole('dialog',{name:'ClutchVela Support'}),message=panel.getByRole('textbox',{name:'Message to support'});
  await message.waitFor();await message.fill('A mobile draft that must survive resizing');
  for(const [height,offsetTop] of [[420,0],[420,60],[320,0]]){
   await keyboard(support,height,offsetTop);await visibleWithin(support,message,height,offsetTop);await visibleWithin(support,panel.getByRole('button',{name:'Send message',exact:true}),height,offsetTop);
  }
  assert.equal(await message.inputValue(),'A mobile draft that must survive resizing');
  await panel.screenshot({path:`.openai/qa/support-keyboard-${width}.png`});await audit(support,`Support with 320px visual viewport at ${width}px`);
  await keyboard(support,844);await support.keyboard.press('Escape');assert.equal(await panel.count(),0);
  await support.evaluate(()=>{delete visualViewport.height;delete visualViewport.offsetTop;});
  await support.setViewportSize({width,height:420});
  const navButton=support.locator('[aria-controls="mobile-navigation"]');await navButton.click();
  const navigation=support.locator('#mobile-navigation');await navigation.locator('a').last().scrollIntoViewIfNeeded();await visibleWithin(support,navigation.locator('a').last(),420);
  await support.keyboard.press('Escape');assert.equal(await navButton.getAttribute('aria-expanded'),'false');assert.equal(await navButton.evaluate(el=>el===document.activeElement),true);
  await navButton.click();await support.mouse.click(2,410);assert.equal(await navButton.getAttribute('aria-expanded'),'false');
  await audit(support,`Short-height contact form at ${width}px`);
  assert.deepEqual(errors,[],'Runtime errors');await signed.close();
 }
 // Desktop and reduced-motion behavior remain deliberate.
 for(const reduced of [false,true]){
  const context=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:reduced?'reduce':'no-preference'}),page=await context.newPage();
  await page.goto(origin+'/');await page.locator('.avatars img').first().waitFor();await page.waitForTimeout(1700);
  assert.equal(Boolean(await page.locator('video').getAttribute('src')),!reduced,'Desktop autoplay preference');await context.close();
 }
 await writeFile('.openai/qa/mobile-viewport.json',JSON.stringify({checks:report,keyboard:'simulated VisualViewport resize/scroll; physical Safari keyboard not tested'},null,2));
 console.log(JSON.stringify({checks:report.length,passed:report,video:'mobile manual, desktop automatic, reduced-motion manual',logos:'deferred until near viewport'}));
}finally{await browser.close();}
