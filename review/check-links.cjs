const {chromium}=require('playwright'),routes=require('./routes.json');
const {strict:assert}=require('node:assert');
const ports=require('./ports.json');
const origin='http://127.0.0.1:'+ports.revised,report='http://127.0.0.1:'+ports.report;
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']});
 try{
 const c=await browser.newContext({serviceWorkers:'block',reducedMotion:'reduce'});
 await c.routeWebSocket('**/*',ws=>ws.close());
 await c.route('**/*',r=>[origin,report].includes(new URL(r.request().url()).origin)&&r.request().method()==='GET'?r.continue():r.fulfill({status:503,json:{message:'Offline QA'}}));
 await c.addInitScript(()=>localStorage.setItem('ekb-cookie-consent','essential'));
 const p=await c.newPage(); p.setDefaultTimeout(16000);
 const paths=new Map(),anchors=new Map(),seen=new Set(),problems=[];
 await p.goto(report+'/?page=2&width=390');await p.waitForFunction(()=>document.images.length===2&&[...document.images].every(img=>img.naturalWidth===390));
 assert.equal(new URL(await p.getByRole('link',{name:'Open improved'}).getAttribute('href')).origin,'http://127.0.0.1:8175');
 assert.equal(new URL(await p.getByRole('link',{name:'Open original'}).getAttribute('href')).port,String(ports.original));
 await p.locator('#page').selectOption('28');await p.locator('#mode').selectOption({index:2});
 await p.waitForFunction(()=>[...document.images].every(img=>img.src.includes('fixture-29-390')&&img.naturalWidth===390));
 for(const name of ['Checklist','Pages','Critique','Tests','Audit']){
   await p.getByRole('link',{name,exact:true}).click();
   await p.locator('dialog h1').waitFor();
   if(name==='Checklist'){
     assert.equal(await p.locator('dialog tbody tr').count(),60);
     await p.locator('dialog input').fill('Partial');
     assert.equal(await p.locator('dialog tbody tr:visible').count(),3);
   }
   if(name==='Pages')assert.equal(await p.locator('dialog tbody a').count(),routes.length);
   if(name==='Checklist')await p.getByRole('button',{name:'Close',exact:true}).click();
   else await p.keyboard.press('Escape');
   await p.locator('dialog').waitFor({state:'hidden'});
 }
 for(const width of [360,1024]){
   await p.setViewportSize({width,height:width===360?800:768});
   for (const [label,path,gated] of routes) {
     if(gated)continue;
     await p.goto(origin+path,{waitUntil:'domcontentloaded'});
     await p.locator('h1:visible').first().waitFor();
     await p.evaluate(()=>document.fonts.ready);
     await p.waitForTimeout(300);
     const excess=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
     if(excess>0)problems.push([label,width,excess]);
   }
   console.log(width,'public layouts checked',JSON.stringify(problems));
 }
 await p.setViewportSize({width:1440,height:900});
 for(const [,path,gated] of routes){
   if(gated)continue;
   console.log(path);await p.goto(origin+path,{waitUntil:'domcontentloaded'});
   await p.locator('h1:visible').first().waitFor();
   await p.waitForTimeout(140);
   const data=await p.evaluate(()=>({name:location.pathname,ids:[...document.querySelectorAll('[id]')].map(e=>e.id),links:[...document.links].filter(a=>a.origin===location.origin).map(a=>a.pathname+a.search+a.hash)}));
   anchors.set(data.name,new Set([...(anchors.get(data.name)||[]),...data.ids]));
   for(const link of data.links){
     const u=new URL(link,origin);if(u.pathname==='/missing-link')continue;
     paths.set(u.pathname,link);if(u.hash)seen.add(link);
   }
 }
 for(const [name,path] of paths){
  if(anchors.has(name))continue;
  await p.goto(origin+path,{waitUntil:'domcontentloaded'});await p.locator('h1:visible').first().waitFor();
  if(/page not found|bundle not found|something went wrong/i.test(await p.locator('h1').first().innerText()))problems.push(path);
  anchors.set(name,new Set(await p.evaluate(()=>[...document.querySelectorAll('[id]')].map(e=>e.id))));
 }
 for(const link of seen){
   const u=new URL(link,origin);
   if(u.hash.toLowerCase()==='#top'){
     await p.goto(origin+link,{waitUntil:'domcontentloaded'});
     await p.locator('h1:visible').first().waitFor();
     assert.equal(await p.evaluate(()=>scrollY),0); // HTML's built-in top fragment
   }else if(!anchors.get(u.pathname)?.has(u.hash.slice(1)))problems.push(link)
 }
 console.log('Local destinations',paths.size,'fragment links',seen.size,'issues',JSON.stringify(problems));
 assert(!problems.length);
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
