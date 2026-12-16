// Rank selector regression checks: public calculator only, no payment submission.
import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {writeFile} from 'node:fs/promises';
const require=createRequire(import.meta.url),root=process.env.TEMP+'/cv-launch-qa/node_modules';const {chromium}=require(root+'/playwright'),{default:AxeBuilder}=require(root+'/@axe-core/playwright');
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true}),report=[];
try{for(const width of [360,768,1024,1440,1920]){const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'}),page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
for(const [game,service]of [['valorant','rank'],['cs2','map'],['cs2','wingman'],['valorant','wins'],['cs2','rank']]){
 await page.goto(`http://127.0.0.1:8181/configure?game=${game}&service=${service}`,{waitUntil:'networkidle'});const consent=page.getByRole('button',{name:'Essential only',exact:true});if(await consent.count())await consent.click();await page.locator('#boost-step-goal').scrollIntoViewIfNeeded();
 const count=await page.locator('.rank-selector').count();assert.equal(count,game==='valorant'&&service==='wins'?1:game==='cs2'&&service==='rank'?0:2);
 const bad=await page.locator('.rank-selector,.rank-tier-grid,.rank-division-control>div').evaluateAll(nodes=>nodes.filter(n=>['auto','scroll'].includes(getComputedStyle(n).overflowY)||n.getBoundingClientRect().right>innerWidth+1).length);assert.equal(bad,0,'no clipped/scrolled rank selectors '+width+' '+game+'/'+service);
 if(game==='valorant'&&service==='rank'){
  const desired=page.getByRole('radiogroup',{name:'Desired rank · Tier',exact:true});await desired.getByRole('radio',{name:'Iron',exact:true}).click();assert.equal(await page.getByRole('radiogroup',{name:'Desired rank · Division'}).getByRole('radio',{name:'Iron I',exact:true}).isDisabled(),true);
  await page.getByRole('button',{name:'Silver I → Platinum I',exact:true}).click();const current=page.getByRole('radiogroup',{name:'Current rank · Tier'});await current.getByRole('radio',{name:'Silver',exact:true}).focus();await page.keyboard.press('ArrowRight');assert.equal(await current.getByRole('radio',{name:'Gold',exact:true}).getAttribute('aria-checked'),'true');await page.keyboard.press('ArrowLeft');
 }else if(game==='cs2'&&service!=='rank'){
  await page.getByRole('button',{name:'Gold Nova I → Master Guardian I',exact:true}).click();const current=page.getByRole('radiogroup',{name:'Current rank · Division'});await current.getByRole('radio',{name:'Gold Nova II',exact:true}).click();
 }else if(game==='cs2'){
  await page.getByRole('button',{name:'10,000 → 15,000',exact:true}).click();assert.equal(await page.getByPlaceholder('e.g. 8200').inputValue(),'10000');assert.equal(await page.getByPlaceholder('e.g. 18500').inputValue(),'15000');
 }else{
  const tier=page.getByRole('radiogroup',{name:'Your current rank · Tier'});await tier.getByRole('radio',{name:'Immortal',exact:true}).click();assert.equal(await tier.getByRole('radio',{name:'Immortal',exact:true}).getAttribute('aria-checked'),'true');
 }
 if(count){await page.locator('.rank-selector').first().scrollIntoViewIfNeeded();await page.locator('.rank-selector').first().screenshot({path:`.openai/qa/rank-step3-${width}-${game}-${service}.png`});const missing=await page.locator('.rank-selector').first().locator('img').evaluateAll(images=>images.filter(img=>img.complete&&img.naturalWidth===0).length);assert.equal(missing,0,'rank images');}
 if(width<1024){await page.getByRole('button',{name:'View details',exact:true}).click();}
 if(service!=='wins'){const summary=page.locator('.boost-summary');assert.ok(await summary.locator('.rank-distance').count()>0);if(count)assert.equal(await summary.locator('.rank-summary-path img').count(),2);}
 if(width<1024)await page.getByRole('button',{name:'Hide details',exact:true}).click();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();const violations=axe.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}));report.push({width,game,service,errors:[...errors],violations});console.log(JSON.stringify(report.at(-1)));await writeFile('.openai/qa/rank-selectors-report.json',JSON.stringify(report,null,2));assert.deepEqual(errors,[]);
}await context.close();}}finally{await browser.close()}
