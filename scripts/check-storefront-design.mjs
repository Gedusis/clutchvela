// Public storefront regression check; no account or payment data is submitted.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
const require=createRequire(import.meta.url),root=process.env.TEMP+'/cv-launch-qa/node_modules';
const {chromium}=require(root+'/playwright'),{default:AxeBuilder}=require(root+'/@axe-core/playwright');
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true}),report=[];
try {
 for(const width of [360,768,1024,1440,1920]) {
  const context=await browser.newContext({viewport:{width,height:1000},reducedMotion:'no-preference'});
  const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('http://127.0.0.1:8181/',{waitUntil:'networkidle'});
  await page.locator('#catalog .gameCard').first().waitFor();
  assert.equal(await page.locator('.trustStrip,.valueGrid,.reviewNavigation').count(),0);
  assert.equal(await page.locator('.rvGroup').count(),2);
  assert.ok(await page.locator('.rvTrack').evaluate(node=>node.getAnimations().some(animation=>animation.playState==='running'&&animation.effect.getTiming().iterations===Infinity)));
  assert.equal(await page.locator('body>header nav').evaluate(node=>getComputedStyle(node).backgroundColor),'rgba(0, 0, 0, 0)');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'top overflow '+width);
  await page.screenshot({path:'.openai/qa/restored-hero-'+width+'.png'});
  await page.locator('#services').scrollIntoViewIfNeeded();await page.waitForTimeout(1200);
  const header=await page.locator('body>header').boundingBox();assert.ok(header.width<=Math.min(900,width-20)+2,'compact header '+width);
  await page.locator('[data-filter="cs"]').click();
  const reveal=await page.locator('[data-card="cs"]').evaluate(node=>node.getAnimations().map(a=>({duration:a.effect.getTiming().duration,frames:a.effect.getKeyframes()})));
  assert.ok(reveal.some(a=>a.duration===1100),'original reveal duration '+width);
  await page.locator('[data-filter="all"]').click();await page.waitForTimeout(1400);
  await page.locator('#reviews').scrollIntoViewIfNeeded();await page.waitForTimeout(1300);
  const before=await page.locator('.rvTrack').evaluate(node=>getComputedStyle(node).transform);await page.waitForTimeout(300);
  const after=await page.locator('.rvTrack').evaluate(node=>getComputedStyle(node).transform);assert.notEqual(before,after,'continuous review motion '+width);
  await page.locator('#reviews').screenshot({path:'.openai/qa/restored-reviews-'+width+'.png'});
  await page.locator('.rvPause').click();
  assert.equal(await page.locator('.rvTrack').evaluate(node=>node.getAnimations()[0].playState),'paused');
  await page.locator('.rvPause').click();
  await page.getByRole('button',{name:'Show all reviews',exact:true}).click();
  assert.equal(await page.locator('.rvRail.isExpanded .rvCard:visible').count(),12);
  await page.getByRole('button',{name:'Collapse reviews',exact:false}).click();await page.waitForTimeout(500);
  await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(400);
  if(await page.getByRole('button',{name:'Toggle navigation',exact:true}).isVisible())await page.getByRole('button',{name:'Toggle navigation',exact:true}).click();
  await page.getByRole('button',{name:'Services',exact:true}).click();assert.ok(await page.locator('#serviceDrop [data-service]').count()>0);
  await page.getByRole('button',{name:'Services',exact:true}).press('Escape');assert.equal(await page.locator('#serviceDrop').isVisible(),false);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(()=>document.querySelector('.rvTrack').getAnimations().every(animation=>animation.playState==='paused'));
  const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  const violations=axe.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'final overflow '+width);assert.deepEqual(errors,[]);
  report.push({width,errors,violations});console.log(JSON.stringify(report.at(-1)));await writeFile('.openai/qa/restored-motion-report.json',JSON.stringify(report,null,2));
  await context.close();
 }
} finally {await browser.close()}
