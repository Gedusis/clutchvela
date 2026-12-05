// Controlled local production-build comparison, not field Core Web Vitals.
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
const require=createRequire(import.meta.url),{chromium}=require(process.env.TEMP+'/cv-launch-qa/node_modules/playwright');
const origin=process.env.CLUTCHVELA_PREVIEW||'http://127.0.0.1:8176';
if(!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin))throw Error('Use a local production preview');
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true}),rows=[];
try{
 for(const path of ['/','/configure?game=cs2&service=map'])for(let run=0;run<3;run++){
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block'}),page=await context.newPage(),cdp=await context.newCDPSession(page);
  await cdp.send('Network.enable');await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200*1024,uploadThroughput:90*1024});await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
  let bytes=0,requests=0;cdp.on('Network.dataReceived',e=>bytes+=e.encodedDataLength);cdp.on('Network.requestWillBeSent',()=>requests++);
  await page.addInitScript(()=>{window.__cvPerf={lcp:0,cls:0,longTasks:0,shifts:[]};for(const type of ['largest-contentful-paint','layout-shift','longtask'])new PerformanceObserver(list=>{for(const entry of list.getEntries()){if(type==='largest-contentful-paint')window.__cvPerf.lcp=entry.startTime;if(type==='layout-shift'&&!entry.hadRecentInput){window.__cvPerf.cls+=entry.value;window.__cvPerf.shifts.push({value:entry.value,sources:entry.sources?.map(s=>({tag:s.node?.tagName,id:s.node?.id,class:s.node?.className,previous:s.previousRect,current:s.currentRect}))});}if(type==='longtask')window.__cvPerf.longTasks+=entry.duration;}}).observe({type,buffered:true});});
  await page.goto(origin+path,{waitUntil:'domcontentloaded'});await page.locator('h1').first().waitFor();await page.waitForTimeout(5000);
  const measured=await page.evaluate(()=>({...window.__cvPerf,fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime||0,videoRequested:[...document.querySelectorAll('video')].some(video=>Boolean(video.getAttribute('src'))),resources:performance.getEntriesByType('resource').map(e=>({name:e.name,bytes:e.encodedBodySize,type:e.initiatorType}))}));
  rows.push({path,run:run+1,requests,bytes,...measured});console.log(JSON.stringify({path,run:run+1,bytes,lcpMs:Math.round(measured.lcp),cls:Number(measured.cls.toFixed(4)),videoRequested:measured.videoRequested}));await context.close();
 }
 await mkdir('.openai/qa',{recursive:true});await writeFile(process.argv[2]||'.openai/qa/page-performance.json',JSON.stringify({conditions:{viewport:'390x844',network:'200 KiB/s down, 150ms latency',cpu:'4x throttle',cache:'disabled',sample:'3 cold contexts per route'},rows},null,2));
}finally{await browser.close();}
