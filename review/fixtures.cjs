// Isolated UI fixtures only. All external connections, including authentication, are intercepted.
const {chromium}=require('playwright'),fs=require('fs'),routes=require('./routes.json');
const out=__dirname+'/evidence/';
const user={id:'11111111-2222-4333-8444-555555555556',email:'qa@example.invalid',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:'2026-01-01T10:00:00Z'};
const order={id:routes[17][1].split('/').pop(),user_id:user.id,order_number:'QA-1001',game:'valorant',mode:'solo',region:'EU',from_rank:'Iron I',to_rank:'Silver I',progress_pct:0,booster_id:null,eta_at:null,created_at:'2026-01-01T10:00:00Z',updated_at:'2026-01-01T10:00:00Z',status:'paid',total_price:13.70,base_price:13.70,add_ons:[],priority:false,contact_email:user.email};
const threads=['A','B'].map((name,i)=>({id:name,subject:'Test ticket '+name,user_id:user.id,guest_email:null,ticket_type:'support',status:'open',last_message_at:'2026-01-0'+(2-i)+'T10:00:00Z',support_messages:[]}));
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']});
 let failures=0;
 try{
 for(const stage of process.argv.slice(2)){
 const ports=require('./ports.json');
 const origin='http://127.0.0.1:'+(stage==='before'?ports.original:ports.revised);
 for(const staff of [false,true]){
 const c=await browser.newContext({serviceWorkers:'block',reducedMotion:'reduce',locale:'en-GB'});
 const db={user_roles:(staff?['admin','booster','support']:['customer']).map(role=>({role})),orders:[order],available_boosts:[order],profiles:[{user_id:user.id,email:user.email,display_name:'Local test',credit_balance:0}],booster_profiles:[{id:user.id,user_id:user.id,is_verified:true,is_active:true,display_name:'Local test',specialties:[],bio:'',achievement_text:'',achievement_url:'',peak_rank:'Test rank',main_games:['Valorant'],languages:['EN']}],support_threads:staff?threads:[]};
 await c.routeWebSocket('**/*',ws=>ws.close());
 await c.route('**/*',r=>{
  const req=r.request(),url=new URL(req.url()),key=url.pathname.split('/').pop();
  if(req.method()==='GET'&&url.origin===origin)return r.continue();
  if(url.pathname==='/auth/v1/token')return r.fulfill({json:{user,access_token:'local-fixture',refresh_token:'no-network',token_type:'bearer',expires_in:3600}});
  if(url.pathname==='/auth/v1/user')return r.fulfill({json:user});
  const rows=db[key]||[];
  const json=req.headers().accept?.includes('vnd.pgrst.object')?(rows[0]||null):rows;
  return r.fulfill({json,headers:{'content-range':'0-0/'+rows.length}});
 });
 await c.addInitScript(()=>localStorage.setItem('ekb-cookie-consent','essential'));
 const p=await c.newPage();p.setDefaultTimeout(4500);let errors=[];
 p.on('console',m=>{if(m.type()==='error' && !m.text().includes('Failed to load resource'))console.log('log',m.text().slice(0,200))});
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(origin+'/auth');await p.locator('input[type=email]').fill(user.email);
 await p.locator('input[type=password]').fill('Local-only-fixture');
 await p.locator('form button[type=submit]').click();await p.waitForURL(/dashboard/);
 for(const n of staff?[27,28,29]:[7,16,17,18])for(const [width,height] of [[390,844],[768,1024],[1440,900],[1920,1080]]){
   const file=stage+'-fixture-'+n+'-'+width,path=routes[n-1][1];
   errors=[];
   if(n===17&&stage==='after')await p.evaluate(([userId,query])=>localStorage.setItem('cv-saved-quotes:'+userId,JSON.stringify([{query,title:'Local test quote',price:13.7,at:'2026-01-01T10:00:00Z'}])),[user.id,routes[1][1].split('?')[1]]);
   await p.setViewportSize({width,height});await p.goto(origin+path,{waitUntil:'domcontentloaded'});
   await p.locator('main').first().waitFor().catch(()=>{});
   await p.waitForTimeout(500);await p.evaluate(()=>document.fonts.ready);
   const report=await p.evaluate(()=>({actual:location.pathname,heading:document.querySelector('main h1,main h2')?.innerText,overflow:document.documentElement.scrollWidth-innerWidth,alerts:[...document.querySelectorAll('main [role=alert]')].map(e=>e.innerText.slice(0,65))}));
   if(report.actual!==path||report.overflow||report.heading==="Something went wrong")errors.push('route/overflow');
   await p.screenshot({path:out+file+'.jpg',type:'jpeg',quality:81,animations:'disabled',fullPage:true});
   if(stage==='after'){
    try{
     if(n===17){
       await p.locator('#saved-quotes summary').click();await p.locator('#saved-quotes').getByRole('button',{name:'Remove',exact:true}).click();
       await p.getByRole('button',{name:'Undo removal'}).click();await p.getByText('Local test quote',{exact:true}).waitFor();
       await p.getByRole('link',{name:/Open order/i}).first().click();await p.waitForURL(/orders\/111/)}
     if(n===18){await p.locator('a[href*="QA-1001"]').first().click();await p.locator('input[value="QA-1001"]').waitFor()}
     if(n===27)await p.getByText(/Estimated net .*9.59/i).first().waitFor();
     if(n===28){if(/reward requests|tokens? spent/i.test(await p.locator("main").innerText()))throw Error("Retired reward queue visible");await p.locator('input[type=search]').first().fill('no match');await p.getByText('0 results').first().waitFor()}
     if(n===29){
      const reply=p.locator('textarea').first();
      await reply.fill('Test A');await p.getByText('Test ticket B',{exact:true}).first().click();await reply.fill('Test B');await p.getByText('Test ticket A',{exact:true}).first().click();
      if(await reply.inputValue()!=='Test A')throw Error('wrong draft');
      await reply.fill('');await p.getByText('Test ticket B',{exact:true}).first().click();await reply.fill('');
     }
    }catch(e){errors.push(e.message.slice(0,145))}
   }
   if(errors.length)failures++;
   console.log(file,JSON.stringify({...report,errors}));fs.writeFileSync(out+file+'.json',JSON.stringify({...report,file,width,path,errors}));
 }
 await c.close();
 }
 }
 }finally{await browser.close()}
 process.exitCode=failures?1:0;
})().catch(err=>{console.error(err);process.exitCode=1});
