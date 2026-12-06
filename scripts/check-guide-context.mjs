// Public guide navigation only; no ticket submission, payments or AI-provider requests.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
const require=createRequire(import.meta.url),root=process.env.TEMP+'/cv-launch-qa/node_modules';
const {chromium}=require(root+'/playwright'),{default:AxeBuilder}=require(root+'/@axe-core/playwright');
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true}),report=[];
try{for(const width of [390,1440]){
 const context=await browser.newContext({viewport:{width,height:950},reducedMotion:'reduce'}),page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('http://127.0.0.1:8175/',{waitUntil:'networkidle'});const cookie=page.getByRole('button',{name:'Essential only',exact:true});if(await cookie.count())await cookie.click();
 await page.locator('.launcher').click();const input=page.locator('.chat input');await input.fill('CS2 competitive');await page.locator('.chat form').evaluate(form=>form.requestSubmit());
 const quote=page.locator('.chat a').filter({hasText:'Build my boost'});await quote.waitFor();let url=new URL(await quote.getAttribute('href'));assert.equal(url.searchParams.get('game'),'cs2');assert.equal(url.searchParams.get('service'),'map');
 await page.locator('.chat form button').waitFor({state:'visible'});await page.waitForFunction(()=>!document.querySelector('.chat form button')?.disabled);await input.fill('personal routine');await page.locator('.chat form').evaluate(form=>form.requestSubmit());
 const routine=page.locator('.chat a').filter({hasText:'Build my routine'});await routine.waitFor();url=new URL(await routine.getAttribute('href'));assert.equal(url.searchParams.get('game'),'cs2');assert.equal(url.hash,'#routine-builder');
 await page.locator('.humanSupport').click();await page.waitForURL('**/request?**');await page.getByLabel('Message',{exact:true}).waitFor();url=new URL(page.url());assert.equal(url.searchParams.get('game'),'Counter-Strike 2');assert.equal(url.searchParams.get('topic'),'Order question');assert.equal(await page.locator('#subject').inputValue(),'Order question');assert.match(await page.getByLabel('Message',{exact:true}).inputValue(),/CS2 competitive/);
 const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();assert.deepEqual(axe.violations.map(v=>v.id),[]);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
 await page.screenshot({path:`.openai/qa/guide-context-${width}.png`,fullPage:true});report.push({width,passed:true});await context.close();
}await writeFile('.openai/qa/guide-context.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));}finally{await browser.close();}
