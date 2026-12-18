'use strict';
const config = { discordInvite: document.body.dataset.discordInvite || '', clips: { val: 'assets/valorant.mp4', cs: 'assets/cs2.mp4' } };
const games = {
 val: {title:'Valorant', art:'valorant.webp', services:[
 ['Rank boosting','Set your current rank and the division you want to reach.','Current rank and target rank'],
 ['Account leveling','Plan your account-level goal with the team.','Current account level and target level'],
 ['Online coaching','Work one-on-one on aim, positioning, utility, and round decisions.','Current rank and coaching focus']]},
 cs: {title:'Counter-Strike 2', art:'cs2.webp', services:[
 ['Premier boosting','Plan a climb toward your target CS Rating.','Current CS Rating and target rating'],
 ['Competitive boosting','Choose a map and the Competitive rank you want to reach.','Map, current rank, and target rank'],
 ['Online coaching','Review your decisions, utility usage, and mechanics with a coach.','Current rank and coaching focus'],
 ['FACEIT coaching','Work on map control, trading, and communication for FACEIT matches.','FACEIT level and coaching focus'],
 ['Account leveling','Discuss your CS2 profile level with the team.','Current profile level and target level']]}
};
const reviews = [
 ["immortal-300","Nerf_Viego","8 February 2025","Ordered solo boost to Immortal III, 300rr. Boosters were very good. Very fast and cheap boost! Recommended","Discord feedback screenshot"],
 ["blixy-diamond","! Blixy†","25 August 2025","P1 to D1 , done in 3 days as they said , fast and trustable totally reccomend to buy from them","Discord feedback screenshot"],
 ["blixy-plat","! Blixy†","20 August 2025","G3 to P2, the booster did everything in one day and he didnt lose a game. I got a fast asnwer everytime i asked something and i got updates every now and then on how the boost was going, totally recommend.","Discord feedback screenshot"],
 ["clark-gold","Clark Haywood","18 August 2025","S3 to G3 booster is Very Kind! For sure i will buy again the service next act!!!","Discord feedback screenshot"],
 ["jolox-silver","Dm jolox67. Fuck dc","8 August 2025","Boost from bronze2 to sliver one was perfect fast legit cheap they were very nice to me! I will buy again in the future","Discord feedback screenshot"],
 ["kwan-plat","Kwan","5 August 2025","Boost from S3 > P1\nAmazing service 10/10 communicated with me the whole time and was always super respectful, would def use this service for anyone that is looking for one","Discord feedback screenshot"],
 ["tibo-aug","tibo7623","4 August 2025","boost from bronze 1 to silver 2 with double rankup it das very fast and he went out of his way to not get detected by the riot smurfing system","Discord feedback screenshot"],
 ["lavander-july","Lavander","30 July 2025","Another happy client boosted from Gold III to Diamond I! (Posted by me for anonymity.)","Discord feedback screenshot"],
 ["cannon-plat","Cannon","24 July 2025","Amazing boost helped me get to where I wanted very quick and helpful and also made it so my career looked legit","Discord feedback screenshot"],
 ["lacks-asc","Lacks","23 July 2025","boost from d2 to asc3 really fast and they did a great job. Highly reccomend","Discord feedback screenshot"],
 ["deleted-july","Deleted User","9 July 2025","new season new boost as always top and under 2 days simply great guys","Discord feedback screenshot"],
 ["tibo-june","tibo7623","20 June 2025","The boost was incredibly fast from Bronze 2 to Silver 3 and only took 2 days definitely recommend","Discord feedback screenshot"],
 ['bene','bene','9 May 2026','As always, everything went very well and you can trust them completely. Gold 3 to Plat 3 for small Money'],
 ['quinn','quinn','16 November 2026','Thank you very much for this amazing opportunity to be part of very trust worthy if i had ti choose again i would choose them'],
 ['omar','OmarMissU','13 April 2026','Amazing like always'],
 ['seiki','seiki','16 April 2026','Always reliable! Thanks alot!'],
 ['equilibre-mar','Equilibre Chinois','13 March 2026','Fast & efficient like Michael Olise ⚡ ⚡ S1 to D3 for my alt in less than 2 days. Amazing, I recommend it!'],
 ['seiki-jan','seiki','23 January 2026','My second time buying their service! Well done'],
 ['silver-nov','*','13 November 2025','thank you for getting me from iron 3-silver 2 in 2 days! responsive and fast!'],
 ['equilibre-nov','Equilibre Chinois','2 November 2025','5 placement games done✅, I recommend it','Discord message'],
 ['azuroo','azuroo2','4 October 2025','P1 To D1, beautiful, I really recommend it'],
 ['nedz','Nedz','21 September 2025','D2-a1 in under a day amazing service super friendly always get me updated would really recommend'],
 ['gold-aug','Discord player','29 August 2025','very nice staff and quick boost for nice price!']
];
const faq=[
 ['Which payment methods do you accept?','Online checkout is hosted by Stripe. Available methods appear before payment. Ask support about alternative payment options.'],
 ['How do I request a price?','For ranked services, choose your game and goal in the calculator to review the current price. Coaching and leveling requests go to the team through a website ticket or Discord.'],
 ['What can I work on in coaching?','Choose Valorant or CS2 online coaching for individual feedback on positioning, mechanics, utility, or a specific match. For FACEIT games, select FACEIT coaching.'],
 ['How long will my order take?','Timing depends on the game, region, starting point, and target. Include your availability in the ticket so the team can agree a schedule with you.'],
 ['Where can I see player results?','Open a screenshot in Customer reviews to see the player’s match history alongside their original feedback.']
];
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const avatar=id=>'<img alt="" src="assets/avatar-'+id+'.png">';
document.querySelector(".proofCount").textContent=reviews.length+" Discord reviews";
const people=['immortal-300','blixy-diamond','quinn','clark-gold'].map(avatar).join('');
$$('.avatars').forEach(el=>el.innerHTML=people);
const discordGlyph='<svg width="17" height="14" viewBox="0 0 24 18" aria-hidden="true"><path fill="currentColor" d="M5 2 9 1l.6 1.4a15 15 0 0 1 4.8 0L15 1l4 1c2.7 3.6 4 7.7 4 11.6a16 16 0 0 1-5.8 3l-1.3-2 2-1.1-.5-.4a14.5 14.5 0 0 1-10.8 0l-.5.4 2 1.1-1.3 2a16 16 0 0 1-5.8-3C1 9.7 2.3 5.6 5 2Z"/><g fill="#12131a"><ellipse cx="8.5" cy="9.3" rx="1.5" ry="1.9"/><ellipse cx="15.5" cy="9.3" rx="1.5" ry="1.9"/></g></svg>';
function reviewCard([id,name,date,quote]){
 return '<button class="rvCard" data-review="'+id+'"><span class="rvStars" aria-hidden="true" title="Decorative stars">★★★★★</span><span class="rvQuote">“'+quote+'”</span><span class="rvBy">'+avatar(id)+'<span><b>'+name+'</b><time>'+date+'</time></span>'+discordGlyph+'</span></button>';
}
const rail=$('.rvRail'),library=$('#all-reviews'),openReviews=$('.rvAll');
const track=document.createElement('div');
track.className='rvTrack';
const group=document.createElement('div');
group.className='rvGroup';
group.innerHTML=reviews.map(reviewCard).join('');
const copy=group.cloneNode(true);
copy.setAttribute('aria-hidden','true');
copy.querySelectorAll('button').forEach(button=>button.tabIndex=-1);
track.append(group,copy);
rail.append(track);
let more=$('#rvMore');
function renderLibrary(limit){
 const grid=$('.rvGrid');
 grid.innerHTML=reviews.slice(0,limit).map(reviewCard).join('');
 const featured=grid.querySelector('[data-review="immortal-300"]');
 if(featured){
  const photo=new Image();
  photo.src='assets/review-immortal-300.png';
  photo.alt='Immortal III · 300 RR — original Discord message';
  photo.style.cssText='display:block;width:100%;height:auto;border-radius:8px';
  featured.querySelector('.rvQuote').before(photo);
 }
 more.hidden=limit>=reviews.length;
}
more.onclick=()=>{renderLibrary(reviews.length);$('.rvGrid').children[8]?.focus()};
let galleryMotion;
function toggleLibrary(open){
 const startHeight=library.getBoundingClientRect().height;
 const startOpacity=library.hidden?0:Number(getComputedStyle(library).opacity);
 galleryMotion?.cancel();
 if(open && library.hidden)renderLibrary(8);
 library.hidden=false;
 library.inert=!open;
 openReviews.setAttribute('aria-expanded',String(open));
 openReviews.querySelector('.rvLabel').textContent=open?'Hide reviews':'Show all reviews';
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const endHeight=open?library.scrollHeight:0;
 const transition=library.animate([
  {height:startHeight+'px',opacity:startOpacity},
  {height:endHeight+'px',opacity:open?1:0}
 ],{duration:reduced?0:380,easing:'cubic-bezier(.22,.75,.22,1)',fill:'both'});
 galleryMotion=transition;
 if(!open){
  openReviews.focus({preventScroll:true});
  openReviews.scrollIntoView({block:'center',behavior:reduced?'instant':'smooth'});
 }
 transition.onfinish=()=>{
  if(galleryMotion!==transition)return;
  library.hidden=!open;
  transition.cancel();
  galleryMotion=null;
  if(open){
   library.querySelector('h2').focus({preventScroll:true});
   library.scrollIntoView({block:'start',behavior:reduced?'instant':'smooth'});
  }
 };
}
openReviews.onclick=()=>toggleLibrary(openReviews.getAttribute('aria-expanded')!=='true');
library.querySelector('.rvBack').onclick=()=>toggleLibrary(false);
$('#questions').innerHTML=faq.map(([q,a])=>'<details><summary>'+q+'<svg class="cv-icon cv-icon-chevron" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><use href="/clutch-icons.svg#chevron"/></svg></summary><p>'+a+'</p></details>').join('');
const serviceGlyph=(key,index)=>{const name=(key==='val'?['rank','progress','coaching']:['rank','map','coaching','faceit','progress'])[index]||'target';return `<svg class="cv-icon cv-icon-${name}" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${name==='faceit'?'<path d="m12 3 8 5v8l-8 5-8-5V8Z" fill="currentColor" fill-opacity=".16"/><path d="m8 14 4-5 4 5m-8 3h8"/>':'<use href="/clutch-icons.svg#'+name+'"/>'}</svg>`};
$('#catalog').innerHTML=Object.entries(games).map(([key,g])=>'<article class="gameCard" data-card="'+key+'"><div class="gameArt" style="background-image:linear-gradient(0deg,#101116dc,transparent 90%),url(assets/'+g.art+')"><h3>'+g.title.toUpperCase()+'</h3></div>'+g.services.map(([name],i)=>'<button class="service" data-service="'+key+'-'+i+'"><span class="serviceLabel">'+serviceGlyph(key,i)+name+'</span><svg class="cv-icon cv-icon-chevron" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><use href="/clutch-icons.svg#chevron"/></svg></button>').join('')+(key==='val'?'<a class="gameCardHighlight" href="/configure?game=valorant&amp;service=rank#calculator"><span><small>Featured service</small><b>Explore rank boosting</b></span><svg class="cv-icon cv-icon-arrow" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use class="cv-arrow-shaft" href="/clutch-icons.svg#arrow-shaft"/><use class="cv-arrow-head" href="/clutch-icons.svg#arrow-head"/></svg></a>':'')+'</article>').join('');
// Progressive enhancement: content stays visible without JS/observer/motion support.
const cardMotion=matchMedia('(prefers-reduced-motion: reduce)');
// A local, decorative preview. Keyboard focus stays on the ordinary training link.
(function mountTrainingPreview(){
 const card=$('.trainingSample'),scene=card.querySelector('.trainingRange');
 const target=scene.querySelector('.trainingTarget'),core=scene.querySelector('.trainingTargetCore');
 const cursor=scene.querySelector('.trainingCursor'),ripple=scene.querySelector('.trainingHitRipple'),counter=scene.querySelector('.trainingHits span');
 const glow=scene.querySelector('.trainingHitGlow'),hint=scene.querySelector('.trainingHint span');
 const finePointer=matchMedia('(hover: hover) and (pointer: fine)');
 const animations=new Set();
 let inView=false,active=false,timer=0,respawnTimer=0,frame=0,lastTime=0,hits=0,cooldown=0;
 const edge={x:0,y:0,alpha:0,tx:0,ty:0,inside:false};
 let width=0,height=0,point={x:0,y:0},current={x:0,y:0},desired={x:0,y:0};
 const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
 const position=(p,half=16)=>'translate3d('+(p.x-half)+'px,'+(p.y-half)+'px,0)';
 function play(node,frames,options){
  if(cardMotion.matches||!node.animate)return;
  const animation=node.animate(frames,options);animations.add(animation);
  animation.onfinish=()=>{if(options.fill!=='forwards')animations.delete(animation)};
  animation.oncancel=()=>animations.delete(animation);
 }
 function stop(){
  edge.inside=false;edge.alpha=0;card.style.setProperty('--training-edge-alpha','0');
  clearTimeout(timer);clearTimeout(respawnTimer);timer=respawnTimer=0;cancelAnimationFrame(frame);frame=0;lastTime=0;
  animations.forEach(animation=>animation.cancel());animations.clear();
 }
 function measure(){
  width=scene.clientWidth;height=scene.clientHeight;
  point={x:width*.68,y:height*.4};current={x:width*.38,y:height*.58};desired={...current};
  target.style.transform=position(point);cursor.style.transform=position(current,16);

 }
 function spawn(){
  if(!active||cardMotion.matches)return;
  const previous={...point};
  for(let attempt=0;attempt<6;attempt++){
   point={x:28+Math.random()*Math.max(0,width-56),y:42+Math.random()*Math.max(0,height-84)};
   if(Math.hypot(point.x-previous.x,point.y-previous.y)>52)break;
  }
  core.getAnimations().forEach(animation=>animation.cancel());
  target.style.transform=position(point);
  play(core,[{opacity:0,transform:'scale(.78)'},{opacity:1,transform:'scale(1)'}],{duration:220,easing:'ease-out'});
 }
 function schedule(){
  clearTimeout(timer);
  if(active&&!cardMotion.matches&&!respawnTimer)timer=setTimeout(()=>{spawn();schedule()},finePointer.matches?2400:3000);
 }
 function sync(){
  hint.textContent=finePointer.matches?'Hit the targets':'Tap the targets';
  active=inView&&!document.hidden;
  card.dataset.trainingActive=String(active&&!cardMotion.matches);
  stop();
  if(active){measure();if(!cardMotion.matches){spawn();schedule()}}
 }
 function hit(x,y){
  if(!active||respawnTimer||performance.now()<cooldown)return;
  const bounds=target.getBoundingClientRect(),area=scene.getBoundingClientRect();
  const center={x:bounds.x-area.x+bounds.width/2,y:bounds.y-area.y+bounds.height/2};
  if(Math.hypot(x-center.x,y-center.y)>26)return;
  cooldown=performance.now()+240;hits++;counter.textContent=String(hits);card.dataset.hasHit='true';
  if(cardMotion.matches)return; // Static target remains usable without any ripple or respawn.
  clearTimeout(timer);point=center;
  target.getAnimations().forEach(animation=>animation.cancel());target.style.transform=position(center);
  const origin=position(center);
  [core,ripple,glow].forEach(node=>node.getAnimations().forEach(animation=>animation.cancel()));
  play(core,[{opacity:1,transform:'scale(1)'},{opacity:0,transform:'scale(1.2)'}],{duration:100,easing:'ease-out',fill:'forwards'});
  play(ripple,[{opacity:.85,transform:origin+' scale(.65)'},{opacity:0,transform:origin+' scale(2.4)'}],{duration:220,easing:'ease-out'});
  play(glow,[{opacity:.8,transform:origin+' scale(1.2)'},{opacity:0,transform:origin+' scale(3)'}],{duration:240,easing:'ease-out'});
  respawnTimer=setTimeout(()=>{respawnTimer=0;spawn();schedule()},110);
 }
 function follow(time){
  frame=0;if(!active||cardMotion.matches||!finePointer.matches)return;
  const blend=1-Math.exp(-Math.min(48,lastTime?time-lastTime:16)/65);lastTime=time;
  current.x+=(desired.x-current.x)*blend;current.y+=(desired.y-current.y)*blend;
  cursor.style.transform=position(current,16);
  const dt=Math.min(.05,Math.max(.001,(time-(edge.time||time-16))/1000));edge.time=time;
  const smooth=1-Math.exp(-dt/.1);edge.x+=(edge.tx-edge.x)*smooth;edge.y+=(edge.ty-edge.y)*smooth;
  edge.alpha+=((edge.inside?1:0)-edge.alpha)*(1-Math.exp(-dt/(edge.inside?.16:.38)));
  card.style.setProperty('--training-edge-x',edge.x.toFixed(2)+'px');card.style.setProperty('--training-edge-y',edge.y.toFixed(2)+'px');card.style.setProperty('--training-edge-alpha',edge.alpha.toFixed(3));
  if(Math.hypot(desired.x-current.x,desired.y-current.y)>.15||Math.hypot(edge.tx-edge.x,edge.ty-edge.y)>.15||Math.abs((edge.inside?1:0)-edge.alpha)>.005)frame=requestAnimationFrame(follow);
  else lastTime=0;
 }
 const engage=()=>{card.dataset.engaged='true'};
 card.addEventListener('pointerenter',engage);card.addEventListener('focusin',engage);
 card.addEventListener('pointermove',event=>{
  if(!active||cardMotion.matches||!finePointer.matches||event.pointerType!=='mouse')return;
  hint.textContent='Hit the targets';
  const border=card.getBoundingClientRect();edge.tx=event.clientX-border.left;edge.ty=event.clientY-border.top;if(!edge.inside&&edge.alpha<.01){edge.x=edge.tx;edge.y=edge.ty;edge.time=performance.now()}edge.inside=true;
  const rect=scene.getBoundingClientRect(),x=event.clientX-rect.left,y=event.clientY-rect.top;
  desired={x:clamp(x,16,width-16),y:clamp(y,16,height-16)};
  if(!frame)frame=requestAnimationFrame(follow);
  hit(x,y);
 });
 // The decorative area accepts pointer play; the copy, CTA and Enter retain the link.
 scene.addEventListener('pointerdown',event=>{
  if(event.pointerType!=='mouse'){hint.textContent='Tap the targets';clearTimeout(timer)}
 });
 scene.addEventListener('pointercancel',schedule);
 scene.addEventListener('click',event=>{
  if(event.detail===0)return;
  event.preventDefault();
  const rect=scene.getBoundingClientRect();hit(event.clientX-rect.left,event.clientY-rect.top);
  schedule();
 });
 card.addEventListener('pointerleave',()=>{edge.inside=false;desired={...current};if(!frame)frame=requestAnimationFrame(follow)});
 const observer='IntersectionObserver' in window?new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;sync()},{threshold:.01}):null;
 if(observer)observer.observe(card);else{inView=true;sync()}
 if('ResizeObserver' in window)new ResizeObserver(()=>{stop();measure();schedule()}).observe(scene);
 cardMotion.addEventListener('change',sync);finePointer.addEventListener('change',sync);
 document.addEventListener('visibilitychange',sync);
 window.addEventListener('pagehide',()=>{active=false;card.dataset.trainingActive='false';stop()});
 window.addEventListener('pageshow',sync);
 measure();
})();

const seenGameCards=new WeakSet();
function animateGameCard(card,delay=0){
 card.classList.remove('scrollRevealPending');
 if(cardMotion.matches||typeof card.animate!=='function')return;
 card.getAnimations().forEach(animation=>animation.cancel());
 const isProduct=card.matches('#catalog .gameCard');
 const side=card.dataset.card==='val'?-1:1;
 const travel=matchMedia('(max-width:680px)').matches?38:88;
 const frames=isProduct?[
  {opacity:0,transform:'translate3d('+side*travel+'px,34px,0) scale(.97)'},
  {opacity:.6,transform:'translate3d('+side*travel*.24+'px,10px,0) scale(.994)',offset:.46},
  {opacity:1,transform:'translate3d(0,0,0) scale(1)'}
 ]:[{opacity:0,transform:'translate3d(0,68px,0)'},{opacity:.45,transform:'translate3d(0,24px,0)',offset:.42},{opacity:1,transform:'translate3d(0,0,0)'}];
 card.animate(frames,{duration:1100,delay,easing:'cubic-bezier(.2,.6,.2,1)',fill:'backwards'});
}
const revealTargets=$$('#catalog .gameCard,#services .orderGuide,#services .trainingSample,#why .center,#why .proofCards>article,.communityIntro,.dcPreview,#reviews>.overline,#reviews .rvHead,#reviews .orderReviewsLink,#reviews .rvRail,#faq>.center,#questions>details,#ready .orbitCopy,.footerIntro,.footerCol,.footerBase');
// Animate this disclosure only; preserve the native summary keyboard behavior.
const orderGuide=$('.orderGuide'),orderPanel=orderGuide.querySelector('.orderGuidePanel'),orderSummary=orderGuide.querySelector('summary');
let orderExpanded=orderGuide.open,orderTransition=null;
orderPanel.inert=!orderExpanded;
orderSummary.addEventListener('click',event=>{
 event.preventDefault();
 const opacity=orderGuide.open?getComputedStyle(orderPanel).opacity:0;
 orderTransition?.cancel();orderExpanded=!orderExpanded;
 orderGuide.dataset.expanded=String(orderExpanded);orderPanel.inert=!orderExpanded;
 if(orderExpanded)orderGuide.open=true;
 if(cardMotion.matches||!orderPanel.animate){orderGuide.open=orderExpanded;orderTransition=null;return}
 orderTransition=orderPanel.animate([{opacity,transform:orderExpanded?'translateY(8px)':'translateY(0)'},{opacity:orderExpanded?1:0,transform:orderExpanded?'translateY(0)':'translateY(-6px)'}],{duration:240,easing:'cubic-bezier(.22,.7,.2,1)'});
 orderTransition.onfinish=()=>{orderTransition=null;if(!orderExpanded)orderGuide.open=false;};
});
orderGuide.addEventListener('toggle',()=>{if(!orderTransition){orderExpanded=orderGuide.open;orderGuide.dataset.expanded=String(orderExpanded);orderPanel.inert=!orderExpanded;}});
cardMotion.addEventListener('change',()=>{if(cardMotion.matches)orderTransition?.finish();});
let revealObserver;
const revealNow=node=>{node.classList.remove('scrollRevealPending');node.getAnimations().forEach(animation=>animation.finish());seenGameCards.add(node);revealObserver?.unobserve(node)};
function revealAnchor(){const target=document.getElementById(location.hash.slice(1));if(target)revealTargets.filter(node=>target===node||target.contains(node)).forEach(revealNow)}
if('IntersectionObserver' in window&&!cardMotion.matches){
 revealObserver=new IntersectionObserver(entries=>{
  let stagger=0;
  entries.forEach(entry=>{if(!entry.isIntersecting||seenGameCards.has(entry.target))return;
   seenGameCards.add(entry.target);animateGameCard(entry.target,Math.min(stagger++,2)*220);revealObserver.unobserve(entry.target);
  });
 },{threshold:.06,rootMargin:'0px 0px -32px 0px'});
 revealTargets.forEach(node=>{node.classList.add('scrollRevealPending');revealObserver.observe(node)});
 revealAnchor();
 cardMotion.addEventListener('change',()=>{if(cardMotion.matches){revealObserver.disconnect();revealTargets.forEach(revealNow)}});
 window.addEventListener('hashchange',revealAnchor);
}
document.addEventListener('focusin',event=>{const node=revealTargets.find(node=>node.contains(event.target));if(node)revealNow(node)});
const serviceDrop=$('#serviceDrop'),serviceTrigger=$('.serviceTrigger');
$('.serviceChoices').innerHTML=Object.entries(games).map(([key,game])=>game.services.map(([name],index)=>
 '<button type="button" data-service="'+key+'-'+index+'"><img src="assets/'+game.art+'" alt=""><span><b>'+name+'</b><small>'+game.title+'</small></span></button>'
).join('')).join('');
function setServiceMenu(open){
 serviceDrop.hidden=!open;
 serviceTrigger.setAttribute('aria-expanded',String(open));
}
serviceTrigger.onclick=()=>setServiceMenu(serviceDrop.hidden);
document.addEventListener('click',event=>{
 if(!event.target.closest('.serviceNav')||event.target.closest('#serviceDrop a,#serviceDrop button'))setServiceMenu(false);
});
document.addEventListener('focusin',event=>{
 if(!event.target.closest('.serviceNav'))setServiceMenu(false);
});
serviceTrigger.closest('.serviceNav').addEventListener('keydown',event=>{
 if(event.key==='Escape'){setServiceMenu(false);serviceTrigger.focus();event.stopPropagation()}
});
serviceDrop.addEventListener('click',event=>{
 if(event.target.closest('.allServices'))filter('all');
 if(event.target.closest('button')){
  $('.navlinks').classList.remove('open');
  $('.menu').setAttribute('aria-expanded','false');
 }
});
function filter(key){
 if($('[data-filter="'+key+'"]').getAttribute('aria-pressed')==='true')return;
 if(key==='val'||key==='cs')selectGame(key);
 $$('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===key)));
 let stagger=0;
 $$('[data-card]').forEach(c=>{c.hidden=key!=='all'&&c.dataset.card!==key;
  if(!c.hidden){seenGameCards.add(c);animateGameCard(c,stagger++*220)}
 });
}
$$('[data-filter]').forEach(b=>b.onclick=()=>filter(b.dataset.filter));
$$('[data-jump]').forEach(a=>a.onclick=()=>filter(a.dataset.jump));
const video=$('video'), motion=$('.motion');
video.loop=true;
video.preload='none';
let clipTimer, heroVisible=true, userPaused=false, clipReady=false;
const allowAutoplay=()=>!matchMedia('(max-width: 767px)').matches&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&!navigator.connection?.saveData&&!/2g/.test(navigator.connection?.effectiveType||'');
function playHero(manual=false){
 if(!manual&&(!heroVisible||document.hidden||userPaused||!allowAutoplay()))return;
 const clip=config.clips[document.body.dataset.theme];if(!clip)return;
 if(!video.getAttribute('src')){video.src=clip;video.hidden=false;}
 video.play().catch(()=>{});
}
function selectGame(key){
 if(document.body.dataset.theme===key)return;
 document.body.dataset.theme=key;
 $('.scene').style.backgroundImage='url("assets/'+games[key].art+'")';
 $$('[data-game]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.game===key)));
 video.pause();video.removeAttribute('src');video.load();video.hidden=true;motion.hidden=true;
 clearTimeout(clipTimer);userPaused=false;clipReady=false;
 if(config.clips[key]){motion.hidden=false;motion.textContent='Play clip';clipTimer=setTimeout(()=>{clipReady=true;playHero()},1400);}
}
video.onplaying=()=>motion.textContent='Pause clip';video.onpause=()=>motion.textContent='Play clip';
video.onerror=()=>{video.hidden=true;motion.hidden=true};motion.onclick=()=>{userPaused=!video.paused;if(video.paused)playHero(true);else video.pause();};
new IntersectionObserver(entries=>{heroVisible=entries[0].isIntersecting;if(!heroVisible)video.pause();else if(clipReady)playHero();},{threshold:.08}).observe($('.hero'));
document.addEventListener('visibilitychange',()=>{if(document.hidden)video.pause();else if(clipReady)playHero();});
$$('[data-game]').forEach(b=>b.onclick=()=>selectGame(b.dataset.game));selectGame('val');
const dialog=$('dialog');
function show(html){$('#dialogBody').innerHTML=html;if(!dialog.open)dialog.showModal()}
$('.close').onclick=()=>dialog.close();
dialog.addEventListener('click',event=>{
 if(event.target!==dialog)return;
 const bounds=dialog.getBoundingClientRect();
 if(event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom)dialog.close();
});
const discordNote=config.discordInvite?'Open the server and choose #ticket-for-order.':'The public invite is coming soon. Existing members can use #ticket-for-order in the server.';
function discord(){if(config.discordInvite){window.open(config.discordInvite,'_blank','noopener');return}show('<small>Community</small><h3>Discord server invite</h3><p>'+discordNote+'</p>')}
$('.discordAction').innerHTML=discordGlyph+'<span>Join server</span>'; $('.discordAction').onclick=discord;
document.addEventListener('click',event=>{const b=event.target.closest('[data-review]');if(!b)return;const [id,name,date,quote,kind='match history']=reviews.find(r=>r[0]===b.dataset.review);show('<small>Discord feedback</small><h3>'+name+'</h3><p>'+date+' · “'+quote+'”</p><img src="assets/review-'+id+'.png" alt="'+name+' '+kind+'">')});
$$('[data-service]').forEach(b=>b.onclick=()=>{const [key,index]=b.dataset.service.split('-'), g=games[key], [title,desc,prompt]=g.services[index];
 const catalogServices={'val-0':['valorant','rank'],'cs-0':['cs2','rank'],'cs-1':['cs2','map']};
 const selection=catalogServices[b.dataset.service];
 if(selection){location.assign('/configure?'+new URLSearchParams({game:selection[0],service:selection[1]}));return}
 selectGame(key);
 location.assign('/request?'+new URLSearchParams({game:g.title,topic:title}));
});
const requestedService=new URLSearchParams(location.search).get('request');
if (requestedService) [...document.querySelectorAll('#catalog [data-service]')].find(button=>button.dataset.service===requestedService)?.click();
const orbitGroups=[
 ['bene',[1600,374],'omar',[1600,458],'silver-nov',[1600,756],'equilibre-mar',[1600,842],'gold-aug'],
 ['quinn','azuroo',[1600,886],'seiki','nedz']
];
document.querySelectorAll('.orbit').forEach((ring,index)=>{
 ring.setAttribute('aria-hidden','true');
 const members=orbitGroups[index];
 members.forEach((member,position)=>{
  const angle=2*Math.PI*(position/members.length+(index?0.12:0.03));
  const icon=document.createElement('span');
  icon.className='orbitAvatar';
  if(Array.isArray(member)){
   icon.style.backgroundImage='url("assets/discord-server.png")';
   icon.style.backgroundSize=(1842/32*100)+'% '+(933/32*100)+'%';
   icon.style.backgroundPosition=(member[0]/(1842-32)*100)+'% '+(member[1]/(933-32)*100)+'%';
  }else{
   icon.style.backgroundImage='url("assets/avatar-'+member+'.png")';
  }
  icon.style.left=(50+50*Math.cos(angle))+'%';
  icon.style.top=(50+50*Math.sin(angle))+'%';
  ring.append(icon);
 });
});
function closeMobileNav(){setServiceMenu(false);$('.navlinks').classList.remove('open');$('.menu').setAttribute('aria-expanded','false')}
$('.menu').onclick=()=>{
 if($('.navlinks').classList.contains('open')){closeMobileNav();return}
 $('.navlinks').classList.add('open');$('.menu').setAttribute('aria-expanded','true');
};
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&$('.navlinks').classList.contains('open')){closeMobileNav();$('.menu').focus()}
});
document.addEventListener('click',event=>{
 if(!event.target.closest('.menu,.navlinks')&&$('.navlinks').classList.contains('open'))closeMobileNav();
});
$$('.navlinks a').forEach(a=>a.onclick=()=>{$('.navlinks').classList.remove('open');$('.menu').setAttribute('aria-expanded','false')});
function toggleChat(open){$('.chat').hidden=!open;$('.launcher').setAttribute('aria-expanded',String(open));if(open)$('.chat input').focus();else $('.launcher').focus()}
$('.launcher').onclick=()=>toggleChat($('.chat').hidden);$('.chatHead button').onclick=()=>toggleChat(false);
function reply(q){if(/valoran|valorant/i.test(q))return 'Choose Valorant in the calculator for rank, placement or win boosting. For coaching and account leveling, open a personal service request. Our team confirms your plan before payment.';if(/cs2|counter.?strike|cese/i.test(q))return 'CS2 offers Premier rating boosts, Competitive per-map ranks, Wingman and wins. Choose your service in the calculator. Online coaching and FACEIT coaching use a personal request.';if(/pay|crypto|mastercard|apple|visa/i.test(q))return faq[0][1];if(/price|cost|order|buy|quote/i.test(q))return faq[1][1];if(/time|long|fast|schedule/i.test(q))return faq[3][1];if(/discord|join|invite/i.test(q))return discordNote;if(/review|feedback/i.test(q))return faq[4][1];if(/coach|faceit/i.test(q))return faq[2][1];if(/valoran|level|cs2|premier|competitive|rank|boost/i.test(q))return 'Valorant offers rank boosting, account leveling, and online coaching. CS2 offers Premier and Competitive boosting, online coaching, and FACEIT coaching. Select a service to prepare your request.';return 'I can answer questions about services, payment methods, Discord, and order requests. For an individual quote or order update, speak to the team in your Discord ticket.'}
const chatHistory=[];
let guideContext={language:'en'};
try{const saved=JSON.parse(sessionStorage.getItem('cv-guide-context')||'null');if(saved&&['en','lt'].includes(saved.language))guideContext=saved}catch{}
function handoffChat(){
 try{
  const transcript=chatHistory.slice(-12).map(item=>(item.role==='user'?'Customer: ':'Guide: ')+item.text).join('\n\n');
  sessionStorage.setItem('cv-assistant-handoff',transcript.slice(-1800));
 }catch{}
 const next=new URLSearchParams({source:'assistant'});
 if(['valorant','cs2'].includes(guideContext.game)){
  next.set('game',guideContext.game==='cs2'?'Counter-Strike 2':'Valorant');
  next.set('topic',['Online coaching','Account leveling','FACEIT coaching'].includes(guideContext.service)&&!(guideContext.game==='valorant'&&guideContext.service==='FACEIT coaching')?guideContext.service:'Order question');
  location.assign('/request?'+next);
 }else{next.set('chat','open');location.assign('/contact?'+next);}
}
function renderGuideActions(answer,actions){
 if(!actions?.length)return;
 const row=document.createElement('div');row.className='guideActions';
 actions.forEach(action=>{
  const control=document.createElement(action.href?'a':'button');control.textContent=action.label;
  if(action.href){const target=new URL(action.href,location.origin);if(target.origin!==location.origin)return;control.href=target.href}
  else {control.type='button';control.onclick=()=>action.handoff?handoffChat():askGuide(action.question)}
  row.append(control);
 });answer.append(row);
}
function askGuide(question){if($('.chat form button').disabled)return;$('.chat input').value=question;$('.chat form').requestSubmit()}
$('.humanSupport').onclick=event=>{event.preventDefault();handoffChat()};

try {
 const saved=JSON.parse(sessionStorage.getItem('cv-guide-history')||'[]');
 if(Array.isArray(saved))saved.slice(-20).forEach(item=>{
  if(!['user','answer'].includes(item.role)||typeof item.text!=='string')return;
  const message=document.createElement('p');message.className=item.role;message.textContent=item.text.slice(0,2000);$('.log').append(message);chatHistory.push({role:item.role,text:message.textContent});
 });
}catch{}
$$('[data-ask]').forEach(button=>button.onclick=()=>{
 if($('.chat form button').disabled)return;
 $('.chat input').value=button.dataset.ask;$('.chat form').requestSubmit();
});
$('.chat').addEventListener('keydown',event=>{if(event.key==='Escape')toggleChat(false)});
$('.chat form').onsubmit=async event=>{
  event.preventDefault();
  const input=$('.chat input'), button=$('.chat form button'), question=input.value.trim();
  if (!question || button.disabled) return;
  const log=$('.log'), user=document.createElement('p'), answer=document.createElement('p');
  user.className='user'; user.textContent=question;
  answer.className='answer thinking'; answer.textContent='Thinking…';
  log.append(user,answer);input.value='';button.disabled=true;log.scrollTop=log.scrollHeight;
  let response,answerText;
  try {
   response=await Promise.race([window.askClutchVela?.(question,guideContext,chatHistory),new Promise(resolve=>setTimeout(()=>resolve(null),15000))]);
   answerText=response?.text || (guideContext.language==='lt'?'Galiu padėti pasirinkti paslaugą, atkurti slaptažodį ar rasti užsakymą. Dėl individualios pagalbos kreipkis į komandą.':reply(question));
  }catch{answerText=guideContext.language==='lt'?'Nepavyko gauti atsakymo. Gali kreiptis į mūsų komandą.':reply(question)}
  finally {
   answer.textContent=answerText;answer.classList.remove('thinking');button.disabled=false;
   if(response?.context)guideContext=response.context;
   renderGuideActions(answer,response?.actions||[{label:guideContext.language==='lt'?'Kalbėti su komanda':'Talk to a person',handoff:true}]);
   if(!response?.private)chatHistory.push({role:'user',text:question},{role:'answer',text:answerText});
   try{sessionStorage.setItem('cv-guide-history',JSON.stringify(chatHistory.slice(-20)));sessionStorage.setItem('cv-guide-context',JSON.stringify(guideContext))}catch{}
   log.scrollTop=log.scrollHeight;input.focus();
  }
};

const inlineDiscord=$('.dcCanvas');
// Copy already received values; subsequent public-invite refreshes update every slot.
['data-member-total','data-presence-total'].forEach(attribute=>{
 const source=document.querySelector('['+attribute+']');
 inlineDiscord.querySelectorAll('['+attribute+']').forEach(node=>{node.textContent=source?.textContent||'…'});
});
$('.dcExpand').onclick=()=>{
 const parent=inlineDiscord.parentElement;
 inlineDiscord.style.removeProperty('transform');
 show('<div class="dcWide"></div>');$('.dcWide').append(inlineDiscord);
 dialog.addEventListener('close',()=>parent.prepend(inlineDiscord),{once:true});
};
function mountPreviewActivity(canvas,reduced){
 const count=canvas.querySelector('[data-preview-reactions]'),typing=canvas.querySelector('.dcTyping');
 let reactionTimer,typingTimer,typingHide,pop,visible=typeof IntersectionObserver==='undefined',increments=0;
 const verified=Number(count.dataset.previewVerified);
 function syncReaction(){count.textContent=(verified+increments).toLocaleString('en-US')}
 syncReaction();
 function pause(){clearInterval(reactionTimer);clearInterval(typingTimer);clearTimeout(typingHide);typing.hidden=true;pop?.cancel()}
 function sync(){
  pause();if(!visible||document.hidden||reduced.matches)return;
  reactionTimer=setInterval(()=>{increments++;syncReaction();pop?.cancel();if(count.parentElement.animate)pop=count.parentElement.animate([{transform:'scale(1)',opacity:.8},{transform:'scale(1.12)',opacity:1},{transform:'scale(1)',opacity:1}],{duration:260,easing:'ease-out'})},18000);
  typingTimer=setInterval(()=>{typing.hidden=false;typingHide=setTimeout(()=>{typing.hidden=true},4200)},30000);
 }
 const observer=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(entries=>{visible=entries.some(entry=>entry.isIntersecting);sync()});
 observer?.observe(canvas);reduced.addEventListener('change',sync);document.addEventListener('visibilitychange',sync);sync();
 return()=>{pause();observer?.disconnect();reduced.removeEventListener('change',sync);document.removeEventListener('visibilitychange',sync)};
}
const previewMotion=matchMedia('(prefers-reduced-motion: reduce)'),previewPointer=matchMedia('(hover: hover) and (pointer: fine)');
const stopPreviewActivity=mountPreviewActivity(inlineDiscord,previewMotion);
window.addEventListener('pagehide',()=>{stopPreviewActivity();resetPreview()},{once:true});
let previewFrame=0,previewX=0,previewY=0,previewTargetX=0,previewTargetY=0,previewLast=0;
function movePreview(now){
 previewFrame=0;
 if(previewMotion.matches||document.hidden||!previewPointer.matches||inlineDiscord.closest('.dcWide')){inlineDiscord.style.removeProperty('transform');previewX=previewY=0;return}
 const dt=Math.min(.05,Math.max(0,(now-previewLast)/1000));previewLast=now;
 const ease=1-Math.exp(-dt/.12);previewX+=(previewTargetX-previewX)*ease;previewY+=(previewTargetY-previewY)*ease;
 inlineDiscord.style.transform='perspective(1000px) rotateX('+previewX.toFixed(3)+'deg) rotateY('+previewY.toFixed(3)+'deg)';
 if(Math.abs(previewX-previewTargetX)+Math.abs(previewY-previewTargetY)>.01)previewFrame=requestAnimationFrame(movePreview);
}
function wakePreview(){if(!previewFrame){previewLast=performance.now();previewFrame=requestAnimationFrame(movePreview)}}
inlineDiscord.addEventListener('pointermove',event=>{
 if(previewMotion.matches||!previewPointer.matches||inlineDiscord.closest('.dcWide'))return;
 const bounds=inlineDiscord.getBoundingClientRect();previewTargetX=(.5-(event.clientY-bounds.top)/bounds.height)*3;previewTargetY=((event.clientX-bounds.left)/bounds.width-.5)*4;wakePreview();
},{passive:true});
inlineDiscord.addEventListener('pointerleave',()=>{previewTargetX=previewTargetY=0;wakePreview()});
function resetPreview(){cancelAnimationFrame(previewFrame);previewFrame=0;previewX=previewY=previewTargetX=previewTargetY=0;inlineDiscord.style.removeProperty('transform')}
previewMotion.addEventListener('change',resetPreview);previewPointer.addEventListener('change',resetPreview);document.addEventListener('visibilitychange',resetPreview);

$$('[data-discord-join]').forEach(link=>{
 if(config.discordInvite){link.href=config.discordInvite;link.target='_blank';link.rel='noopener'}
 else{link.textContent='Discord community'}
});


const siteHeader=document.querySelector('body > header');
let headerScrolled=siteHeader.classList.contains('isScrolled'),headerScrollFrame=0;
function updateHeader(){headerScrollFrame=0;const next=headerScrolled?window.scrollY>=8:window.scrollY>48;if(next!==headerScrolled){headerScrolled=next;siteHeader.classList.toggle('isScrolled',next)}}
function scheduleHeaderUpdate(){if(!headerScrollFrame)headerScrollFrame=requestAnimationFrame(updateHeader)}
updateHeader();
window.addEventListener('scroll',scheduleHeaderUpdate,{passive:true});
window.addEventListener('pageshow',scheduleHeaderUpdate);


const feedbackAuthors=new Map(reviews.map(([id,name])=>[name,id]));
$('.communityStack').innerHTML=[...feedbackAuthors.values()].map(avatar).join('');
$('#feedbackTotal').textContent=reviews.length;
$('.joinFaces').innerHTML=[...feedbackAuthors.values()].slice(0,5).map(avatar).join('');

$$('[data-discord-icon]').forEach(icon=>icon.innerHTML=discordGlyph);
$('.footerMethods').append($('.methodTiles').cloneNode(true));

// HTML images use native lazy loading; logo visibility no longer depends on SVG intersection callbacks.
$$('.paymentLogo img').forEach(image=>{const fallback=()=>{const mark=image.parentElement;if(!mark)return;mark.classList.add('logoFallback');mark.textContent=mark.getAttribute('aria-label')||'';};image.addEventListener('error',fallback,{once:true});if(image.complete&&image.naturalWidth===0)fallback();});
