import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
const require=createRequire(import.meta.url),root=process.env.TEMP+'/cv-launch-qa/node_modules';
const {chromium,webkit}=require(root+'/playwright'),{default:AxeBuilder}=require(root+'/@axe-core/playwright'),report=[];
for(const engine of ['chromium','webkit']){
 const browser=await(engine==='webkit'?webkit.launch({headless:true}):chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true}));
 try{for(const width of engine==='webkit'?[390]:[390,768,1440]){
  const context=await browser.newContext({viewport:{width,height:950},isMobile:width===390,hasTouch:width===390,reducedMotion:'reduce'}),page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
  async function audit(state){const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();assert.deepEqual(axe.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)})),[]);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);report.push({engine,width,state,passed:true});}
  for(const [game,service] of [['valorant','rank'],['cs2','rank'],['cs2','map']]){
   await page.goto('http://127.0.0.1:8175/configure?'+new URLSearchParams({game,service,map:'mirage'})+'#bundles',{waitUntil:'networkidle'});const cookie=page.getByRole('button',{name:'Essential only',exact:true});if(await cookie.count())await cookie.click();const section=page.locator('#bundles');assert.equal(await section.locator('.bundle-card').count(),3);assert.equal(await section.getAttribute('data-boost-game'),game);
   for(const image of await section.locator('.bundle-art img').all()){await image.scrollIntoViewIfNeeded();await image.evaluate(node=>node.decode());assert.ok(await image.evaluate(node=>node.naturalWidth>0));}
   const urls=await section.locator('.bundle-card').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('href')));assert.ok(urls.every(url=>url.includes(game==='valorant'?'/bundles/':service==='map'?'cs2-competitive':'cs2-premier')));await audit(game+'-'+service+'-cards');await section.screenshot({path:`.openai/qa/bundles-${engine}-${width}-${game}-${service}.png`});
   await section.locator('.bundle-card').first().click();await page.getByRole('button',{name:'Get this bundle',exact:true}).waitFor();if(service==='map')await page.getByLabel('Competitive map',{exact:true}).selectOption('dust2');await audit(game+'-'+service+'-detail');await page.getByRole('button',{name:'Get this bundle',exact:true}).click();await page.getByRole('region',{name:'Review your boost',exact:true}).waitFor();const checkout=new URL(page.url());assert.equal(checkout.searchParams.get('game'),game);assert.equal(checkout.searchParams.get('service'),service);assert.ok(checkout.searchParams.get('bundle'));if(service==='map')assert.equal(checkout.searchParams.get('map'),'dust2');if(game==='cs2'&&service==='rank'){assert.equal(checkout.searchParams.get('fromRating'),'5000');assert.equal(checkout.searchParams.get('toRating'),'10000');}await audit(game+'-'+service+'-checkout');
  }
  await page.goto('http://127.0.0.1:8175/configure?game=valorant&service=rank',{waitUntil:'networkidle'});await page.locator('#calculator').getByRole('button',{name:'Counter-Strike 2',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#bundles')?.getAttribute('data-boost-game')==='cs2');assert.equal(await page.locator('#bundles .bundle-card').count(),3);await context.close();
 }}finally{await browser.close();}
}
await writeFile('.openai/qa/bundles-interface.json',JSON.stringify(report,null,2));console.log(JSON.stringify({passed:report.length}));
