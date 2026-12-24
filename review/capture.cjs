// Run from this worktree with Playwright available on NODE_PATH. No remote traffic.
const {chromium}=require('playwright'),routes=require('./routes.json'),fs=require('node:fs');
const ports=require('./ports.json');
const out=__dirname+'/evidence/',which=process.argv[2]||'after',origin='http://127.0.0.1:'+(which==='before'?ports.original:ports.revised);
const only=process.argv.slice(3).map(Number);
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']});
 try{
 const results=[];
 let cursor=0;
 const jobs=Object.entries({390:844,768:1024,1440:900,1920:1080}).flatMap(([w,height])=>routes.map((r,i)=>({r,n:i+1,width:+w,height}))).filter(j=>!only.length||only.includes(j.n));
 async function worker(){
 while(cursor<jobs.length){
 const {r:[name,path,gated],n,width,height}=jobs[cursor++],file=which+'-'+n+'-'+width;
 const context=await browser.newContext({viewport:{width,height},hasTouch:width<1000,reducedMotion:'reduce',serviceWorkers:'block',locale:'en-GB'});
 const data={file,name,width,path,errors:[],local:[],external:0,console:[]};results.push(data);
 try{
 await context.route('**/*',r=>{if(r.request().url().startsWith(origin+'/'))return r.continue();data.external++;return r.fulfill({status:503,json:{message:'Offline in visual test'}})});
 await context.routeWebSocket('**/*',ws=>ws.close());
 await context.addInitScript(()=>localStorage.setItem('ekb-cookie-consent','essential'));
 const p=await context.newPage();p.setDefaultTimeout(7500);
 p.on('pageerror',e=>data.errors.push(e.message));
 p.on('response',r=>{if(r.url().startsWith(origin)&&r.status()>=400)data.local.push(r.url())});
 p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('503'))data.console.push(m.text().slice(0,130))});
 await p.goto(origin+path,{waitUntil:'domcontentloaded',timeout:20000});
 await p.locator('h1,main form,main h2,main[role=main]').first().waitFor({state:'visible',timeout:7000}).catch(()=>{});
 if(n===33)await p.locator('main [role=alert],main .mk-panel').first().waitFor({timeout:15000});
 if(n===12||n===11)await p.locator('main [role="alert"]').waitFor({timeout:15000}).catch(()=>{});
 await p.evaluate(()=>document.fonts.ready);
 await p.waitForTimeout(500);
 Object.assign(data,await p.evaluate(()=>({
 title:document.title,heading:document.querySelector('h1')?.innerText,actual:location.pathname,height:document.documentElement.scrollHeight,
 overflow:document.documentElement.scrollWidth-innerWidth,
 offscreen:[...document.querySelectorAll('main button,main input,main select,main h1,main a')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&(r.left< -2||r.right>innerWidth+2)&&!e.closest('[inert],[aria-hidden=true]')}).slice(0,6).map(e=>e.innerText.slice(0,40)),
 links:[...new Set([...document.links].filter(a=>a.origin===location.origin).map(a=>a.pathname))],
 unlabeled:[...document.querySelectorAll('button')].filter(b=>b.offsetWidth&&!b.innerText.trim()&&!b.getAttribute('aria-label')&&!b.title&&!b.getAttribute('aria-labelledby')&&!b.querySelector('img[alt]')).length
 })));
 if(gated&&data.actual!=='/auth')data.errors.push('Unexpected signed-out route');
 await p.screenshot({path:out+file+'.jpg',type:'jpeg',quality:81,fullPage:true,animations:'disabled',timeout:20000});
 }catch(e){data.errors.push(e.message.slice(0,280))}
 finally{await context.close();fs.writeFileSync(out+file+'.json',JSON.stringify(data));console.log(file,data.actual,data.overflow,data.errors.join(' '))}
 }}
 await Promise.all([worker(),worker(),worker()]);
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
