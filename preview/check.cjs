// Optional end-to-end checks for the local comparison. No network traffic outside localhost.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const site = process.argv.includes('--dev') ? 'http://127.0.0.1:4280/' : 'http://127.0.0.1:8175/';
const routes = [
  ['val-0','configure?game=valorant&service=rank',/Build your boost/i],
  ['val-1','account-leveling?game=valorant',/Account leveling/i],
  ['val-2','coaching?game=valorant&service=coaching',/Choose your coaching plan/i],
  ['cs-0','configure?game=cs2&service=rank',/Build your boost/i],
  ['cs-1','configure?game=cs2&service=map',/Build your boost/i],
  ['cs-2','coaching?game=cs2&service=coaching',/Choose your coaching plan/i],
  ['cs-3','coaching?game=cs2&service=faceit',/Choose your coaching plan/i],
  ['cs-4','account-leveling?game=cs2',/Account leveling/i],
];
const errors = [];
async function localPage(browser,width,height,motion='reduce') {
  const page = await browser.newPage({viewport:{width,height},reducedMotion:motion,hasTouch:width<800});
  page.setDefaultTimeout(10500);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.url().startsWith(site)&&r.status()>=400)errors.push(r.status()+' '+r.url())});
  await page.route('**/*',r=>/^http:\/\/127\.0\.0\.1:(4277|4278|4279|4280|8175)\//.test(r.request().url()) ? r.continue() : r.abort());
  return page;
}
const ready = page=>page.locator('.servicePrice:not(:empty)').first().waitFor({state:'attached'});
async function selection(page,key) {
  await page.locator('[data-filter='+key+'][aria-pressed=true]').waitFor();
  assert.equal(await page.locator('[data-card]:visible').count(),key==='all'?2:1);
  if(key!=='all') {
    assert.equal(await page.locator('[data-game='+key+']').getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('body').getAttribute('data-theme'),key);
    assert.equal(await page.locator('video').getAttribute('poster'),'assets/'+(key==='val'?'valorant':'cs2')+'.webp');
    assert.equal(await page.locator('.hero .red').textContent(),key==='val'?'Explore Valorant services':'Explore CS2 services');
  }
}
async function checkRoutes(browser,width) {
  const page=await localPage(browser,width,width===390?844:900);
  try{
    await page.goto(site);await ready(page);
    for(const [id,path,title] of routes){
      const game=id.split('-')[0];
      const button=page.locator('#catalog [data-service="'+id+'"]');
      assert.equal(await page.locator('[data-service="'+id+'"]').count(),3);
      await page.locator('[data-game='+game+']').click();
      await selection(page,game);
      await page.locator('.hero .red').click();
      await page.waitForURL(site+'#services');
      if(width===390)await button.tap();else await button.click();
      await page.waitForURL(site+path);
      await page.getByRole('heading',{name:title}).first().waitFor();
      console.log(width,id,'OK',path);
      await page.goBack();
      await ready(page);await selection(page,game);
    }
    await page.locator('[data-filter=all]').click();
    await selection(page,'all');
    const quoteRoutes=routes.filter(([,path])=>!path.startsWith('configure?'));
    for(const [i,[id,path,title]] of quoteRoutes.entries()){
      await page.locator('.quoteLink').click();
      const links=page.locator('dialog [data-quote]');
      assert.equal(await links.count(),quoteRoutes.length);
      const link=links.nth(i);
      assert.equal(await link.getAttribute('data-quote'),id.split('-')[0]);
      assert.equal(await link.getAttribute('href'),'/'+path);
      await link.click();
      await page.waitForURL(site+path);
      await page.getByRole('heading',{name:title}).first().waitFor();
      await page.goBack();await ready(page);
      await page.locator('[data-filter=all]').click();
    }
    console.log(width,'All 5 instant quote links OK');
  }finally{await page.close()}
}
async function checkServicesLanding(page,w){
  const landing=await page.evaluate(()=>{
    const rect=selector=>document.querySelector(selector).getBoundingClientRect();
    return {
      railBottom:rect('.heroRail').bottom,
      clearance:rect('#services .overline').top-rect('header').bottom
    };
  });
  assert.ok(landing.railBottom<=1,w+' hero controls still visible after jumping to Services');
  assert.ok(landing.clearance>=12,w+' Services heading too close to the floating header');
}
async function layout(browser,w,h){
  const page=await localPage(browser,w,h);
  try{
    await page.goto(site);await ready(page);
    await page.evaluate(()=>document.fonts.ready);
    await selection(page,'all');
    assert.equal(await page.locator('.hero h1').evaluate(e=>Math.round(e.offsetHeight/parseFloat(getComputedStyle(e).lineHeight))),2);
    await page.locator('[data-game=cs]').click();
    await page.locator('.hero .red').click();
    await page.waitForURL(site+'#services');
    await page.locator('header.isScrolled').waitFor();
    await selection(page,'cs');
    await checkServicesLanding(page,w);
    assert.ok(await page.locator('.orderGuide').evaluate(e=>e.open));
    assert.deepEqual(await page.evaluate(()=>{
      const broken=[];
      if(document.documentElement.scrollWidth>innerWidth)broken.push('document');
      for(const e of document.querySelectorAll('nav .brand,nav .accountLink,nav .launcher,nav .menu,.filters,.gameSwitch,.service,.quoteLink')){
        const box=e.getBoundingClientRect();
        if(box.width&&(box.right>innerWidth+1||box.left<0))broken.push(e.className);
      }
      return broken;
    }),[],w+' overflow');
    if(w<=1060)await page.locator('.menu').click();
    await page.locator('.serviceTrigger').click();
    assert.equal(await page.locator('#serviceDrop [data-service]:visible').count(),8);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#serviceDrop').isVisible(),false);
    if(w<=1060){
      await page.keyboard.press('Escape');
      assert.ok(await page.locator('.menu').evaluate(e=>e===document.activeElement));
      assert.ok(!(await page.locator('.navlinks').isVisible()));
    }
    await page.locator('.launcher').click();
    await page.locator('.chat input').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('.rvRail .rvCard').first().focus();
    for(let i=0;i<6;i++){
      if(i)await page.keyboard.press('Tab');
      const card=await page.locator('.rvRail .rvCard:focus').boundingBox();
      const rail=await page.locator('.rvRail').boundingBox();
      assert.ok(card.x>=rail.x&&card.x+card.width<=rail.x+rail.width+1,w+' invisible review '+i+': '+card.x);
    }
    await page.keyboard.press('Enter');
    await page.locator('.imageTools button').click();
    assert.ok(await page.locator('.zoomed').evaluate(e=>e.scrollWidth>e.clientWidth));
    await page.keyboard.press('Escape');
    await page.locator('.rvAll').click();
    await page.locator('.rvGrid .rvCard').first().waitFor();
    assert.equal(await page.locator('#reviewCount').textContent(),'23 reviews.');
    assert.equal(await page.locator('.rvGrid .rvCard').count(),23);
    await page.locator('.rvBack').click();
    // Reproduce a direct link while the landing stylesheet is waiting on an import.
    if(w===390)await page.route(site+'social-icons.css',async route=>{
      await new Promise(resolve=>setTimeout(resolve,200));
      await route.continue();
    });
    await page.goto(site+'?direct#services');
    await ready(page);
    await page.locator('header.isScrolled').waitFor();
    await checkServicesLanding(page,w);
    console.log(w,h,'Services links, layout, chat, menu, keyboard and reviews OK');
  }finally{await page.close()}
}
async function reviews(browser){
  for(const [w,h] of [[1440,900],[390,844]]){
    const page=await localPage(browser,w,h,'no-preference');
    try{
      await page.goto(site+'#reviews');
      const rail=page.locator('.rvRail');
      const track=rail.locator('.rvTrack');
      const originals=rail.locator('.rvGroup:not([aria-hidden]) .rvCard');
      await originals.first().waitFor();
      assert.equal(await originals.count(),23);
      assert.equal(await rail.getByRole('button').count(),23);
      assert.equal(await rail.locator('[aria-hidden] button:not([tabindex="-1"])').count(),0);
      assert.equal(await track.evaluate(el=>el.getAnimations()[0].effect.getTiming().duration),100000);
      const offset=()=>originals.first().evaluate(el=>el.getBoundingClientRect().left);
      const moving=async()=>{
        const x=await offset();
        await page.waitForFunction(left=>document.querySelector('.rvGroup .rvCard').getBoundingClientRect().left<left-10,x);
      };
      await moving();
      assert.equal(await page.locator('#reviews .rvControls,#reviews .rvPlayback,#reviews a[href="/results"]').count(),0);
      assert.equal(await page.locator('#reviews .rvLabel').textContent(),'Show all reviews');
      assert.equal(await page.locator('#reviews .overline').textContent(),'What players say');
      assert.equal(await page.locator('#reviews .rvHead p').textContent(),'Player feedback from the ClutchVela Discord.');
      const paused=()=>page.waitForFunction(()=>document.querySelector('.rvTrack').getAnimations()[0].playState==='paused');
      if(w===390){
        await rail.dispatchEvent('touchstart',{touches:[{identifier:1,clientX:160,clientY:390}]});
        await paused();
        const position=await offset();
        await page.waitForTimeout(200);
        assert.equal(await offset(),position);
        await rail.evaluate(el=>el.scrollBy({left:210,behavior:'instant'}));
        await rail.dispatchEvent('touchend',{touches:[]});
      }else{
        await page.locator('#reviews .skip').focus();
        await page.keyboard.press('Tab');
        await paused();
        await page.keyboard.press('Shift+Tab');
      }
      await moving();
      // Accelerate the clock to check the actual seam, without waiting 100 seconds.
      await track.evaluate(el=>{el.getAnimations()[0].currentTime=99900});
      await page.waitForFunction(()=>document.querySelector('.rvTrack').getAnimations()[0].currentTime>=100050);
      const first=await originals.first().boundingBox(),bounds=await rail.boundingBox();
      assert.ok(Math.abs(first.x-bounds.x)<60,'first card follows the last without a blank gap');
      await page.emulateMedia({reducedMotion:'reduce'});
      await paused();
      const stopped=await offset();
      await page.waitForTimeout(200);
      assert.equal(await offset(),stopped);
      await originals.first().focus();
      for(let i=1;i<23;i++){
        await page.keyboard.press('Tab');
        const box=await rail.locator('.rvCard:focus').boundingBox();
        assert.ok(box.x>=bounds.x-1&&box.x+box.width<=bounds.x+bounds.width+1,w+' hidden review '+i);
      }
      console.log(w,'all 23 reviews, original header, uncluttered loop, touch/focus and keyboard OK');
    }finally{await page.close()}
  }
}
async function headerTransition(browser){
  const page=await localPage(browser,1061,800,'no-preference');
  try{
    await page.goto(site);await ready(page);
    await page.evaluate(()=>document.fonts.ready);
    for(const width of [1061,1440]){
      await page.setViewportSize({width,height:800});
      for(const top of [500,0]){
        await page.evaluate(y=>scrollTo({top:y,behavior:'instant'}),top);
        await page.waitForFunction(scrolled=>document.querySelector('header').classList.contains('isScrolled')===scrolled,!!top);
        const aligned=await page.evaluate(async()=>{
          const nav=document.querySelector('header nav');
          const links=nav.querySelectorAll('.serviceTrigger,.navlinks>a,.accountLink,.navdiscord,.launcher');
          do {
            const row=nav.getBoundingClientRect();
            for(const link of links){
              const box=link.getBoundingClientRect();
              if(Math.abs(box.top+box.height/2-row.top-row.height/2)>1||box.right>row.right+1)return false;
              if(link.matches('.navlinks>a,.navdiscord')){
                const range=document.createRange();range.selectNodeContents(link);
                if(range.getClientRects().length!==1)return false;
              }
            }
            await new Promise(requestAnimationFrame);
          }while(nav.getAnimations().length||nav.parentElement.getAnimations().length);
          return true;
        });
        assert.ok(aligned,width+' header links wrapped or shifted during scroll to '+top);
      }
    }
    console.log('Header labels stay aligned while collapsing and expanding');
  }finally{await page.close()}
}
async function playback(browser){
  const page=await localPage(browser,1440,900,'no-preference');
  try{
    await page.goto(site);await ready(page);
    await page.waitForFunction(()=>!document.querySelector('video').paused);
    await page.locator('.motion').click();
    await page.locator('[data-game=cs]').click();
    await page.waitForTimeout(1700); // Exceed the clip's delayed autoplay.
    assert.equal(await page.locator('video').evaluate(v=>v.paused),true);
    await page.locator('.motion').click();
    await page.waitForFunction(()=>!document.querySelector('video').paused);
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForFunction(()=>document.querySelector('video').paused);
    console.log('Playback, pause across switches and reduced motion OK');
  }finally{await page.close()}
}
async function comparison(browser){
  const page=await localPage(browser,1440,1000);
  try{
    await page.goto('http://127.0.0.1:4279/');
    for(const mode of ['desktop','mobile']){
      await page.locator('#'+mode).click();
      for(const frame of page.frames().slice(1)){
        await ready(frame);
        assert.equal(await frame.evaluate(()=>innerWidth),mode==='mobile'?390:1440);
      }
    }
    await page.locator('select').selectOption('services');
    await page.frameLocator('iframe').last().locator('.quoteLink').waitFor();
    console.log('Both comparison frames OK');
  }finally{await page.close()}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const cases={
      desktop:()=>checkRoutes(browser,1440),
      phone:()=>checkRoutes(browser,390),
      layout:async()=>{for(const dims of [[320,640],[360,780],[390,844],[768,1024],[844,390],[1024,768],[1100,800],[1440,900]])await layout(browser,...dims)},
      reviews:()=>reviews(browser),
      header:()=>headerTransition(browser),
      playback:()=>playback(browser),
      comparison:()=>comparison(browser)
    };
    const selected=process.argv.slice(2).filter(name=>name in cases);
    for(const name of selected.length?selected:Object.keys(cases)){
      try{await cases[name]()}catch(error){console.error(name,error);process.exitCode=1}
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
