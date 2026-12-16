// Real-browser motion checks, using public pages without submitting forms or payments.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
const require=createRequire(import.meta.url),{chromium}=require(process.env.TEMP+'/cv-launch-qa/node_modules/playwright');
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true}),report=[];
try {
 for(const width of [360,768,1024,1440]) {
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'no-preference'});
  await context.addInitScript(()=>{
   window.__pageMotion=[];
   const animate=Element.prototype.animate;
   Element.prototype.animate=function(frames,options){
    if(this.hasAttribute('data-page-reveal'))window.__pageMotion.push({direction:this.dataset.pageReveal,duration:options.duration,frames});
    return animate.call(this,frames,options);
   };
  });
  const page=await context.newPage();
  for(const path of ['/configure?game=cs2&service=placement','/configure?game=valorant&service=rank','/membership','/request?game=Valorant&topic=Online+coaching','/auth','/aim-training']) {
   const errors=[];const handle=e=>errors.push(e.message);page.on('pageerror',handle);
   await page.goto('http://127.0.0.1:8181'+path,{waitUntil:'networkidle'});
   const consent=page.getByRole('button',{name:'Essential only',exact:true});if(await consent.count())await consent.click();
   await page.waitForFunction(()=>document.querySelector('[data-page-reveal]'));
   const recorded=await page.evaluate(()=>window.__pageMotion);assert.ok(recorded.some(m=>m.duration===1100),'same reveal timing '+path);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'no overflow during motion '+width+' '+path);
   await page.waitForTimeout(1200);
   if(path.includes('cs2')) {
    if(width<1024)await page.getByRole('button',{name:'View details',exact:true}).click();
    assert.match(await page.locator('.boost-summary').innerText(),/CS2 Premier placements · flat rate/);
    assert.doesNotMatch(await page.locator('.boost-summary').innerText(),/Valorant/);
    await page.locator('.boost-summary').screenshot({path:'.openai/qa/product-step1-summary-'+width+'.png'});
   }
   if(path.includes('cs2')&&width<1024)await page.getByRole('button',{name:'Hide details',exact:true}).click();
   if(path.includes('valorant&service=rank')) {
    await page.getByRole('radiogroup',{name:'Desired rank · Tier'}).getByRole('radio',{name:'Iron',exact:true}).click();
    assert.ok(await page.locator('button[disabled][title="Select a higher rank than your current one"]').count()>0);
    await page.locator('#bundles').scrollIntoViewIfNeeded();await page.waitForTimeout(100);
    const directions=await page.evaluate(()=>[...document.querySelectorAll('.bundle-card[data-page-reveal]')].map(n=>n.dataset.pageReveal));
    assert.deepEqual(directions,['left','right','left']);
    await page.waitForTimeout(1400);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   }
   assert.deepEqual(errors,[]);page.off('pageerror',handle);report.push({width,path,motions:recorded.length,errors});console.log(JSON.stringify(report.at(-1)));
  }
  await context.close();
 }
 const reduced=await browser.newContext({viewport:{width:360,height:900},reducedMotion:'reduce'}),page=await reduced.newPage();
 for(const path of ['/configure?game=valorant&service=rank','/auth']) {
  await page.goto('http://127.0.0.1:8181'+path,{waitUntil:'networkidle'});
  assert.ok(await page.locator('[data-page-reveal]').count()>0);
  assert.equal(await page.evaluate(()=>document.getAnimations().filter(a=>a.effect?.target?.hasAttribute('data-page-reveal')).length),0);
  assert.equal(await page.locator('main').evaluate(n=>getComputedStyle(n).visibility),'visible');
 }
 await reduced.close();await writeFile('.openai/qa/page-reveals-report.json',JSON.stringify(report,null,2));
} finally {await browser.close()}
