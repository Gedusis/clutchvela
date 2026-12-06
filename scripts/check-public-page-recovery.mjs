import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
const require=createRequire(import.meta.url),root=process.env.TEMP+'/cv-launch-qa/node_modules';
const {chromium}=require(root+'/playwright'),{default:AxeBuilder}=require(root+'/@axe-core/playwright');
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true}),report=[];
await mkdir('.openai/qa',{recursive:true});
try{
 for(const width of [390,1440]){
  const context=await browser.newContext({viewport:{width,height:1000},reducedMotion:'reduce'}),page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));let fail=true;
  await page.route('**/rest/v1/**',async route=>{
   const url=route.request().url(),team=url.includes('/booster_profiles?'),reviews=url.includes('/rpc/published_order_reviews');
   let data=[];
   if((team||reviews)&&fail)return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({message:'QA unavailable'})});
   if(team)data=[{id:'00000000-0000-4000-8000-000000000001',display_name:'QA Coach',avatar_url:null,bio:'Precision training',languages:['English'],main_games:['valorant'],peak_rank:'Immortal',specialties:[]}];
   if(reviews&&route.request().postDataJSON()?._game==='cs2')data=[{id:'qa',rating:5,comment:'QA customer feedback',display_name:'QA player',created_at:'2026-12-01T12:00:00Z',game:'cs2',service:'map'}];
   return route.fulfill({contentType:'application/json',body:JSON.stringify(data)});
  });
  async function audit(state){
   const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
   assert.deepEqual(result.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)})),[]);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   report.push({width,state,accessibilityViolations:0,overflow:false});
  }
  await page.goto('http://127.0.0.1:8176/team',{waitUntil:'networkidle'});
  const cookie=page.getByRole('button',{name:'Essential only',exact:true});if(await cookie.count())await cookie.click();
  await page.getByRole('alert').filter({has:page.getByRole('button',{name:'Try again'})}).waitFor();await audit('team-error');
  fail=false;await page.getByRole('button',{name:'Try again',exact:true}).click();await page.getByRole('heading',{name:'QA Coach',exact:true}).waitFor();await audit('team-recovered');
  await page.screenshot({path:`.openai/qa/public-team-${width}.png`,fullPage:true});
  fail=true;await page.goto('http://127.0.0.1:8176/results?game=cs2&service=map&source=link',{waitUntil:'networkidle'});
  await page.getByRole('button',{name:'Try again',exact:true}).waitFor();await audit('reviews-error');
  fail=false;await page.getByRole('button',{name:'Try again',exact:true}).click();await page.getByText('QA customer feedback',{exact:true}).waitFor();await audit('reviews-recovered');
  await page.getByRole('combobox',{name:'Your game',exact:true}).selectOption('valorant');
  await page.waitForFunction(()=>!document.querySelector('[role="status"]'));
  await page.reload({waitUntil:'networkidle'});
  assert.equal(await page.getByRole('combobox',{name:'Your game',exact:true}).inputValue(),'valorant');
  assert.equal(await page.getByRole('combobox',{name:'Service',exact:true}).inputValue(),'map');
  assert.equal(new URL(page.url()).searchParams.get('source'),'link');await audit('reviews-empty-restored');
  assert.deepEqual(errors,[]);await context.close();
 }
 await writeFile('.openai/qa/public-page-recovery.json',JSON.stringify(report,null,2));console.log(JSON.stringify({passed:report.length}));
}finally{await browser.close();}
