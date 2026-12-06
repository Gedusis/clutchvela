import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
const require=createRequire(import.meta.url),root=process.env.TEMP+'/cv-launch-qa/node_modules';
const {chromium,webkit}=require(root+'/playwright'),report=[];
for(const engine of ['chromium','webkit']){
 const browser=await(engine==='webkit'?webkit.launch({headless:true}):chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true}));
 try{for(const width of [390,1440]){
  const context=await browser.newContext({viewport:{width,height:900},isMobile:width===390,hasTouch:width===390,deviceScaleFactor:width===390?3:1,reducedMotion:'reduce'}),page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('http://127.0.0.1:8175/',{waitUntil:'networkidle'});const cookie=page.getByRole('button',{name:'Essential only',exact:true});if(await cookie.count())await cookie.click();
  const tiles=page.locator('.methodTiles');assert.equal(await tiles.count(),2);assert.equal(await page.locator('svg.paymentLogo').count(),0);
  for(let index=0;index<2;index++){await tiles.nth(index).scrollIntoViewIfNeeded();const logos=tiles.nth(index).locator('.paymentLogo img');assert.equal(await logos.count(),5);for(const logo of await logos.all()){await logo.scrollIntoViewIfNeeded();await logo.evaluate(image=>image.decode());assert.ok(await logo.evaluate(image=>image.complete&&image.naturalWidth>0));}await tiles.nth(index).screenshot({path:`.openai/qa/payment-${engine}-${width}-${index}.png`});}
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);report.push({engine,width,logosLoaded:10,passed:true});
  // A failed asset must leave a readable method name rather than a blank mark.
  await page.route('**/assets/pay-paypal.png',route=>route.abort());await page.reload({waitUntil:'networkidle'});await page.locator('.methodTiles').first().scrollIntoViewIfNeeded();await page.waitForFunction(()=>document.querySelector('.methodTiles .paymentLogo.paypal')?.classList.contains('logoFallback'));assert.equal(await page.locator('.methodTiles .paymentLogo.paypal').first().textContent(),'PayPal');
  await context.close();
 }}finally{await browser.close();}
}
await writeFile('.openai/qa/payment-artwork.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
