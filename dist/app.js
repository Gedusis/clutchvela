'use strict';
const config = { discordInvite: document.body.dataset.discordInvite || '', clips: { val: 'assets/valorant.mp4', cs: 'assets/cs2.mp4' } };
const games = {
 val: {title:'Valorant', art:'valorant.webp', services:[
 ['Rank boosting','Set your current rank and the division you want to reach.','Current rank and target rank'],
 ['Account leveling','Set your current and target levels for an instant price.','Current account level and target level'],
 ['Online coaching','Work one-on-one on aim, positioning, utility, and round decisions.','Current rank and coaching focus']]},
 cs: {title:'Counter-Strike 2', art:'cs2.webp', services:[
 ['Premier boosting','Plan a climb toward your target CS Rating.','Current CS Rating and target rating'],
 ['Competitive boosting','Choose a map and the Competitive rank you want to reach.','Map, current rank, and target rank'],
 ['Online coaching','Review your decisions, utility usage, and mechanics with a coach.','Current rank and coaching focus'],
 ['FACEIT coaching','Work on map control, trading, and communication for FACEIT matches.','FACEIT level and coaching focus'],
 ['Account leveling','Choose your profile levels and see the total before checkout.','Current profile level and target level']]}
};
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
const faq=[
 ['Which payment methods do you accept?','Pay by card through Stripe. You’ll see the total before confirming payment.'],
 ['How do I get a price?','Choose a rank or level target, or build a coaching plan for an instant total. For a custom coaching or leveling request, choose Request a personal quote under Services. Send your goal and availability so the team can confirm a price and schedule.'],
 ['What can I work on in coaching?','Choose Valorant or CS2 online coaching for individual feedback on positioning, mechanics, utility, or a specific match. For FACEIT games, select FACEIT coaching.'],
 ['How long will my order take?','Timing depends on your game, region and goal. If you have a deadline, ask the team for an estimate in a Discord ticket before paying. Include your current rank or level, target and availability.'],
 ['Where can I see player results?','Select a review to see the original Discord message, match history or both. Each screenshot is labeled. Verified order reviews are listed separately.'],
 ['Who can access my game account?','For Solo orders, your game login is encrypted at rest and available only to your assigned booster for the order. Duo lets you play on your own account. Never send a password in a quote request.']
];
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const escapeMarkup=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
const avatar=id=>'<img alt="" loading="lazy" decoding="async" src="assets/avatar-'+escapeMarkup(id)+'.png">';
document.querySelector(".proofCount").textContent=reviews.length+" Discord reviews";
const people=['immortal-300','blixy-diamond','quinn','clark-gold'].map(avatar).join('');
$$('.avatars').forEach(el=>el.innerHTML=people);
const discordGlyph='<svg width="17" height="14" viewBox="0 0 24 18" aria-hidden="true"><path fill="currentColor" d="M5 2 9 1l.6 1.4a15 15 0 0 1 4.8 0L15 1l4 1c2.7 3.6 4 7.7 4 11.6a16 16 0 0 1-5.8 3l-1.3-2 2-1.1-.5-.4a14.5 14.5 0 0 1-10.8 0l-.5.4 2 1.1-1.3 2a16 16 0 0 1-5.8-3C1 9.7 2.3 5.6 5 2Z"/><g fill="#12131a"><ellipse cx="8.5" cy="9.3" rx="1.5" ry="1.9"/><ellipse cx="15.5" cy="9.3" rx="1.5" ry="1.9"/></g></svg>';
function reviewCard([id,name,date,quote,,result]){
 return '<button class="rvCard" data-review="'+escapeMarkup(id)+'"><span class="rvResult">'+escapeMarkup(result||'Discord feedback')+'</span><span class="rvQuote">“'+escapeMarkup(quote)+'”</span><span class="rvBy">'+avatar(id)+'<span><b>'+escapeMarkup(name)+'</b><time>'+escapeMarkup(date)+'</time></span>'+discordGlyph+'</span></button>';
}
const rail=$('.rvRail'),library=$('#all-reviews'),openReviews=$('.rvAll');
$('.reviewSource').textContent=reviews.length+' Discord reviews. Select one to see the screenshot.';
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

const [previousReviews,reviewPlayback,nextReviews]=$$('.rvControls button');
const reviewMotion=matchMedia('(prefers-reduced-motion: reduce)');
const loopDuration=100000;
const reviewLoop=track.animate(
 [{transform:'translateX(0)'},{transform:'translateX(-50%)'}],
 {duration:loopDuration,iterations:Infinity,easing:'linear'}
);
reviewLoop.pause();
// Transfer the current position between the seamless animation and native swipe scrolling.
function playReviews(play){
 const width=group.getBoundingClientRect().width;
 if(play&&width){
  reviewLoop.currentTime=(rail.scrollLeft%width)/width*loopDuration;
  rail.scrollLeft=0;
  reviewLoop.play();
 }else if(reviewLoop.playState==='running'){
  const offset=reviewLoop.currentTime%loopDuration/loopDuration*width;
  reviewLoop.pause();
  reviewLoop.currentTime=0;
  rail.scrollLeft=offset;
 }
 const running=reviewLoop.playState==='running';
 reviewPlayback.dataset.playing=String(running);
 reviewPlayback.title=running?'Pause reviews':'Play reviews';
 reviewPlayback.setAttribute('aria-label',reviewPlayback.title);
}
function pauseReviews(){playReviews(false)}
reviewPlayback.onclick=()=>playReviews(reviewLoop.playState!=='running');
reviewMotion.addEventListener('change',()=>{if(reviewMotion.matches)pauseReviews()});
// A vertical swipe through the page should leave the slideshow running.
let touchStart;
rail.addEventListener('touchstart',event=>{touchStart=event.touches[0]},{passive:true});
rail.addEventListener('touchmove',event=>{
 if(!touchStart)return;
 const dx=Math.abs(event.touches[0].clientX-touchStart.clientX);
 const dy=Math.abs(event.touches[0].clientY-touchStart.clientY);
 if(Math.max(dx,dy)<5)return;
 if(dx>dy)pauseReviews();
 touchStart=null;
},{passive:true});
rail.addEventListener('wheel',event=>{if(event.deltaX||event.shiftKey)pauseReviews()},{passive:true});
rail.addEventListener('focusin',event=>{
 if(!event.target.matches(':focus-visible'))return;
 pauseReviews();
 const item=event.target.getBoundingClientRect();
 const bounds=rail.getBoundingClientRect();
 if(item.left<bounds.left+3||item.right>bounds.right-3){
  rail.scrollBy({left:item.left-bounds.left-4,behavior:'instant'});
 }
});
function stepReviews(direction){
 pauseReviews();
 const step=group.getBoundingClientRect().width/reviews.length;
 const index=Math.round(rail.scrollLeft/step);
 const target=(index+direction+reviews.length)%reviews.length;
 rail.scrollTo({left:step*target,behavior:reviewMotion.matches||Math.abs(index-target)>1?'instant':'smooth'});
}
previousReviews.onclick=()=>stepReviews(-1);
nextReviews.onclick=()=>stepReviews(1);
playReviews(!reviewMotion.matches);
const more=$('#rvMore');
function renderLibrary(limit){
 const grid=$('.rvGrid');
 grid.innerHTML=reviews.slice(0,limit).map(reviewCard).join('');
 const featured=grid.querySelector('[data-review="immortal-300"]');
 if(featured){
  const photo=new Image();
  photo.loading='lazy';
  photo.src='assets/review-immortal-300.png';
  photo.alt='Immortal III · 300 RR — original Discord message';
  photo.style.cssText='display:block;width:100%;height:auto;border-radius:8px';
  featured.querySelector('.rvQuote').before(photo);
 }
 $('#reviewCount').textContent=Math.min(limit,reviews.length)+' of '+reviews.length+' reviews.';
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
 openReviews.querySelector('.rvLabel').textContent=open?'Hide reviews':'Browse reviews';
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
$('#questions').innerHTML=faq.map(([q,a])=>'<details><summary>'+q+'<svg class="cv-icon cv-icon-chevron" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><use href="/clutch-icons.svg#chevron"/></svg></summary><p>'+a+'</p></details>').join('');
const serviceGlyph=(key,index)=>{const name=(key==='val'?['rank','progress','coaching']:['rank','map','coaching','faceit','progress'])[index]||'target';return `<svg class="cv-icon cv-icon-${name}" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${name==='faceit'?'<path d="m12 3 8 5v8l-8 5-8-5V8Z" fill="currentColor" fill-opacity=".16"/><path d="m8 14 4-5 4 5m-8 3h8"/>':'<use href="/clutch-icons.svg#'+name+'"/>'}</svg>`};
function serviceHint(key,index){
 const name=games[key].services[index][0];
 if(name==='Premier boosting')return 'CS Rating';
 if(name==='Competitive boosting')return 'Map rank';
 return name==='Account leveling'?'Existing account':'';
}
function serviceAction(name){
 return name.endsWith('coaching')?'Choose a plan':'Calculate price';
}
$('#catalog').innerHTML=Object.entries(games).map(([key,g])=>'<article class="gameCard" data-card="'+key+'"><div class="gameArt" style="background-image:linear-gradient(0deg,#101116dc,transparent 90%),url(assets/'+g.art+')"><h3>'+g.title.toUpperCase()+'</h3></div>'+g.services.map(([name],i)=>'<button class="service" data-service="'+key+'-'+i+'"><span class="serviceLabel">'+serviceGlyph(key,i)+'<span>'+name+(serviceHint(key,i)?'<small>'+serviceHint(key,i)+'</small>':'')+'</span></span><span class="serviceCost"><span class="servicePrice"></span><small>'+serviceAction(name)+'</small></span><svg class="cv-icon cv-icon-chevron" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><use href="/clutch-icons.svg#chevron"/></svg></button>').join('')+(key==='val'?'<a class="gameCardHighlight" href="/configure?game=valorant&amp;service=rank#calculator"><span><small>Featured service</small><b>Explore rank boosting</b></span><svg class="cv-icon cv-icon-arrow" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use class="cv-arrow-shaft" href="/clutch-icons.svg#arrow-shaft"/><use class="cv-arrow-head" href="/clutch-icons.svg#arrow-head"/></svg></a>':'')+'</article>').join('');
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
const revealTargets=$$('#catalog .gameCard,#services .orderGuide,#why .center,#why .proofCards>article,.communityIntro,.dcPreview,#reviews>.overline,#reviews .rvHead,#reviews .orderReviewsLink,#reviews .rvRail,#faq>.center,#questions>details,#ready .orbitCopy,.footerIntro,.footerCol,.footerBase');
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
$('.serviceChoices').innerHTML=Object.entries(games).map(([key,game])=>{
 const links=game.services.map(([name],index)=>{
  const hint=name==='Account leveling'?'':serviceHint(key,index);
  return '<button type="button" data-service="'+key+'-'+index+'">'+serviceGlyph(key,index)+'<span>'+name+(hint?' · '+hint:'')+'</span></button>';
 }).join('');
 const footer=$('[data-footer="'+key+'"]');
 footer.insertAdjacentHTML('beforeend',game.services.map(([name],index)=>
  '<button type="button" data-service="'+key+'-'+index+'">'+name+'</button>'
 ).join(''));
 return '<div role="group" aria-label="'+game.title+'"><strong><img src="assets/'+game.art+'" alt="">'+game.title+'</strong>'+links+'</div>';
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
 if(!event.target.closest('.serviceNav')||event.target.closest('#serviceDrop a,#serviceDrop button'))setServiceMenu(false);
});
document.addEventListener('focusin',event=>{
 if(!event.target.closest('.serviceNav'))setServiceMenu(false);
});
serviceTrigger.closest('.serviceNav').addEventListener('keydown',event=>{
 if(event.key==='Escape'&&!serviceDrop.hidden){setServiceMenu(false);serviceTrigger.focus();event.stopPropagation()}
});
serviceDrop.addEventListener('click',event=>{
 if(event.target.closest('.allServices'))filter('all');
 if(event.target.closest('button')){
  $('.navlinks').classList.remove('open');
  $('.menu').setAttribute('aria-expanded','false');
 }
});
let selectedGame;
function saveHomeState(){
 history.replaceState({...history.state,cvGame:selectedGame,cvPaused:userPaused},'');
}
function filter(key,animate=true){
 if(!Object.hasOwn(games,key))key='all';
 if(selectedGame===key)return;
 selectedGame=key;
 const single=key!=='all';
 selectGame(single?key:'val');
 $$('[data-game]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.game===key)));
 $$('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===key)));
 const label=single?'Explore '+(key==='cs'?'CS2':'Valorant')+' services':'Explore services';
 $('.heroCopy .red').textContent=label;
 $('.orbitCopy .red').textContent=single?label:'Browse services';
 $('.serviceLayout').classList.toggle('single',single);
 orderTransition?.cancel();
 orderTransition=null;
 orderGuide.open=orderExpanded=single;
 orderGuide.dataset.expanded=String(single);
 orderPanel.inert=!single;
 let stagger=0;
 $$('[data-card]').forEach(card=>{
  card.hidden=single&&card.dataset.card!==key;
  if(animate&&!card.hidden){seenGameCards.add(card);animateGameCard(card,stagger++*220)}
 });
 saveHomeState();
}
$$('[data-filter]').forEach(b=>b.onclick=()=>filter(b.dataset.filter));
$$('[data-game]').forEach(b=>b.onclick=()=>filter(b.dataset.game));
document.addEventListener('click',event=>{
 const choice=event.target.closest('[data-service],.gameCardHighlight');
 if(choice)filter(choice.dataset.service?.split('-')[0]||'val',false);
},true);
window.addEventListener('popstate',event=>{
 if(event.state?.cvGame)filter(event.state.cvGame,false);
});
window.addEventListener('hashchange',saveHomeState);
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
video.onplaying=()=>motion.textContent='Pause clip';video.onpause=()=>motion.textContent='Play clip';
video.onerror=()=>{video.hidden=true;motion.hidden=true};motion.onclick=()=>{userPaused=!video.paused;saveHomeState();if(video.paused)playHero(true);else video.pause();};
new IntersectionObserver(entries=>{heroVisible=entries[0].isIntersecting;if(!heroVisible)video.pause();else if(clipReady)playHero();},{threshold:.08}).observe($('.hero'));
document.addEventListener('visibilitychange',()=>{if(document.hidden)video.pause();else if(clipReady)playHero();});
cardMotion.addEventListener('change',()=>{if(cardMotion.matches)video.pause();else if(clipReady)playHero()});
filter(history.state?.cvGame,false);
const dialog=$('dialog');
function show(html){
 const content=$('#dialogBody');
 content.innerHTML=html;
 dialog.setAttribute('aria-label',content.querySelector('h3')?.textContent||'Discord server preview');
 if(!dialog.open)dialog.showModal();
 dialog.scrollTop=0;
}
$('.close').onclick=()=>dialog.close();
$('.quoteLink').onclick=()=>{
 const groups=Object.entries(games).filter(([key])=>selectedGame==='all'||selectedGame===key).map(([key,g])=>{
  const choices=g.services.map(([name],index)=>{
   if(!name.endsWith('coaching')&&name!=='Account leveling')return '';
   const query=new URLSearchParams({game:g.title,topic:name,source:'catalog'});
   return '<a data-quote="'+key+'" href="/request?'+escapeMarkup(query)+'">'+serviceGlyph(key,index)+name+'</a>';
  });
  return '<section><h4>'+g.title+'</h4>'+choices.join('')+'</section>';
 });
 show('<div class="quoteDialog"><h3>Request a personal quote</h3><p>Choose your service, then send your goal and availability. The team can confirm the price and timing before you pay.</p>'+groups.join('')+'</div>');
 dialog.querySelectorAll('[data-quote]').forEach(link=>link.onclick=()=>{filter(link.dataset.quote,false);dialog.close()});
};
dialog.addEventListener('click',event=>{
 if(event.target!==dialog)return;
 const bounds=dialog.getBoundingClientRect();
 if(event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom)dialog.close();
});
const discordNote=config.discordInvite?'Open the server and choose #ticket-for-order.':'The public invite is coming soon. Existing members can use #ticket-for-order in the server.';
function discord(){if(config.discordInvite){window.open(config.discordInvite,'_blank','noopener');return}show('<small>Community</small><h3>Discord server invite</h3><p>'+discordNote+'</p>')}
$('.discordAction').innerHTML=discordGlyph+'<span>Join server</span>'; $('.discordAction').onclick=discord;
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
$$('[data-service]').forEach(b=>b.onclick=()=>{const [key,index]=b.dataset.service.split('-'), g=games[key], [title,desc,prompt]=g.services[index];
 const catalogServices={'val-0':['valorant','rank'],'cs-0':['cs2','rank'],'cs-1':['cs2','map']};
 if(title==='Account leveling'){location.assign('/account-leveling?game='+(key==='val'?'valorant':'cs2'));return}
 if(title==='Online coaching'||title==='FACEIT coaching'){
  location.assign('/coaching?'+new URLSearchParams({game:key==='val'?'valorant':'cs2',service:title==='FACEIT coaching'?'faceit':'coaching'}));
  return
 }
 const selection=catalogServices[b.dataset.service];
 if(selection){location.assign('/configure?'+new URLSearchParams({game:selection[0],service:selection[1]}));return}
 selectGame(key);
 location.assign('/request?'+new URLSearchParams({game:g.title,topic:title}));
});
const requestedService=new URLSearchParams(location.search).get('request');
if (requestedService) [...document.querySelectorAll('#catalog [data-service]')].find(button=>button.dataset.service===requestedService)?.click();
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
function closeMobileNav(){setServiceMenu(false);$('.navlinks').classList.remove('open');$('.menu').setAttribute('aria-expanded','false')}
$('.menu').onclick=()=>{
 if($('.navlinks').classList.contains('open')){closeMobileNav();return}
 if(!$('.chat').hidden)toggleChat(false);
 $('.navlinks').classList.add('open');$('.menu').setAttribute('aria-expanded','true');serviceTrigger.focus();
};
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&$('.navlinks').classList.contains('open')){closeMobileNav();$('.menu').focus()}
});
document.addEventListener('click',event=>{
 if(!event.target.closest('.menu,.navlinks')&&$('.navlinks').classList.contains('open'))closeMobileNav();
});
$$('.navlinks a').forEach(a=>a.onclick=()=>{$('.navlinks').classList.remove('open');$('.menu').setAttribute('aria-expanded','false')});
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


const feedbackAuthors=new Map(reviews.map(([id,name])=>[name,id]));
$('.communityStack').innerHTML=[...feedbackAuthors.values()].map(avatar).join('');
$('#feedbackTotal').textContent=reviews.length;
$('.joinFaces').innerHTML=[...feedbackAuthors.values()].slice(0,5).map(avatar).join('');

$$('[data-discord-icon]').forEach(icon=>icon.innerHTML=discordGlyph);
$('.footerMethods').append($('.cardMarks').cloneNode(true));
