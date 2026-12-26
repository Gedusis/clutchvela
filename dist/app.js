'use strict';
const config = { discordInvite: document.body.dataset.discordInvite || '', clips: { val: 'assets/valorant.mp4', cs: 'assets/cs2.mp4' } };
const games = {
 val: {title:'Valorant', art:'valorant.webp', services:[
  ['Rank boosting','rank','Current and target rank'],
  ['Account leveling','leveling','Level 1 → 2'],
  ['Online coaching','coaching','One-on-one session']]},
 cs: {title:'Counter-Strike 2', art:'cs2.webp', services:[
  ['Premier boosting','rank','CS Rating'],
  ['Competitive boosting','map','Map rank'],
  ['Online coaching','coaching','One-on-one session'],
  ['FACEIT coaching','faceit','One-on-one session'],
  ['Account leveling','leveling','Level 1 → 2']]}
};
function plannerUrl(key,service){
 const game=key==='val'?'valorant':'cs2';
 if(service==='leveling')return '/account-leveling?'+new URLSearchParams({game,from:'1',to:'2'});
 const path=service==='coaching'||service==='faceit'?'/coaching':'/configure';
 return path+'?'+new URLSearchParams({game,service});
}
/* private:start */
const reviews = [
 ["immortal-300","Nerf_Viego","8 February 2025","Ordered solo boost to Immortal III, 300rr. Boosters were very good. Very fast and cheap boost! Recommended","Discord message and match history",'Immortal 3 · 300 RR'],
 ["blixy-diamond","! Blixy†","25 August 2025","P1 to D1 , done in 3 days as they said , fast and trustable totally reccomend to buy from them","Discord message and match history",'Platinum 1 → Diamond 1'],
 ["blixy-plat","! Blixy†","20 August 2025","G3 to P2, the booster did everything in one day and he didnt lose a game. I got a fast asnwer everytime i asked something and i got updates every now and then on how the boost was going, totally recommend.","Discord message and match history",'Gold 3 → Platinum 2'],
 ["clark-gold","Clark Haywood","18 August 2025","S3 to G3 booster is Very Kind! For sure i will buy again the service next act!!!","Discord message and match history",'Silver 3 → Gold 3'],
 ["jolox-silver","Dm jolox67. Fuck dc","8 August 2025","Boost from bronze2 to sliver one was perfect fast legit cheap they were very nice to me! I will buy again in the future","Discord message and match history",'Bronze 2 → Silver 1'],
 ["kwan-plat","Kwan","5 August 2025","Boost from S3 > P1\nAmazing service 10/10 communicated with me the whole time and was always super respectful, would def use this service for anyone that is looking for one","Discord message and match history",'Silver 3 → Platinum 1'],
 ["tibo-aug","tibo7623","4 August 2025","boost from bronze 1 to silver 2 with double rankup it das very fast and he went out of his way to not get detected by the riot smurfing system","Discord message and match history",'Bronze 1 → Silver 2'],
 ["lavander-july","Lavander","30 July 2025","Another happy client boosted from Gold III to Diamond I! (Posted by me for anonymity.)","Discord message and match history",'Gold 3 → Diamond 1'],
 ["cannon-plat","Cannon","24 July 2025","Amazing boost helped me get to where I wanted very quick and helpful and also made it so my career looked legit","Discord message and match history"],
 ["lacks-asc","Lacks","23 July 2025","boost from d2 to asc3 really fast and they did a great job. Highly reccomend","Discord message and match history",'Diamond 2 → Ascendant 3'],
 ["deleted-july","Deleted User","9 July 2025","new season new boost as always top and under 2 days simply great guys","Discord message and match history"],
 ["tibo-june","tibo7623","20 June 2025","The boost was incredibly fast from Bronze 2 to Silver 3 and only took 2 days definitely recommend","Discord message and match history",'Bronze 2 → Silver 3'],
 ['bene','bene','9 May 2026','As always, everything went very well and you can trust them completely. Gold 3 to Plat 3 for small Money',undefined,'Gold 3 → Platinum 3'],
 ['quinn','quinn','16 November 2026','Thank you very much for this amazing opportunity to be part of very trust worthy if i had ti choose again i would choose them'],
 ['omar','OmarMissU','13 April 2026','Amazing like always'],
 ['seiki','seiki','16 April 2026','Always reliable! Thanks alot!'],
 ['equilibre-mar','Equilibre Chinois','13 March 2026','Fast & efficient like Michael Olise ⚡ ⚡ S1 to D3 for my alt in less than 2 days. Amazing, I recommend it!',undefined,'Silver 1 → Diamond 3'],
 ['seiki-jan','seiki','23 January 2026','My second time buying their service! Well done'],
 ['silver-nov','*','13 November 2025','thank you for getting me from iron 3-silver 2 in 2 days! responsive and fast!',undefined,'Iron 3 → Silver 2'],
 ['equilibre-nov','Equilibre Chinois','2 November 2025','5 placement games done✅, I recommend it','Discord message'],
 ['azuroo','azuroo2','4 October 2025','P1 To D1, beautiful, I really recommend it',undefined,'Platinum 1 → Diamond 1'],
 ['nedz','Nedz','21 September 2025','D2-a1 in under a day amazing service super friendly always get me updated would really recommend',undefined,'Diamond 2 → Ascendant 1'],
 ['gold-aug','Discord player','29 August 2025','very nice staff and quick boost for nice price!']
];
/* private:end */
/* full-app:start */
const faq=[
 ['Which payment methods do you accept?','Stripe shows the cards, wallets and bank payment options available for your order. You’ll see the total and currency before confirming payment.'],
 ['How do I get a price?','Choose a rank or level target, or build a coaching plan for an instant total. For a custom goal or deadline, share your goal and availability with the team in a Discord ticket before paying.'],
 ['What can I work on in coaching?','Choose Valorant or CS2 online coaching for individual feedback on positioning, mechanics, utility, or a specific match. For FACEIT games, select FACEIT coaching.'],
 ['How long will my order take?','Timing depends on your game, region and goal. If you have a deadline, ask the team for an estimate in a Discord ticket before paying. Include your current rank or level, target and availability.'],
 /* private:start */
 ['Where can I see player results?','Select a review to see the original Discord message, match history or both. Each screenshot is labeled. Verified order reviews are listed separately.'],
 /* private:end */
 ['Who can access my game account?','For Solo orders, you, your assigned booster and administrators can access the saved game login. Duo lets you play on your own account. Never send a password in a quote request.']
];
/* full-app:end */
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const escapeMarkup=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
/* private:start */
const avatar=id=>'<img alt="" loading="lazy" decoding="async" src="assets/avatar-'+escapeMarkup(id)+'.png">';
document.querySelector(".proofCount").textContent=reviews.length+" ClutchVela reviews";
const people=['immortal-300','blixy-diamond','quinn','clark-gold'].map(avatar).join('');
$$('.avatars').forEach(el=>el.innerHTML=people);
/* private:end */
const discordGlyph='<svg width="17" height="14" viewBox="0 0 24 18" aria-hidden="true"><path fill="currentColor" d="M5 2 9 1l.6 1.4a15 15 0 0 1 4.8 0L15 1l4 1c2.7 3.6 4 7.7 4 11.6a16 16 0 0 1-5.8 3l-1.3-2 2-1.1-.5-.4a14.5 14.5 0 0 1-10.8 0l-.5.4 2 1.1-1.3 2a16 16 0 0 1-5.8-3C1 9.7 2.3 5.6 5 2Z"/><g fill="#12131a"><ellipse cx="8.5" cy="9.3" rx="1.5" ry="1.9"/><ellipse cx="15.5" cy="9.3" rx="1.5" ry="1.9"/></g></svg>';
/* private:start */
function reviewCard([id,name,date,quote,,result]){
 return '<button class="rvCard" data-review="'+escapeMarkup(id)+'"><span class="rvResult">'+escapeMarkup(result||'Discord feedback')+'</span><span class="rvQuote">“'+escapeMarkup(quote)+'”</span><span class="rvBy">'+avatar(id)+'<span><b>'+escapeMarkup(name)+'</b><time>'+escapeMarkup(date)+'</time></span>'+discordGlyph+'</span></button>';
}
const rail=$('.rvRail'),library=$('#all-reviews'),openReviews=$('.rvAll');
const track=document.createElement('div'),group=document.createElement('div');
track.className='rvTrack';
group.className='rvGroup';
group.innerHTML=reviews.map(reviewCard).join('');
// The second copy fills the seam without adding another set of keyboard stops.
const copy=group.cloneNode(true);
copy.setAttribute('aria-hidden','true');
copy.querySelectorAll('button').forEach(button=>button.tabIndex=-1);
track.append(group,copy);
rail.append(track);

const reviewMotion=matchMedia('(prefers-reduced-motion: reduce)');
const loopDuration=100000;
const reviewLoop=track.animate(
 [{transform:'translateX(0)'},{transform:'translateX(-50%)'}],
 {duration:loopDuration,iterations:Infinity,easing:'linear'}
);
// Preserve the current card when switching between the loop and native scrolling.
let touchingReviews=false,reviewIdleTimer;
function pauseReviews(){
 clearTimeout(reviewIdleTimer);
 if(reviewLoop.playState!=='running')return;
 const width=group.getBoundingClientRect().width;
 const offset=reviewLoop.currentTime%loopDuration/loopDuration*width;
 reviewLoop.pause();
 reviewLoop.currentTime=0;
 rail.scrollLeft=offset;
}
function resumeReviews(){
 clearTimeout(reviewIdleTimer);
 if(reviewMotion.matches||touchingReviews||rail.querySelector(':focus-visible')||$('dialog[open] .reviewDetail'))return;
 const width=group.getBoundingClientRect().width;
 if(!width||reviewLoop.playState==='running')return;
 reviewLoop.currentTime=(rail.scrollLeft%width)/width*loopDuration;
 rail.scrollLeft=0;
 reviewLoop.play();
}
function resumeWhenIdle(){
 clearTimeout(reviewIdleTimer);
 reviewIdleTimer=setTimeout(resumeReviews,1000);
}
if(reviewMotion.matches)pauseReviews();
reviewMotion.addEventListener('change',()=>reviewMotion.matches?pauseReviews():resumeReviews());
rail.addEventListener('touchstart',()=>{touchingReviews=true;pauseReviews()},{passive:true});
function finishTouch(){touchingReviews=false;resumeWhenIdle()}
rail.addEventListener('touchend',finishTouch);
rail.addEventListener('touchcancel',finishTouch);
rail.addEventListener('wheel',event=>{
 if(event.deltaX||event.shiftKey){pauseReviews();resumeWhenIdle()}
},{passive:true});
rail.addEventListener('scroll',()=>{
 if(!touchingReviews&&reviewLoop.playState==='paused')resumeWhenIdle();
},{passive:true});
rail.addEventListener('focusout',resumeWhenIdle);
rail.addEventListener('focusin',event=>{
 if(!event.target.matches(':focus-visible'))return;
 pauseReviews();
 const item=event.target.getBoundingClientRect();
 const bounds=rail.getBoundingClientRect();
 if(item.left<bounds.left+3||item.right>bounds.right-3){
  rail.scrollBy({left:item.left-bounds.left-4,behavior:'instant'});
 }
});
function renderLibrary(){
 const grid=$('.rvGrid');
 if(grid.childElementCount)return;
 grid.innerHTML=reviews.map(reviewCard).join('');
 const featured=grid.querySelector('[data-review="immortal-300"]');
 if(featured){
  const photo=new Image();
  photo.loading='lazy';
  photo.src='assets/review-immortal-300.png';
  photo.alt='Immortal III · 300 RR — original Discord message';
  photo.style.cssText='display:block;width:100%;height:auto;border-radius:8px';
  featured.querySelector('.rvQuote').before(photo);
 }
 $('#reviewCount').textContent=reviews.length+' reviews.';
}
let galleryMotion;
function toggleLibrary(open){
 const startHeight=library.getBoundingClientRect().height;
 const startOpacity=library.hidden?0:Number(getComputedStyle(library).opacity);
 galleryMotion?.cancel();
 if(open && library.hidden)renderLibrary();
 library.hidden=false;
 library.inert=!open;
 openReviews.setAttribute('aria-expanded',String(open));
 openReviews.querySelector('.rvLabel').textContent=open?'Hide reviews':'Show all reviews';
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const endHeight=open?library.scrollHeight:0;
 const transition=library.animate([
  {height:startHeight+'px',opacity:startOpacity},
  {height:endHeight+'px',opacity:open?1:0}
 ],{duration:reduced?0:240,easing:'cubic-bezier(.22,.75,.22,1)',fill:'both'});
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
/* private:end */
$('#questions').innerHTML=faq.map(([q,a])=>'<details><summary>'+q+'<svg class="cv-icon cv-icon-chevron" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><use href="/clutch-icons.svg#chevron"/></svg></summary><p>'+a+'</p></details>').join('');
const serviceGlyph=(key,index)=>{const type=games[key].services[index][1],name=type==='leveling'?'progress':type;return `<svg class="cv-icon cv-icon-${name}" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${name==='faceit'?'<path d="m12 3 8 5v8l-8 5-8-5V8Z" fill="currentColor" fill-opacity=".16"/><path d="m8 14 4-5 4 5m-8 3h8"/>':'<use href="/clutch-icons.svg#'+name+'"/>'}</svg>`};
function gameContext(key){
 return '<span class="gameContext"> · '+games[key].title+'</span>';
}
function serviceLink(key,index){
 const [name,service,hint]=games[key].services[index];
 const coaching=service==='coaching'||service==='faceit';
 return '<a class="service" id="service-'+key+'-'+index+'" data-service="'+key+'-'+index+'" href="'+plannerUrl(key,service)+'">'+
  '<span class="serviceLabel">'+serviceGlyph(key,index)+'<span>'+name+'<small class="serviceExample">'+hint+'</small>'+gameContext(key)+'</span></span>'+
  '<span class="serviceCost"><span class="servicePrice">Loading…</span><small>'+(coaching?'1-on-1':'EU Solo')+'</small></span>'+
  '<svg class="cv-icon cv-icon-chevron" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><use href="/clutch-icons.svg#chevron"/></svg></a>';
}
$('#catalog').innerHTML=Object.entries(games).map(([key,g])=>
 '<article class="gameCard" data-card="'+key+'"><div class="gameArt" style="background-image:linear-gradient(0deg,color-mix(in srgb,var(--cv-surface) 86%,transparent),transparent 90%),url(assets/'+g.art+')"><h3>'+g.title.toUpperCase()+'</h3></div>'+
 g.services.map((_,i)=>serviceLink(key,i)).join('')+
 (key==='val'?'<a class="gameCardHighlight" id="ironSilver" href="/bundles/iron-silver"><span class="climbRoute"><strong>Iron I → Silver I</strong></span><span class="climbRate"><small>View bundle</small></span><svg class="cv-icon cv-icon-arrow" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use class="cv-arrow-shaft" href="/clutch-icons.svg#arrow-shaft"/><use class="cv-arrow-head" href="/clutch-icons.svg#arrow-head"/></svg></a>':'')+'</article>').join('');
// Progressive enhancement: content stays visible without JS/observer/motion support.
const cardMotion=matchMedia('(prefers-reduced-motion: reduce)');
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
const revealTargets=$$('#catalog .gameCard,#services .orderGuide,#why h2,#why .proofCards>article,.communityIntro,.dcPreview,#reviews>.overline,#reviews .rvHead,#reviews .rvRail,#faq>.center,#questions>details,#ready .orbitCopy,.footerIntro,.footerCol,.footerBase');
// Animate this disclosure only; preserve the native summary keyboard behavior.
const orderGuide=$('.orderGuide'),orderPanel=orderGuide.querySelector('.orderGuidePanel'),orderSummary=orderGuide.querySelector('summary');
let orderExpanded=orderGuide.open,orderTransition=null,guideChoice=history.state?.cvGuideChoice;
orderPanel.inert=!orderExpanded;
orderSummary.addEventListener('click',event=>{
 event.preventDefault();
 const opacity=orderGuide.open?getComputedStyle(orderPanel).opacity:0;
 orderTransition?.cancel();orderExpanded=!orderExpanded;guideChoice=orderExpanded;saveHomeState();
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
$('.serviceChoices').innerHTML=Object.entries(games).map(([key,game])=>{
 const links=game.services.map(([name,service,hint],index)=>{
  const detail=key==='cs'&&(service==='map'||service==='rank')?' · '+hint:'';
  return '<a href="'+plannerUrl(key,service)+'" data-service="'+key+'-'+index+'">'+serviceGlyph(key,index)+'<span>'+name+detail+gameContext(key)+'</span></a>';
 }).join('');
 const footer=$('[data-footer="'+key+'"]');
 footer.insertAdjacentHTML('beforeend',game.services.map(([name,service],index)=>
  '<a href="'+plannerUrl(key,service)+'" id="footer-'+key+'-'+index+'" data-service="'+key+'-'+index+'">'+name+gameContext(key)+'</a>'
 ).join(''));
 return '<div data-theme="'+key+'" role="group" aria-label="'+game.title+'"><strong><img src="assets/'+game.art+'" alt="">'+game.title+'</strong>'+links+'</div>';
}).join('');
serviceDrop.querySelectorAll('a,button').forEach((row,index)=>row.style.setProperty('--service-order',String(index)));
serviceDrop.addEventListener('focusin',event=>{
 event.target.getAnimations?.().forEach(animation=>{
  if(animation.animationName==='service-row-in')animation.finish();
 });
});
function setServiceMenu(open){
 serviceDrop.hidden=!open;
 serviceTrigger.setAttribute('aria-expanded',String(open));
}
serviceTrigger.onclick=()=>setServiceMenu(serviceDrop.hidden);
document.addEventListener('click',event=>{
 if(!event.target.closest('.serviceNav'))setServiceMenu(false);
});
document.addEventListener('focusin',event=>{
 if(!event.target.closest('.serviceNav'))setServiceMenu(false);
 if(!event.target.closest('.navlinks,.menu')&&$('.navlinks').classList.contains('open'))closeMobileNav();
});
serviceTrigger.closest('.serviceNav').addEventListener('keydown',event=>{
 if(event.key==='Escape'&&!serviceDrop.hidden){setServiceMenu(false);serviceTrigger.focus();event.stopPropagation()}
});
let selectedGame;
function saveHomeState(){
 history.replaceState({...history.state,cvGame:selectedGame,cvPaused:userPaused,cvGuide:orderExpanded,cvGuideChoice:guideChoice},'');
}
function filter(key,animate=true,guide){
 if(!Object.hasOwn(games,key))key='all';
 if(selectedGame===key&&guide===undefined)return;
 selectedGame=key;
 const single=key!=='all';
 selectGame(single?key:'val');
 $$('[data-game]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.game===(single?key:'val'))));
 $$('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===key)));
 const gameName=key==='cs'?'CS2':'Valorant';
 $('#serviceHeading').firstChild.nodeValue=single?gameName+' prices':'Services & prices';
 const label=single?'View '+gameName+' prices':'View services & prices';
 $('.heroCopy .red').textContent=label;
 $('.orbitCopy .red').textContent=single?label:'Browse services';
 $('.serviceLayout').classList.toggle('single',single);
 orderTransition?.cancel();
 orderTransition=null;
 orderGuide.open=orderExpanded=guide??guideChoice??single;
 orderGuide.dataset.expanded=String(orderExpanded);
 orderPanel.inert=!orderExpanded;
 $$('[data-card]').forEach(card=>{
  const wasHidden=card.hidden;
  card.hidden=single&&card.dataset.card!==key;
  if(!animate||card.hidden)return;
  // Keep the current prices readable during comparison. Reserve the full entrance for first sight.
  revealNow(card);
  if(wasHidden&&!cardMotion.matches)card.animate?.([{opacity:.7,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:190,easing:'ease-out'});
 });
 saveHomeState();
}
$$('[data-filter]').forEach(b=>b.onclick=()=>filter(b.dataset.filter));
$$('[data-game]').forEach(b=>b.onclick=()=>filter(b.dataset.game));
// A planner's game belongs to its URL. Only explicit filters change this history entry.
window.addEventListener('popstate',event=>{
 if(!event.state?.cvGame)return;
 guideChoice=event.state.cvGuideChoice;
 filter(event.state.cvGame,false,event.state.cvGuide);
 if(event.state.cvOrigin){
  const origin=document.getElementById(event.state.cvOrigin);
  origin?.focus({preventScroll:true});
 }
});
$$('a[href="#services"]').forEach(link=>link.addEventListener('click',event=>{
 if(location.hash==='#services'||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
 const origin=link.id||($('.menu').offsetHeight?'mobileMenu':'servicesMenu');
 history.replaceState({...history.state,cvOrigin:origin},'');
}));
window.addEventListener('hashchange',saveHomeState);
orderGuide.addEventListener('toggle',saveHomeState);
window.addEventListener('pagehide',()=>{
 const active=document.activeElement;
 const focus=active.closest('header')?'homeMenu':active.id;
 history.replaceState({...history.state,cvGuide:orderExpanded,cvReturn:{y:scrollY,focus}},'');
});
function restoreHome(){
 const {cvReturn,...state}=history.state||{};
 if(!cvReturn)return;
 history.replaceState(state,'');
 let target=document.getElementById(cvReturn.focus);
 if(cvReturn.focus==='homeMenu')target=$('.menu').offsetHeight?$('.menu'):serviceTrigger;
 target?.focus({preventScroll:true});
 window.scrollTo({top:cvReturn.y,behavior:'instant'});
}
window.addEventListener('pageshow',event=>{if(event.persisted)restoreHome()});
const video=$('video'), motion=$('.motion');
video.loop=true;
video.preload='none';
let clipTimer, heroVisible=true, userPaused=history.state?.cvPaused===true, clipReady=false;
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
 video.poster='assets/'+games[key].art;
 video.pause();video.removeAttribute('src');video.load();video.hidden=true;motion.hidden=true;
 clearTimeout(clipTimer);clipReady=false;
 if(config.clips[key]){motion.hidden=false;motion.textContent='Play clip';clipTimer=setTimeout(()=>{clipReady=true;playHero()},1400);}
}
function syncPlayback(){
 motion.textContent=video.paused?'Play clip':'Pause clip';
 motion.classList.toggle('isPlaying',!video.paused);
}
video.onplaying=video.onpause=syncPlayback;
video.onerror=()=>{video.hidden=true;motion.hidden=true};motion.onclick=()=>{userPaused=!video.paused;saveHomeState();if(video.paused)playHero(true);else video.pause();};
new IntersectionObserver(entries=>{heroVisible=entries[0].isIntersecting;if(!heroVisible)video.pause();else if(clipReady)playHero();},{threshold:.08}).observe($('.hero'));
document.addEventListener('visibilitychange',()=>{if(document.hidden)video.pause();else if(clipReady)playHero();});
cardMotion.addEventListener('change',()=>{if(cardMotion.matches)video.pause();else if(clipReady)playHero()});
filter(history.state?.cvGame,false,history.state?.cvGuide);
$$('[data-filter],[data-game],.menu,.serviceTrigger,.launcher').forEach(button=>{button.disabled=false});
if(history.state?.cvReturn)restoreHome();
const dialog=$('dialog');
/* private:start */
rail.addEventListener('click',event=>{if(event.target.closest('[data-review]'))pauseReviews()});
dialog.addEventListener('close',resumeReviews);
/* private:end */
function show(html){
 const content=$('#dialogBody');
 content.innerHTML=html;
 dialog.setAttribute('aria-label',content.querySelector('h3')?.textContent||'Discord server preview');
 if(!dialog.open)dialog.showModal();
 dialog.scrollTop=0;
}
$('.close').onclick=()=>dialog.close();
dialog.addEventListener('click',event=>{
 if(event.target!==dialog)return;
 const bounds=dialog.getBoundingClientRect();
 if(event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom)dialog.close();
});
/* private:start */
document.addEventListener('click',event=>{const b=event.target.closest('[data-review]');
 if(!b)return;
 const [id,name,date,quote,kind='Match history',result]=reviews.find(r=>r[0]===b.dataset.review);
 const src='assets/review-'+escapeMarkup(id)+'.png';
 show('<div class="reviewDetail"><small>'+escapeMarkup(kind)+'</small><h3>'+escapeMarkup(name)+'</h3>'+
  '<time>'+escapeMarkup(date)+'</time><p>“'+escapeMarkup(quote)+'”</p>'+
  (result?'<b>'+escapeMarkup(result)+'</b>':'')+
  '<div class="imageTools"><button type="button" aria-pressed="false">Zoom in</button><a href="'+src+'" target="_blank" rel="noopener">Open full size</a></div>'+
  '<div class="reviewImage" tabindex="0" role="region" aria-label="Original screenshot"><img src="'+src+'" alt="'+escapeMarkup(name)+' '+escapeMarkup(kind)+'"></div></div>');
 const zoom=document.querySelector('.imageTools button');
 zoom.onclick=()=>{
  const image=document.querySelector('.reviewImage');
  const enlarged=image.classList.toggle('zoomed');
  zoom.setAttribute('aria-pressed',String(enlarged));
  zoom.textContent=enlarged?'Fit image':'Zoom in';
  image.scrollTo(0,0);
 };
});
/* private:end */
const requestedService=new URLSearchParams(location.search).get('request');
const requestedLink=requestedService&&document.getElementById('service-'+requestedService);
if(requestedLink?.matches('a.service'))location.replace(requestedLink.href);
/* private:start */
const orbitGroups=[
 ['bene','clark-gold','omar','kwan-plat','silver-nov','blixy-diamond','equilibre-mar','jolox-silver','gold-aug'],
 ['quinn','azuroo','lacks-asc','seiki','nedz']
];
document.querySelectorAll('.orbit').forEach((ring,index)=>{
 ring.setAttribute('aria-hidden','true');
 const members=orbitGroups[index];
 members.forEach((member,position)=>{
  const angle=2*Math.PI*(position/members.length+(index?0.12:0.03));
  const icon=document.createElement('span');
  icon.className='orbitAvatar';
  icon.style.backgroundImage='url("assets/avatar-'+member+'.png")';
  icon.style.left=(50+50*Math.cos(angle))+'%';
  icon.style.top=(50+50*Math.sin(angle))+'%';
  ring.append(icon);
 });
});
/* private:end */
function closeMobileNav(){setServiceMenu(false);$('.navlinks').classList.remove('open');$('.menu').setAttribute('aria-expanded','false')}
$('.menu').onclick=()=>{
 if($('.navlinks').classList.contains('open')){closeMobileNav();return}
/* full-app:start */
 if(!$('.chat').hidden)toggleChat(false);
/* full-app:end */
 $('.navlinks').classList.add('open');$('.menu').setAttribute('aria-expanded','true');serviceTrigger.focus();
};
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&$('.navlinks').classList.contains('open')){closeMobileNav();$('.menu').focus()}
});
document.addEventListener('click',event=>{
 if(!event.target.closest('.menu,.navlinks')&&$('.navlinks').classList.contains('open'))closeMobileNav();
});
$$('.navlinks a').forEach(a=>a.onclick=event=>{
 if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
 if(a.classList.contains('allServices'))filter('all');
 if(a.closest('#serviceDrop'))($('.menu').offsetHeight?$('.menu'):serviceTrigger).focus({preventScroll:true});
 closeMobileNav();
});
/* full-app:start */
const compactChat=matchMedia('(max-width:1300px)');
function placeLauncher(){
 const launcher=$('.launcher');
 const next=compactChat.matches?$('.menu'):$('.chat');
 if(launcher.nextElementSibling!==next)next.before(launcher);
}
placeLauncher();
compactChat.addEventListener('change',placeLauncher);
matchMedia('(max-width:1060px)').addEventListener('change',closeMobileNav);
function toggleChat(open){if(open)closeMobileNav();$('.launcher').setAttribute('aria-label',open?'Close service assistant':'Open service assistant');$('.chat').hidden=!open;$('.launcher').setAttribute('aria-expanded',String(open));if(open)$('.chat input').focus();else $('.launcher').focus()}
$('.launcher').onclick=()=>toggleChat($('.chat').hidden);$('.chatHead button').onclick=()=>toggleChat(false);
function reply(q){if(/valoran|valorant/i.test(q))return 'Choose Valorant in the calculator for rank, placement or win boosting. For account leveling, select your levels for an instant price. Choose a coaching package to see its price.';if(/cs2|counter.?strike|cese/i.test(q))return 'CS2 offers Premier rating boosts, Competitive per-map ranks, Wingman and wins. Choose your service in the calculator. Select your profile levels for a leveling price. Build an online or FACEIT coaching plan.';if(/pay|crypto|mastercard|apple|visa/i.test(q))return faq[0][1];if(/price|cost|order|buy|quote/i.test(q))return faq[1][1];if(/time|long|fast|schedule/i.test(q))return faq[3][1];if(/discord|join|invite/i.test(q))return discordNote;if(/review|feedback/i.test(q))return faq[4][1];if(/coach|faceit/i.test(q))return faq[2][1];if(/valoran|level|cs2|premier|competitive|rank|boost/i.test(q))return 'Valorant offers rank boosting, account leveling, and online coaching. CS2 offers Premier and Competitive boosting, online coaching, and FACEIT coaching. Choose a rank or level to see your price, or choose a coaching plan.';return 'I can answer questions about services, payment methods, Discord, and order requests. For an individual quote or order update, speak to the team in your Discord ticket.'}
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

/* full-app:end */
const inlineDiscord=$('.dcCanvas');
$('.dcExpand').onclick=()=>{
 const parent=inlineDiscord.parentElement;
 inlineDiscord.style.removeProperty('transform');
 show('<div class="dcWide"></div>');$('.dcWide').append(inlineDiscord);
 dialog.addEventListener('close',()=>parent.prepend(inlineDiscord),{once:true});
};
const previewMotion=matchMedia('(prefers-reduced-motion: reduce)'),previewPointer=matchMedia('(hover: hover) and (pointer: fine)');
window.addEventListener('pagehide',resetPreview);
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


/* private:start */
const feedbackAuthors=new Map(reviews.map(([id,name])=>[name,id]));
// Reuse the original Discord evidence and its existing zoom dialog.
const highlight=reviews.find(([id])=>id==='immortal-300');
if(highlight){
 const [id,name,date,quote,,result]=highlight;
 const proof=$('.player-proof');
 proof.querySelector('h3').textContent=result;
 proof.querySelector('small').textContent='Discord · '+name+' · '+date;
 proof.querySelector('.proofData').innerHTML='<button type="button" class="proof-original" data-review="'+escapeMarkup(id)+'">'+
  '<img src="assets/review-'+escapeMarkup(id)+'.png" loading="lazy" alt="'+escapeMarkup(quote)+'">'+
  '<span>Enlarge original</span></button>';
 proof.querySelector('a').textContent='Read all '+reviews.length+' reviews';
}
$('.joinFaces').innerHTML=[...feedbackAuthors.values()].slice(0,5).map(avatar).join('');
/* private:end */

$$('[data-discord-icon]').forEach(icon=>icon.innerHTML=discordGlyph);
/* full-app:start */
$('.footerMethods').append($('.cardMarks').cloneNode(true));
/* full-app:end */
