// Display and navigation checks only: no order or payment is submitted.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
const require=createRequire(import.meta.url),root=process.env.TEMP+'/cv-launch-qa/node_modules';
const {chromium}=require(root+'/playwright'),{default:AxeBuilder}=require(root+'/@axe-core/playwright');
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true}),report=[];
try{for(const width of [360,768,1024,1440,1920]){
 const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'}),page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
 for(const game of ['valorant','cs2']){
  await page.goto(`http://127.0.0.1:8181/configure?game=${game}&service=${game==='cs2'?'map':'rank'}&region=NA&mode=duo&addons=stream,appear-offline&priority=1`,{waitUntil:'networkidle'});
  const consent=page.getByRole('button',{name:'Essential only',exact:true});if(await consent.count())await consent.click();
  if(width<1024)await page.getByRole('button',{name:'View details',exact:true}).click();
  const summary=page.locator('.boost-summary'),breakdown=summary.getByRole('region',{name:'Price breakdown'});
  assert.equal(await breakdown.locator('[data-price-line]').count(),6);
  for(const name of ['Stream Games','Appear Offline','Priority order'])assert.ok((await breakdown.innerText()).includes(name));
  const sum=await breakdown.locator('dd').evaluateAll(nodes=>nodes.reduce((sum,n)=>sum+Math.round(Number(n.textContent.replace(/[^\d.-]/g,''))*100),0));
  const total=Math.round(Number((await summary.locator('.boost-summary-total').innerText()).replace(/[^\d.-]/g,''))*100);assert.equal(sum,total);
  assert.ok((await summary.innerText()).includes('Stripe checkout'));assert.equal(await page.locator('.boost-availability[data-available=false]').count(),1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  const clipped=await breakdown.locator('dl>div').evaluateAll(nodes=>nodes.filter(n=>n.scrollWidth>n.clientWidth+1).length);assert.equal(clipped,0);
  if(width>=1024){const box=await summary.locator('.summary-checkout').boundingBox();assert.ok(box.y+box.height<=900,'desktop checkout stays visible');}
  await page.screenshot({path:`.openai/qa/summary-step5-${width}-${game}.png`});
  const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();const violations=axe.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}));assert.deepEqual(violations,[]);assert.deepEqual(errors,[]);
  if(width<1024){await page.getByRole('region',{name:'Order summary',exact:true}).press('Escape');await page.waitForFunction(()=>document.activeElement?.classList.contains('summary-details-toggle'));}
  const next=page.locator('.boost-next-steps');await next.scrollIntoViewIfNeeded();assert.equal(await next.locator('ol>li').count(),3);
  const links=await next.getByRole('link').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href')));assert.deepEqual(links,['/contact','/refund-policy','/terms','/privacy']);
  await next.screenshot({path:`.openai/qa/next-step5-${width}-${game}.png`});
  report.push({width,game,lineSumCents:sum,totalCents:total,errors:[...errors],violations});console.log(JSON.stringify(report.at(-1)));
 }
 await context.close();
}await writeFile('.openai/qa/boost-summary-report.json',JSON.stringify(report,null,2));}finally{await browser.close()}
