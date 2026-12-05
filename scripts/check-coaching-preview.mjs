import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
const require=createRequire(import.meta.url),root=process.env.TEMP+'/cv-launch-qa/node_modules';
const {chromium}=require(root+'/playwright'),{default:AxeBuilder}=require(root+'/@axe-core/playwright');
const origin='http://127.0.0.1:8176',videos=['VGTbO-A38nE','oGRjAbBbuMU','yQ7EDnqGkLg'];
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true}),report=[];
await mkdir('.openai/qa',{recursive:true});
try{
 for(const width of [390,1440]){
  const context=await browser.newContext({viewport:{width,height:1000},reducedMotion:'reduce'}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15000);
  await page.goto(origin+'/aim-training',{waitUntil:'networkidle'});const cookie=page.getByRole('button',{name:'Essential only',exact:true});if(await cookie.count())await cookie.click();
  const section=page.getByRole('region',{name:'Inside the practice'}),options=section.getByRole('group',{name:'Choose a training video'}).getByRole('button');
  await section.waitFor();assert.equal(await section.locator('iframe,video').count(),0,'Media mounted before play');assert.equal(await page.locator('a[download][href*="coaching"],video source[src*="coaching"]').count(),0,'Old narrated film still linked');
  for(let index=0;index<videos.length;index++){
   await options.nth(index).click();assert.equal(await section.locator('iframe').count(),0,'Switching source mounted player automatically');
   const poster=section.locator('.coaching-cover img');await poster.waitFor();await page.waitForFunction(()=>document.querySelector('.coaching-cover img')?.complete);
   const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();assert.deepEqual(axe.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)})),[],'Accessibility');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Horizontal overflow');
   if(index===0){await section.screenshot({path:`.openai/qa/coaching-preview-${width}.png`});}
   const fallback=section.getByRole('link',{name:'Watch on YouTube',exact:true});assert.equal(await fallback.getAttribute('href'),'https://www.youtube.com/watch?v='+videos[index]);
   await section.locator('.coaching-cover').click();const iframe=section.locator('iframe');await iframe.waitFor();
   const src=new URL(await iframe.getAttribute('src'));assert.equal(src.hostname,'www.youtube-nocookie.com');assert.ok(src.pathname.endsWith(videos[index]));assert.equal(src.searchParams.get('mute'),'1');assert.equal(await iframe.getAttribute('referrerpolicy'),'strict-origin-when-cross-origin');
   await page.waitForTimeout(3000);
   const child=page.frames().find(frame=>frame.url().includes('youtube-nocookie.com/embed/'));
   let player={available:false};if(child)try{player=await child.evaluate(()=>{const p=document.querySelector('#movie_player'),v=document.querySelector('video');return {available:Boolean(p),state:p?.getPlayerState?.(),title:p?.getVideoData?.().title,error:document.querySelector('.ytp-error-content-wrap')?.textContent?.trim(),width:v?.videoWidth,height:v?.videoHeight,currentTime:v?.currentTime};});}catch{}
   console.log(JSON.stringify({width,id:videos[index],player}));report.push({width,id:videos[index],player,overflow:false,accessibilityViolations:0});
   if(width===1440&&index===0)await iframe.screenshot({path:'.openai/qa/coaching-live-player.png'});
   await section.getByRole('button',{name:'Close video',exact:true}).click();assert.equal(await iframe.count(),0);await page.waitForFunction(()=>document.activeElement?.classList.contains('coaching-cover'));
  }
  await page.goto(origin+'/aim-training?game=cs2',{waitUntil:'networkidle'});assert.equal(new URL(await page.getByRole('link',{name:'Build my personal routine',exact:true}).getAttribute('href'),origin).searchParams.get('game'),'Counter-Strike 2');
  assert.deepEqual(errors,[],'Runtime errors');await context.close();
 }
 await writeFile('.openai/qa/coaching-preview.json',JSON.stringify(report,null,2));
}finally{await browser.close();}
