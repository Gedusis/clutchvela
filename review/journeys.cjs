const {chromium}=require('playwright'),assert=require('node:assert/strict'),routes=require('./routes.json');
const origin='http://127.0.0.1:'+require('./ports.json').revised;
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']});
 let failed=0;
 try{
 for(const [width,height] of [[390,844],[768,1024],[1440,900],[1920,1080]]){
 const c=await browser.newContext({viewport:{width,height},hasTouch:width<1000,reducedMotion:'reduce',serviceWorkers:'block',locale:'en-GB'});
 let sends=0,payload,catalogReady=false;
 const errors=[];
 await c.route('**/*',route=>{
   const req=route.request();
   if(req.url().startsWith(origin+'/')&&req.method()==='GET') return route.continue();
   if(req.url().includes('/rpc/submit_contact')&&req.method()==='POST'){
     payload=req.postDataJSON();
     return route.fulfill(++sends===1?{status:503,json:{message:'do not surface raw error'}}:{status:200,json:'11111111-2222-4333-8444-555555555555'});
   }
   if(req.url().includes('/rest/v1/account_listings_public'))return route.fulfill(!catalogReady?{status:400,json:{message:'Offline'}}:{status:200,json:[]});
   if(req.url().includes('/rest/v1/booster_profiles'))return route.fulfill({status:200,json:[]});
   if(!['GET','OPTIONS'].includes(req.method())&&!/(published_order_reviews|online_booster_count)/.test(req.url()))errors.push('Unexpected request '+new URL(req.url()).pathname);
   return route.fulfill({status:503,json:{message:'offline'}})
 });
 await c.routeWebSocket('**/*',s=>s.close());
 const p=await c.newPage();p.setDefaultTimeout(14000);
 p.on('pageerror',e=>errors.push(e.message));
 const here=()=>new URL(p.url()),L=s=>p.locator(s).first(),btn=name=>p.getByRole('button',{name}).first();
 const go=async path=>{await p.goto(origin+path,{waitUntil:'domcontentloaded'});await L('h1:visible').waitFor();if(path==='/')await L('.servicePrice:not(:empty)').waitFor({state:'attached'})};
 const title=async re=>await p.waitForFunction(pattern=>new RegExp(pattern,'i').test(document.title),re);
 const hit=async l=>width<1000?l.tap():l.click();
 async function run(label,fn){
 try{await fn();console.log(width,'PASS',label)}
 catch(e){failed++;console.log(width,'FAIL',label,here().pathname,e.message.slice(0,225),await L('main').innerText({timeout:600}).then(s=>s.slice(0,135)).catch(()=>''))}
 }
 await run('consent and rank editor',async()=>{
   await go(routes[1][1]);const consent=btn(/essential only/i);await consent.waitFor();
   const box=await consent.boundingBox(); assert(box.height>=44);
   await hit(consent);
   if(width>=1000){
    await hit(btn(/price breakdown/i));await L('.boost-price-breakdown [data-price-line]').waitFor();await hit(btn(/Back to ranks/i));
    await hit(btn(/save this quote/i));
   }
   if(width<1000){
    const summary=L('details.rank-editor summary');await hit(summary);
    assert(await L('details.rank-editor').evaluate(d=>d.open));
    await hit(summary);
    const toggle=L('.summary-details-toggle');await hit(toggle);assert.equal(await toggle.getAttribute('aria-expanded'),'true');
    await p.keyboard.press('Escape');assert.equal(await toggle.getAttribute('aria-expanded'),'false');
   }
 });
 await p.evaluate(()=>localStorage.setItem('ekb-cookie-consent','essential'));
 await run('CS2 hero to Premier and map pricing',async()=>{
  for(const [index,service] of [[0,'rank'],[1,'map']]){
   await go('/'); await hit(L('[data-game=cs]'));await hit(L('#catalog [data-service="cs-'+index+'"]'));
   await p.waitForURL(/configure/);await L('#calculator').waitFor();
   assert.equal(here().searchParams.get('game'),'cs2');assert.equal(here().searchParams.get('service'),service);
   if(index===0){const input=L('#calculator input[inputmode=numeric]');await input.fill('5000');await input.press('Tab');assert.equal(await input.inputValue(),'5000');
     const goal=L('#premier-goal');await goal.fill('500');await goal.press('Tab');assert.equal(await goal.inputValue(),'500');assert.equal(await goal.getAttribute('aria-invalid'),'true');
     assert(await L('.product-mobile-bar .product-cta-tone:visible,.summary-checkout:visible').isDisabled())}
  }
 });
 await run('current home, Accounts and eight service destinations',async()=>{
   await go('/');
   assert.equal(await p.locator('.trainingSample,a[href*="aim-training"]').count(),0);
   assert.equal(await p.locator('#catalog .service').count(),8);
   await hit(L('.filters [data-filter=all]'));await hit(L('.quoteLink'));
   assert.equal(await p.locator('dialog [data-quote]').count(),8);await p.keyboard.press('Escape');
   assert(await p.locator('a[href="/accounts"]').count()>0);
   await hit(L('.gameCardHighlight'));await p.waitForURL(/bundles\/iron-silver/);
   await go('/accounts');await L('.market').waitFor();
   await btn(/retry/i).waitFor();catalogReady=true;await hit(btn(/retry/i));await L('.mk-hero h1').waitFor();await p.getByText('No matching accounts',{exact:true}).waitFor();
   await go('/');await hit(L('[data-game=val]'));await hit(L('#catalog [data-service="val-0"]'));
   await p.waitForURL(/configure/);assert.equal(here().searchParams.get('game'),'valorant');
 });
 await run('five instant quote links and five matching planners through checkout',async()=>{
   for (const [id,path,service] of [['val-1','account-leveling','leveling'],['val-2','coaching','coaching'],['cs-2','coaching','coaching'],['cs-3','coaching','faceit'],['cs-4','account-leveling','leveling']]){
    const [key]=id.split('-'),game=key==='cs'?'cs2':'valorant';
    await go('/');await hit(L('[data-filter='+key+']'));await hit(L('.quoteLink'));
    const link=p.locator('dialog [data-quote='+key+']').filter({hasText:service==='faceit'?'FACEIT':service==='leveling'?'leveling':'Online'});
    await hit(link);await p.waitForURL('**/'+path+'?**');
    const destination=p.url();assert.equal(here().searchParams.get('game'),game);
    await go('/');await hit(L('[data-filter='+key+']'));await hit(L('#catalog [data-service="'+id+'"]'));
    await p.waitForURL(destination);await L('main a[href^="/checkout?"]').waitFor();
    if(service==='faceit')assert.match(await L('.coach-games [aria-pressed=true]').innerText(),/FACEIT/);
    const total=service==='leveling'?await L('.lv-summary [aria-live]:last-of-type strong').innerText():'€7.50';
    await hit(L('main a[href^="/checkout?"]'));await p.waitForURL(/checkout/);await L('main form').waitFor();
    assert.equal(here().searchParams.get('service'),service);assert.equal(here().searchParams.get('game'),game);
    assert((await L('main').innerText()).includes(total),total);
    if(service!=='leveling')assert.equal(await p.locator('#accPass').count(),0);
   }
 });
 await run('bare request and service changes with retry and mocked receipt',async()=>{
   await go('/request');await L('#game').selectOption('Counter-Strike 2');await L('#subject').selectOption('FACEIT coaching');
   await L('#name').fill('Offline QA');await L('#email').fill('qa@example.invalid');await L('#msg').fill('Test goal');
   await L('#subject').selectOption('Account leveling');
   await p.waitForURL(/Account\+leveling/);assert.equal(await L('h1').innerText(),'Account leveling');assert.match(await L('#brief-hint').innerText(),/level/i);
   assert.equal(await p.locator('main aside a[href*=aim-training]').count(),0);
   await L('#subject').selectOption('Online coaching');assert.equal(await L('#msg').inputValue(),'Test goal');
   await p.reload();assert.equal(await L('#msg').inputValue(),'Test goal');
   await hit(btn(/Request a personal quote/i));await L('form [role=alert]').waitFor();assert.doesNotMatch(await L('form [role=alert]').innerText(),/raw error/);
   await hit(btn(/Request a personal quote/i));await L('#ticket-reference').waitFor();
   assert.match(payload.title,/Counter-Strike 2.*Online coaching/);assert.equal(payload.body,'Test goal');assert.equal(sends,2);
 });
 for(const bundle of [false,true]) await run(bundle?'switch to €11 bundle, checkout and restore':'€13.70 custom offer to checkout',async()=>{
   await go(routes[1][1]);const offer=L('.route-offer:visible');await offer.waitFor();
   assert.match(await offer.innerText(),/2\.70/);
   if(bundle){
     await hit(L('.route-offer:visible button'));
     await p.waitForURL(/bundle=iron-silver/);
     await p.reload();await L('.route-offer[data-selected=true]:visible').waitFor();
     assert.match(await L('.boost-addon-price').innerText(),/Total €16\.44/);
     assert.match(await L('.boost-priority-price').innerText(),/Total €18\.70/);
     assert.match(await L('#bundle-extras').innerText(),/€2\.70/);
     const block=L('.boost-extras');
     await block.evaluate(node=>node.scrollIntoView({block:'start'}));
     await p.waitForTimeout(150);
     assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
     const extra=L('.boost-addon-main');
     await extra.evaluate(node=>node.scrollIntoView({block:'center'}));
     await hit(extra);await L('.route-offer[data-selected=false]:visible').waitFor();
     await p.waitForURL(/preferredBundle=iron-silver/);
     assert.equal(here().searchParams.get('bundle'),null);
     await p.reload();await L('.route-offer[data-selected=false]:visible').waitFor();
     assert((await L('.product-mobile-bar:visible,.summary-footer:visible').innerText()).includes('16.44'));
     await extra.evaluate(node=>node.scrollIntoView({block:"center"}));await hit(extra);await L('.route-offer[data-selected=true]:visible').waitFor();
   }
   for(const selector of ['#boost-step-game','#boost-step-service'])await hit(L(selector+' [aria-pressed=true],'+selector+' [aria-checked=true]'));
   const pay=L('.product-mobile-bar .product-cta-tone:visible,.summary-checkout:visible');
   await hit(pay);await p.waitForURL(/checkout/);await L('main form').waitFor();
   assert.equal(here().searchParams.get('bundle'),bundle?'iron-silver':null);
   assert.match(await L('main').innerText(),bundle?/11\.00/:/13\.70/);
   assert.equal(await p.locator('input[type=password]:visible').count(),0);
   if(bundle){await go('/checkout');await hit(p.getByRole('link',{name:/restore last quote/i}));await L('main form').waitFor();assert.match(await L('main').innerText(),/11\.00/)}
 });
 await run('timing inquiry keeps the route, mode and region',async()=>{
   await go(routes[1][1]);
   if(width<1000)await hit(L('.summary-details-toggle'));
   await hit(p.getByRole('link',{name:'Ask about timing'}));await p.waitForURL(/contact/);
   const request=await L('#subject').inputValue();
   for(const expected of ['Iron I','Silver I','EU','Solo'])assert(request.includes(expected),request);
 });
 await run('add-on help targets are inside their own card',async()=>{
   await go(routes[1][1]);
   const help=p.locator('.boost-addon-card .boost-addon-info');
   assert(await help.count()>0);
   for(const l of await help.all()){
     await l.evaluate(node=>node.scrollIntoView({block:'center'}));
     assert(await l.evaluate(node=>{const box=node.getBoundingClientRect(),card=node.closest('.boost-addon-card').getBoundingClientRect();
       return box.y>=card.y && box.bottom<=card.bottom && node.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2))}));
     await hit(l);await p.keyboard.press('Escape');
   }
 });
 await run('bundle terms and checkout',async()=>{
   await go('/bundles/iron-silver');await hit(btn(/get this bundle/i));
   await p.waitForURL(/checkout/);await L('form').waitFor();assert.equal(here().searchParams.get('bundle'),'iron-silver');
   assert.match(await L('main').innerText(),/11\.00/);
 });
 await run('membership plans and credit without token rewards',async()=>{
   await go('/membership#rewards');
   const plans=await L('main').innerText();
   assert.doesNotMatch(plans,/tokens?|reward catalog|reward requests|compare tiers/i);
   for(const detail of ['€20','Order credit','Order discount','First month with this order'])assert(plans.includes(detail),detail);
   assert.equal(await p.getByRole('button',{name:/^Choose (Starter|Premium|Elite)/i}).count(),3);
   await go(routes[1][1]);assert.doesNotMatch(await L('main').innerText(),/tokens? per|earn tokens/i);
 });
 await run('login, signup and reset recovery',async()=>{
   await go('/dashboard');await p.waitForURL(/auth/);await title('Sign in');
   await hit(btn(/sign up/i));await title('create');
   await go('/reset-password');await hit(p.getByRole('link',{name:/return to sign in/i}));await title('sign in');
   await hit(btn(/forgot password/i));await title('reset');
   await go('/missing-link');await title('Page not found');
 });
 await run('profile empty vs error and review compatibility',async()=>{
   await go(routes[12][1]);assert.match(await L('h1').innerText(),/not found/i);
   await go('/results?game=valorant&service=wingman');await p.waitForURL(/game=valorant$/);
   assert.equal(await p.locator('option[value=wingman]').count(),0);
 });
 await run('order help and existing service links',async()=>{
   await go('/contact?topic=Order+question&order=CV-1234');assert.equal(await L('#order').inputValue(),'CV-1234');
   await go('/configure?game=cs2&service=faceit');await p.waitForURL(/coaching.*faceit/);assert.match(await L('.coach-games [aria-pressed=true]').innerText(),/FACEIT/);
   await go('/configure?game=cs2&service=map');await hit(btn(/^Valorant$/i));await L('#boost-step-service').waitFor();
   await go('/coming-soon/faceit');await p.waitForURL(/coaching.*faceit/);assert.match(await L('.coach-games [aria-pressed=true]').innerText(),/FACEIT/);
   await go('/configure?service=unknown');assert.match(await L('h1').innerText(),/unavailable/);
 });
 if(errors.length){failed++;console.log(width,errors)}
 await c.close();
 }
 }finally{await browser.close()}
 console.log('Failures',failed);process.exitCode=failed?1:0;
})().catch(err=>{console.error(err);process.exitCode=1});
