// Step-two product layout: no order or payment is submitted.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
const require=createRequire(import.meta.url),root=process.env.TEMP+'/cv-launch-qa/node_modules';
const {chromium}=require(root+'/playwright'),{default:AxeBuilder}=require(root+'/@axe-core/playwright');
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true}),report=[];
try{for(const width of [360,768,1024,1440,1920]){
 const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'}),page=await context.newPage();
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 for(const query of ['game=valorant&service=rank','game=cs2&service=rank&fromRating=5000&toRating=6000','game=cs2&service=placement']){
  await page.goto('http://127.0.0.1:8181/configure?'+query,{waitUntil:'networkidle'});
  const consent=page.getByRole('button',{name:'Essential only',exact:true});if(await consent.count())await consent.click();
  assert.equal(await page.locator('.boost-step-nav li').count(),5);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'initial overflow '+width+' '+query);
  const clipped=await page.locator(".boost-step").evaluateAll(nodes=>nodes.filter(n=>n.getBoundingClientRect().right>innerWidth+1).length);assert.equal(clipped,0,"no clipped step cards "+width);
  await page.screenshot({path:'.openai/qa/product-step2-top-'+width+'-'+(query.includes('cs2')?'cs':'val')+'.png'});
  if(width<1024){
   assert.equal(await page.locator('.product-mobile-summary').isVisible(),true);
   const before=await page.locator('.product-mobile-bar strong').innerText();
   await page.getByRole('button',{name:'View details',exact:true}).click();
   assert.equal(await page.getByRole('region',{name:'Order summary',exact:true}).isVisible(),true);
   assert.equal(await page.locator('.boost-summary').getByText(before,{exact:true}).count()>0,true);
   await page.screenshot({path:'.openai/qa/product-step2-expanded-'+width+'.png'});
   await page.getByRole('region',{name:'Order summary',exact:true}).press('Escape');
   assert.equal(await page.getByRole('region',{name:'Order summary',exact:true}).isVisible(),false);
   await page.locator('#boost-step-options').scrollIntoViewIfNeeded();
   const dock=await page.locator('.product-mobile-summary').boundingBox(),help=await page.locator('.support-launcher').boundingBox();
   assert.ok(help.y+help.height<=dock.y,'support does not overlap checkout');
   if(query.includes('placement')){
    await page.getByRole('button',{name:'Duo',exact:false}).first().click();
    const after=await page.locator('.product-mobile-bar strong').innerText();assert.notEqual(before,after);
    await page.getByRole('button',{name:'View details',exact:true}).click();assert.ok((await page.locator('.boost-summary').innerText()).includes(after));
    await page.getByRole('button',{name:'Hide details',exact:true}).click();
   }
  }else{
   assert.equal(await page.locator('.product-mobile-summary').count(),0);
   const checkout=await page.locator(".summary-checkout").boundingBox();assert.ok(checkout.y+checkout.height<=900,"initial desktop checkout in view");
   await page.evaluate(()=>scrollTo(0,600));await page.waitForTimeout(100);
   const summary=await page.locator('.product-summary').boundingBox();assert.ok(Math.abs(summary.y-96)<2,'desktop sticky top '+summary.y);
   const nav=await page.locator('.product-nav').boundingBox();assert.ok(nav.width<=902);
   await page.screenshot({path:'.openai/qa/product-step2-sticky-'+width+'.png'});
  }
  await page.evaluate(()=>scrollTo(0,0));
  if(width<1200){await page.locator('.product-nav-toggle').click();await page.locator('#product-navigation-drawer').getByRole('button',{name:'Services',exact:true}).click();}
  else await page.locator('.product-nav-desktop').getByRole('button',{name:'Services',exact:true}).click();
  assert.equal(await page.getByRole('menuitem',{name:'Premier Boost',exact:true}).isVisible(),true);
  await page.keyboard.press('Escape');if(width<1200)await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  const violations=axe.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}));
  report.push({width,query,errors:[...errors],violations});console.log(JSON.stringify(report.at(-1)));await writeFile('.openai/qa/product-step2-report.json',JSON.stringify(report,null,2));
  assert.deepEqual(errors,[]);
 }
 await context.close();
}}finally{await browser.close()}
