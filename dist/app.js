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
const avatar=id=>'<img alt="" loading="lazy" decoding="async" width="32" height="32" src="assets/avatar-'+id+'.png">';
document.querySelector(".proofCount").textContent=reviews.length+" Discord reviews";
const people=['immortal-300','blixy-diamond','quinn','clark-gold'].map(avatar).join('');
$$('.avatars').forEach(el=>el.innerHTML=people);
const discordGlyph='<svg width="17" height="14" viewBox="0 0 24 18" aria-hidden="true"><path fill="currentColor" d="M5 2 9 1l.6 1.4a15 15 0 0 1 4.8 0L15 1l4 1c2.7 3.6 4 7.7 4 11.6a16 16 0 0 1-5.8 3l-1.3-2 2-1.1-.5-.4a14.5 14.5 0 0 1-10.8 0l-.5.4 2 1.1-1.3 2a16 16 0 0 1-5.8-3C1 9.7 2.3 5.6 5 2Z"/><g fill="#12131a"><ellipse cx="8.5" cy="9.3" rx="1.5" ry="1.9"/><ellipse cx="15.5" cy="9.3" rx="1.5" ry="1.9"/></g></svg>';
const reviewResults={'immortal-300':'Immortal III · 300 RR','blixy-diamond':'Platinum 1 → Diamond 1','blixy-plat':'Gold 3 → Platinum 2','clark-gold':'Silver 3 → Gold 3','jolox-silver':'Bronze 2 → Silver 1','kwan-plat':'Silver 3 → Platinum 1','lavander-july':'Gold 3 → Diamond 1','lacks-asc':'Diamond 2 → Ascendant 3','tibo-june':'Bronze 2 → Silver 3','bene':'Gold 3 → Platinum 3','equilibre-mar':'Silver 1 → Diamond 3','silver-nov':'Iron 3 → Silver 2','azuroo':'Platinum 1 → Diamond 1','nedz':'Diamond 2 → Ascendant 1'};
function reviewCard([id,name,date,quote]){
 return '<button class="rvCard" data-review="'+id+'"><span class="reviewTag">'+(reviewResults[id]?'Valorant · Rank boost':'Discord feedback')+'</span>'+(reviewResults[id]?'<span class="reviewResult">'+reviewResults[id]+'</span>':'')+'<span class="rvQuote">“'+quote+'”</span><span class="rvBy">'+avatar(id)+'<span><b>'+name+'</b><time>'+date+'</time></span>'+discordGlyph+'</span></button>';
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
  photo.loading='lazy';photo.decoding='async';photo.style.cssText='display:block;width:100%;height:auto;border-radius:8px';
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
$('#questions').innerHTML=faq.map(([q,a])=>'<details><summary>'+q+'</summary><p>'+a+'</p></details>').join('');
$('#catalog').innerHTML=Object.entries(games).map(([key,g])=>'<article class="gameCard" data-card="'+key+'"><div class="gameArt" style="background-image:linear-gradient(0deg,#101116dc,transparent 90%),url(assets/'+g.art+')"><h3>'+g.title.toUpperCase()+'</h3></div><div class="serviceList">'+g.services.map(([name,desc],i)=>'<details class="serviceDetail"><summary class="service">'+name+'<span aria-hidden="true">＋</span></summary><div class="accordionBody"><p>'+desc+'</p><button class="serviceCta" data-service="'+key+'-'+i+'">'+(/boosting/i.test(name)?'Build your boost':'Prepare a request')+' <span aria-hidden="true">↗</span></button></div></details>').join('')+'</div><div class="gameCardFooter"><span class="cardEyebrow">YOUR NEXT STEP</span><p>'+ (key==='val'?'Choose your rank goal or work on one clear coaching focus.':'Pick your mode, map or coaching focus. Build a plan that fits.')+'</p><a href="/request?'+new URLSearchParams({game:g.title,topic:'Order question'})+'">Help me choose <span aria-hidden="true">↗</span></a></div></article>').join('');
// Progressive enhancement: content stays visible without JS/observer/motion support.
const cardMotion=matchMedia('(prefers-reduced-motion: reduce)');
const seenGameCards=new WeakSet();
function animateGameCard(card,delay=0){
 card.classList.remove('scrollRevealPending');
 if(cardMotion.matches||typeof card.animate!=='function')return;
 card.getAnimations().forEach(animation=>animation.cancel());
 const isProduct=card.matches('#catalog .gameCard');
 const side=card.dataset.card==='val'?-1:1;
 const travel=matchMedia('(max-width:680px)').matches?12:16;
 const frames=isProduct?[
  {opacity:0,transform:'translate3d('+side*travel+'px,12px,0) scale(.99)'},
  {opacity:.6,transform:'translate3d('+side*travel*.24+'px,10px,0) scale(.994)',offset:.46},
  {opacity:1,transform:'translate3d(0,0,0) scale(1)'}
 ]:[{opacity:0,transform:'translate3d(0,16px,0)'},{opacity:.45,transform:'translate3d(0,6px,0)',offset:.42},{opacity:1,transform:'translate3d(0,0,0)'}];
 card.animate(frames,{duration:420,delay,easing:'cubic-bezier(.2,.6,.2,1)',fill:'backwards'});
}
const revealTargets=$$('#catalog .gameCard,#services .orderGuide,#services .trainingSample,#why .center,#why .proofCards>article,#why .valueGrid>article,.communityIntro,.dcPreview,#reviews>.overline,#reviews .rvHead,#reviews .orderReviewsLink,#reviews .rvRail,#faq>.center,#questions>details,#ready .orbitCopy,.footerIntro,.footerCol,.footerBase');
let revealObserver;
const revealNow=node=>{node.classList.remove('scrollRevealPending');node.getAnimations().forEach(animation=>animation.finish());seenGameCards.add(node);revealObserver?.unobserve(node)};
function revealAnchor(){const target=document.getElementById(location.hash.slice(1));if(target)revealTargets.filter(node=>target===node||target.contains(node)).forEach(revealNow)}
if('IntersectionObserver' in window&&!cardMotion.matches){
 revealObserver=new IntersectionObserver(entries=>{
  let stagger=0;
  entries.forEach(entry=>{if(!entry.isIntersecting||seenGameCards.has(entry.target))return;
   seenGameCards.add(entry.target);animateGameCard(entry.target,Math.min(stagger++,2)*90);revealObserver.unobserve(entry.target);
  });
 },{threshold:.06,rootMargin:'0px 0px -32px 0px'});
 revealTargets.forEach(node=>{node.classList.add('scrollRevealPending');revealObserver.observe(node)});
 revealAnchor();
 cardMotion.addEventListener('change',()=>{if(cardMotion.matches){revealObserver.disconnect();revealTargets.forEach(revealNow)}});
 window.addEventListener('hashchange',revealAnchor);
}
document.addEventListener('focusin',event=>{const node=revealTargets.find(node=>node.contains(event.target));if(node)revealNow(node)});
const serviceDrop=$('#serviceDrop'),serviceTrigger=$('.serviceTrigger');
$('.serviceChoices').innerHTML=Object.entries(games).map(([key,game])=>'<div class="megaGame"><h3><img src="assets/'+game.art+'" alt="" width="40" height="30">'+game.title+'</h3>'+game.services.map(([name],index)=>'<button type="button" data-service="'+key+'-'+index+'"><span><b>'+name+'</b><small>'+(/boosting/i.test(name)?'Configure your goal':'Plan with the team')+'</small></span><span aria-hidden="true">↗</span></button>').join('')+'</div>').join('');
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
  if(!c.hidden){seenGameCards.add(c);animateGameCard(c,stagger++*90)}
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
 video.pause();video.poster='assets/'+games[key].art;video.removeAttribute('src');video.load();video.hidden=true;motion.hidden=true;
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

const archiveGroups = [
 ['Verification', [['🔐','verify']]],
 ['Server socials', [['💻','tiktok'],['📱','instagram']]],
 ['Valorant order', [['🛒','ticket-for-order'],['🔥','feedback']]],
 ['Server information', [['🌞','welcome'],['📜','boost-prices'],['🔺','faq'],['📢','announcements']]],
 ['Customer support', [['💬','support-ticket']]]
];
const ranks=['Iron','Bronze','Silver','Gold','Platinum','Diamond','Ascendant','Immortal'].flatMap(tier=>[1,2,3].map(div=>tier+' '+div));
const stepPrices=[1.30,1.30,2.40,2.70,2.70,3.30,3.30,3.30,3.30,3.70,3.70,4.60,5.50,5.70,8.60,10.20,12,18,23,27,30,39,49];
const packages=[[0,6,13.40,11],[6,12,21.90,19],[9,15,31.80,28]];
const money=amount=>'€'+amount.toFixed(2);
const iconRank=n=>'<span class="rankBadge" aria-hidden="true" style="background-position:'+n/23*100+'% center"></span>'+ranks[n];
const goRoom=key=>'<button class="dcMention" data-to="'+key+'"># '+key+'</button>';
const external=(label,url)=>'<a href="'+url+'" target="_blank" rel="noopener">'+label+'</a>';
function post(date,body,author='Dobis',picture='discord-dobis.png'){
 return '<div class="dcDate"><span>'+date+'</span></div><article class="dcPost"><img class="dcAvatar" src="assets/'+picture+'" alt=""><div><strong>'+author+'</strong> <time>'+date+'</time><div class="dcBody">'+body.replaceAll('@everyone','<span class="dcEveryone">@everyone</span>')+'</div></div></article>';
}
function priceList(){
 const rows=stepPrices.map((p,i)=>'<tr><td>'+iconRank(i)+'</td><td>'+iconRank(i+1)+'</td><td>'+money(p)+'</td></tr>').join('');
 const offers=packages.map(([a,b,old,price])=>'<tr><td>'+iconRank(a)+'</td><td>'+iconRank(b)+'</td><td><del>'+money(old)+'</del> '+money(price)+'</td></tr>').join('');
 const table=(title,body)=>'<table class="dcPrices"><caption>'+title+'</caption><thead><tr><th>From</th><th>To</th><th>Price</th></tr></thead><tbody>'+body+'</tbody></table>';
 return post('29 Oct 2024','Prices may vary by month. See '+goRoom('announcements')+' for seasonal discounts.'+'<a class="dcPriceArt" href="assets/valorant-prices.png" target="_blank" rel="noopener"><img src="assets/valorant-prices.png" alt="ClutchVela Valorant division prices. Open full size."></a><details><summary>Read all division prices</summary>'+table('Valorant · Division prices',rows)+'</details>')+post('30 Jan 2025','Skip a division at a lower price.'+table('Rank bundles',offers));
}
function ticketPost(time){
 const action=config.discordInvite?external('✉ Create ticket',config.discordInvite):'<details class="dcTicketHelp"><summary>📩 Create ticket</summary><p>Tickets are opened inside the ClutchVela Discord server. The public invite is currently unavailable.</p></details>';
 return '<article class="dcPost dcTicket"><span class="dcTicketIcon" aria-hidden="true">🎟</span><div><strong>ClutchVela Service</strong> <small>✓ APP</small> <time>10/29/24, '+time+'</time><div class="dcEmbed"><b>Support Tickets</b><p>Open a private ticket to talk with the team about your <b>boost details</b>. 🔹</p><footer>🎟　TicketTool.xyz – Ticketing without clutter</footer></div>'+action+'</div></article>';
}
const welcomeRules=[
 'Follow Discord’s Terms of Service. This server requires members to be at least 13. Underage members will be permanently banned.',
 'Do not pose as a booster. Confirm you are speaking with staff before giving out account information.',
 'Before logging in, check that your booster is offline. Playing Competitive during an active boost voids it. Leaving a duo match also voids the boost, although network problems can occur.',
 'Hate speech is not tolerated.','Be respectful.',
 'Impersonating other people or staff through names or profile pictures will be punished.',
 'No refunds unless the order is not fully completed.',
 'Do not DM boosters to negotiate a deal. The team cannot take responsibility for scams in DMs. Place your order through '+goRoom('ticket-for-order')+'.',
 'By purchasing a boost, you agree to these rules. Thank you and good luck in your games!'
];
const serverContent = {
 verify:post('29 Oct 2024','<b>👋 Welcome to ClutchVela!</b><p>We’re excited to have you here! To get started and access the server, verify yourself by clicking the reaction below in Discord. This helps us keep the community safe and secure for everyone.</p><span class="verifyReaction" aria-label="417 check mark reactions in the Discord screenshot" title="417 reactions in the Discord screenshot"><span aria-hidden="true">✅</span> 417</span>','ClutchVela Services','discord-verify-bot.png'),
 welcome:post('29 Oct 2024','Hey @everyone, welcome to ClutchVela! Help us build a peaceful and helpful community. Please read the rules before joining.<ol>'+welcomeRules.map(r=>'<li>'+r+'</li>').join('')+'</ol>'),
 tiktok:post('29 Oct 2024','<div class="dcEmbed"><b>ClutchVela on TikTok</b><p>Our new profile will be linked here once it is ready.</p><a href="/coming-soon/tiktok">TikTok updates</a></div>'),
 instagram:post('20 Aug 2025','<div class="dcEmbed"><b>ClutchVela on Instagram</b><p>Our new profile will be linked here once it is ready.</p><a href="/coming-soon/instagram">Instagram updates</a></div>'),
 'ticket-for-order':post('29 Oct 2024','<p><b>Solo · 1×</b> — The booster plays alone.</p><p><b>Specific agents · +20%</b> — Choose which Valorant agents the booster plays.</p><p><b>Priority · +20%</b> — Move your order to the top of the queue.</p><p><b>Duo · 2×</b> — Play alongside a booster while keeping your account credentials private. Valorant rank gains depend on individual performance as well as wins.</p><p>Open a ticket for order details. This post listed PayPal and bank transfers only.</p>')+ticketPost('12:55 AM'),
 'support-ticket':post('29 Oct 2024','@everyone <b>If you still have questions, open a ticket and tell the team it is a support ticket. Thanks! 🤝 ❤️</b>')+ticketPost('1:53 AM'),
 'boost-prices':priceList(),
 faq:faq.map(([q,a])=>'<details><summary>'+q+'</summary><p>'+a+'</p></details>').join(''),
 feedback:[...reviews].sort((a,b)=>Date.parse(a[2])-Date.parse(b[2])).map(([id,name,date,quote,kind='match history'])=>{
  const original='assets/review-'+id+'.png';
  const thumbnail=kind==='Discord feedback screenshot'?'assets/career-'+id+'.jpg':original;
  const attachment=kind==='Discord message'?'View original message':'<img class="dcMatch" loading="lazy" src="'+thumbnail+'" alt="View original feedback from '+name+'">';
  const link='<a href="'+original+'" target="_blank" rel="noopener">'+attachment+'</a>';
  const removed=id==='quinn'?'<p class="dcRemoved">25 May 2026 · One message removed from a suspended account.</p>':'';
  return removed+post(date,quote+(kind==='Discord message'?' · ':'')+link,name,'avatar-'+id+'.png');
 }).join(''),
 announcements:post('29 Oct 2024','<b>2025 seasonal pricing</b><p>January–May and September–November: regular prices.</p><ul><li>June · 10% off Iron–Gold</li><li>July · 10% off Gold–Ascendant</li><li>August · 10% off Ascendant–Immortal</li><li>December · 10% off Iron–Immortal</li></ul>These discounts remain the same unless a new announcement updates the terms.')
 +post('30 Jan 2025','<b>Rank bundles</b><p>Iron 1 to Silver 1, Silver 1 to Platinum 1, and Gold 1 to Diamond 1. See '+goRoom('boost-prices')+' for prices.</p>')
 +post('28 Apr 2025','<b>US client update</b><p>Most of our boosters are in the EU. Because of ping and performance, US clients can order solo boosts only, at twice the standard EU rate. The announced limit was Immortal 1, with plans to raise it to Immortal 3.</p>Thank you for understanding and supporting our service!')
 +post('20 Aug 2025','Thanks for the support! Follow our '+goRoom('instagram')+' for a 10% discount on your next order. We hope you had a great episode! ❤️')
 +post('27 Jan 2026','<b>🎉 New referral rewards</b><p>Invite five friends and receive 20% off your next order. Your friends get a 10% welcome discount on their first boost.</p><ol><li>Friends must join through your invite link.</li><li>They must use your nickname to claim their discount.</li><li>Open a ticket once you reach five invites to claim your reward.</li></ol>Thank you for helping us grow! 💛')
};
const rosterStart='<svg viewBox="1584 51 258 877" aria-hidden="true"><image href="assets/discord-server.png" width="1842" height="933"/><g fill="#323339"><rect x="1596" y="344" width="130" height="23"/>'+[601,638,682].map(y=>'<rect x="1642" y="'+(y-14)+'" width="142" height="21"/>').join('')+'</g><g font-family="Segoe UI" font-size="15"><text x="1600" y="361" fill="#aaa">ClutchVela — 1</text>'+[601,638,682].map(y=>'<text x="1644" y="'+(y+4)+'" fill="#538ac3">CLUTCHVELA</text>').join('')+'</g></svg>';
function renderDiscord(canvas,initial='verify'){
 const nav=archiveGroups.map(([group,rooms])=>'<div class="dcGroup">'+group+'</div>'+rooms.map(([icon,name])=>'<button data-to="'+name+'"><span>#</span> '+icon+' '+name+'</button>').join('')).join('');
 canvas.innerHTML='<div class="dcServerName">ClutchVela</div><div class="dcTop"><button class="dcNavToggle" aria-label="Toggle channels">☰</button><b></b><button class="dcRosterToggle" aria-label="Toggle members">Members</button></div><div class="dcChannels" aria-label="Server channels">'+nav+'</div><div class="dcChatColumn"><div class="dcMessages" role="region" tabindex="0"></div><textarea class="dcComposer" rows="1" disabled aria-label="Read-only channel">You do not have permission to send messages in this channel.</textarea></div><aside class="dcMembers" aria-label="Server members" tabindex="0">'+rosterStart+'<img loading="lazy" src="assets/discord-roster.png" alt="Server member list" width="258" height="7552"></aside>';
 const feed=canvas.querySelector('.dcMessages'),positions={};
 const baseId=canvas.id||'discord-preview';canvas.id=baseId;
 const navToggle=canvas.querySelector('.dcNavToggle'),rosterToggle=canvas.querySelector('.dcRosterToggle');
 canvas.querySelector('.dcChannels').id=baseId+'-channels';canvas.querySelector('.dcMembers').id=baseId+'-members';
 navToggle.setAttribute('aria-controls',baseId+'-channels');rosterToggle.setAttribute('aria-controls',baseId+'-members');
 function syncPanels(){const members=canvas.classList.contains('showMembers'),channels=canvas.classList.contains('showChannels');navToggle.setAttribute('aria-expanded',String(channels));rosterToggle.setAttribute('aria-expanded',String(members));navToggle.setAttribute('aria-label',channels?'Close channels':'Toggle channels');rosterToggle.setAttribute('aria-label',members?'Close members':'Toggle members');rosterToggle.textContent=members?'Back to chat':'Members';}
 function choose(key){
  if(canvas.dataset.room)positions[canvas.dataset.room]=feed.scrollTop;
  canvas.dataset.room=key;const [icon]=archiveGroups.flatMap(([,rooms])=>rooms).find(([,name])=>name===key);
  const label=icon+' ┊ '+key;
  canvas.querySelector('.dcTop b').textContent='# '+label;
  canvas.querySelectorAll('.dcChannels button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.to===key)));
  feed.setAttribute('aria-label','#'+key);const intro=key==='verify'?'<header class="dcWelcome"><h3>Welcome to<br>ClutchVela</h3><p>This is the beginning of this server.</p></header>':'<header class="dcIntro"><span aria-hidden="true">#</span><h3>Welcome to # '+label+'!</h3><p>This is the start of the # '+label+' channel.</p></header>';
  feed.innerHTML='<div class="dcThread">'+intro+serverContent[key]+'</div>';
  feed.scrollTop=positions[key]||0;canvas.classList.remove('showChannels','showMembers');syncPanels();
 }
 canvas.onclick=e=>{const link=e.target.closest('[data-to]');if(link){choose(link.dataset.to);return}
 if(e.target.closest('.dcNavToggle')){canvas.classList.remove('showMembers');canvas.classList.toggle('showChannels');syncPanels();}
 if(e.target.closest('.dcRosterToggle')){canvas.classList.remove('showChannels');canvas.classList.toggle('showMembers');syncPanels();}
 };choose(initial);
 document.addEventListener('keydown',event=>{if(event.key!=='Escape'||!canvas.isConnected||canvas.clientWidth>560)return;const target=event.target;if(target!==document.body&&!canvas.contains(target)&&!(dialog.contains(canvas)&&dialog.contains(target)))return;const toggle=canvas.classList.contains('showMembers')?rosterToggle:canvas.classList.contains('showChannels')?navToggle:null;if(!toggle)return;event.preventDefault();event.stopPropagation();canvas.classList.remove('showChannels','showMembers');syncPanels();toggle.focus();});
}
const inlineDiscord=$('.dcCanvas');renderDiscord(inlineDiscord);
$('.dcExpand').onclick=()=>{
 const parent=inlineDiscord.parentElement;
 show('<div class="dcWide"></div>');$('.dcWide').append(inlineDiscord);
 dialog.addEventListener('close',()=>parent.prepend(inlineDiscord),{once:true});
};

$$('[data-discord-join]').forEach(link=>{
 if(config.discordInvite){link.href=config.discordInvite;link.target='_blank';link.rel='noopener'}
 else{link.textContent='Discord community'}
});


const siteHeader=document.querySelector('body > header');
function updateHeader(){siteHeader.classList.toggle('isScrolled',window.scrollY>16)}
updateHeader();
window.addEventListener('scroll',updateHeader,{passive:true});
window.addEventListener('pageshow',updateHeader);


const feedbackAuthors=new Map(reviews.map(([id,name])=>[name,id]));
$('.communityStack').innerHTML=[...feedbackAuthors.values()].map(avatar).join('');
$('#feedbackTotal').textContent=reviews.length;
$('.joinFaces').innerHTML=[...feedbackAuthors.values()].slice(0,5).map(avatar).join('');

$$('[data-discord-icon]').forEach(icon=>icon.innerHTML=discordGlyph);
$('.footerMethods').append($('.methodTiles').cloneNode(true));

// HTML images use native lazy loading; logo visibility no longer depends on SVG intersection callbacks.
$$('.paymentLogo img').forEach(image=>{const fallback=()=>{const mark=image.parentElement;if(!mark)return;mark.classList.add('logoFallback');mark.textContent=mark.getAttribute('aria-label')||'';};image.addEventListener('error',fallback,{once:true});if(image.complete&&image.naturalWidth===0)fallback();});

// Shared accessible native-details animation for services, FAQ and order guidance.
const accordionMotion=new WeakMap();
function toggleDetail(detail,open){
 const active=accordionMotion.get(detail);active?.cancel();
 const summary=detail.querySelector('summary');const start=detail.getBoundingClientRect().height;
 detail.open=true;const end=open?detail.scrollHeight:summary.getBoundingClientRect().height;
 if(matchMedia('(prefers-reduced-motion: reduce)').matches||!detail.animate){detail.open=open;return}
 const animation=detail.animate([{height:start+'px'},{height:end+'px'}],{duration:280,easing:'cubic-bezier(.22,.7,.2,1)'});
 accordionMotion.set(detail,animation);detail.classList.add('accordionMoving');
 animation.onfinish=()=>{if(accordionMotion.get(detail)!==animation)return;detail.open=open;detail.classList.remove('accordionMoving');accordionMotion.delete(detail);};
}
$$('.serviceDetail,#questions details,.orderGuide').forEach(detail=>detail.querySelector('summary').addEventListener('click',event=>{
 event.preventDefault();const open=!detail.open;
 if(open){const group=detail.closest('.serviceList')||detail.closest('#questions');if(group)group.querySelectorAll('details[open]').forEach(other=>{if(other!==detail)toggleDetail(other,false)})}
 toggleDetail(detail,open);
}));
// Current section without stealing focus or changing browser history.
const navSections=['services','why','reviews','faq'];
function markActiveSection(){let active='';for(const id of navSections){const section=document.getElementById(id);if(section.getBoundingClientRect().top<=160)active=id;}
 $$('.navlinks>a[href^="#"],.serviceTrigger').forEach(link=>{const key=link.classList.contains('serviceTrigger')?'services':link.getAttribute('href').slice(1);const current=key===active;link.classList.toggle('isActive',current);if(current)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current')});
}
let navFrame=false;window.addEventListener('scroll',()=>{if(navFrame)return;navFrame=true;requestAnimationFrame(()=>{markActiveSection();navFrame=false})},{passive:true});markActiveSection();
$('.navlinks').id='primary-navigation';$('.menu').setAttribute('aria-controls','primary-navigation');
// Review rail: native swipe/drag, explicit controls and optional quiet auto-advance.
copy.remove();
const reviewControls=document.createElement('div');reviewControls.className='reviewNavigation';
reviewControls.innerHTML='<div class="reviewArrowGroup"><button type="button" data-review-prev aria-label="Previous review">←</button><button type="button" data-review-next aria-label="Next review">→</button></div><div class="reviewDots" role="group" aria-label="Review pages"></div><button type="button" class="reviewPause" aria-pressed="false">Pause reviews</button>';
rail.after(reviewControls);const dots=reviewControls.querySelector('.reviewDots');const slides=[...group.children];
let reviewPositions=[];
let reviewIndex=0,reviewPaused=matchMedia('(prefers-reduced-motion: reduce)').matches,reviewHover=false,reviewFocus=false,reviewDrag=null,suppressReviewClick=false;
const pauseButton=reviewControls.querySelector('.reviewPause');
function syncReviewControls(){[...dots.children].forEach((dot,i)=>{dot.setAttribute('aria-pressed',String(i===reviewIndex));dot.classList.toggle('selected',i===reviewIndex)});pauseButton.setAttribute('aria-pressed',String(reviewPaused));pauseButton.textContent=reviewPaused?'Play reviews':'Pause reviews'}
function goReview(index){reviewIndex=(index+reviewPositions.length)%reviewPositions.length;const left=reviewPositions[reviewIndex];rail.scrollTo({left,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});syncReviewControls()}
function rebuildReviewPages(){const max=Math.max(0,rail.scrollWidth-rail.clientWidth);const count=Math.max(1,Math.ceil(max/Math.max(1,rail.clientWidth))+1);reviewPositions=Array.from({length:count},(_,i)=>Math.min(i*rail.clientWidth,max));dots.replaceChildren();reviewPositions.forEach((_,i)=>{const dot=document.createElement('button');dot.type='button';dot.setAttribute('aria-label','Go to review page '+(i+1));dot.onclick=()=>goReview(i);dots.append(dot)});reviewIndex=Math.min(reviewIndex,count-1);syncReviewControls()}
rebuildReviewPages();new ResizeObserver(rebuildReviewPages).observe(rail);
reviewControls.querySelector('[data-review-prev]').onclick=()=>goReview(reviewIndex-1);reviewControls.querySelector('[data-review-next]').onclick=()=>goReview(reviewIndex+1);pauseButton.onclick=()=>{reviewPaused=!reviewPaused;syncReviewControls()};syncReviewControls();
rail.addEventListener('pointerenter',()=>reviewHover=true);rail.addEventListener('pointerleave',()=>reviewHover=false);rail.addEventListener('focusin',()=>reviewFocus=true);rail.addEventListener('focusout',event=>{reviewFocus=rail.contains(event.relatedTarget)});
rail.addEventListener('scroll',()=>{reviewIndex=reviewPositions.reduce((best,left,i)=>Math.abs(left-rail.scrollLeft)<Math.abs(reviewPositions[best]-rail.scrollLeft)?i:best,0);syncReviewControls()},{passive:true});
rail.addEventListener('pointerdown',event=>{if(event.pointerType!=='mouse'||event.button!==0)return;reviewDrag={x:event.clientX,left:rail.scrollLeft};suppressReviewClick=false;});
window.addEventListener('pointermove',event=>{if(!reviewDrag)return;const delta=event.clientX-reviewDrag.x;if(Math.abs(delta)>8){suppressReviewClick=true;rail.scrollLeft=reviewDrag.left-delta;event.preventDefault()}});
window.addEventListener('pointerup',()=>reviewDrag=null);window.addEventListener('pointercancel',()=>reviewDrag=null);rail.addEventListener('dragstart',event=>event.preventDefault());
rail.addEventListener('click',event=>{if(suppressReviewClick){event.preventDefault();event.stopPropagation();suppressReviewClick=false}},true);
setInterval(()=>{if(!reviewPaused&&!reviewHover&&!reviewFocus&&!reviewDrag&&!document.hidden&&!reviewControls.contains(document.activeElement))goReview(reviewIndex+1)},6000);
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',event=>{if(event.matches){reviewPaused=true;syncReviewControls()}});
