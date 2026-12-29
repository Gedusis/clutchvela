import fallback from "../../dist/data/discord-preview.json";
import {mirrorChannels} from "../../supabase/functions/discord-preview/config";
import {historyPageSize,discordImage,isDiscordPreview,isPreviewMessage} from "../../supabase/functions/discord-preview/schema";
import type {DiscordPreview,PreviewPerson,PreviewChannel,PreviewMessage} from "../../supabase/functions/discord-preview/schema";
export type PreviewResult={data:DiscordPreview;source:"live"|"cached"|"fallback"};
export async function getPreviewData(endpoint: string, signal?: AbortSignal, request: typeof fetch=fetch): Promise<PreviewResult> {
 if(!isDiscordPreview(fallback))throw Error("Invalid bundled preview");
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),endpoint.endsWith("?directory=1")?8000:4000);
 const abort=()=>controller.abort();signal?.addEventListener("abort",abort,{once:true});
 try{
  if(signal?.aborted)throw Error("Stopped");
  if(!endpoint)throw Error("Not configured");
  const response=await request(endpoint,{method:"GET",headers:{Accept:"application/vnd.clutchvela.history+json"},credentials:"omit",referrerPolicy:"no-referrer",signal:controller.signal,cache:"no-store"});
  if(!response.ok||Number(response.headers.get("Content-Length"))>500000)throw Error("Unavailable");
  const data:unknown=await response.json();
  if(!isDiscordPreview(data)||endpoint.endsWith("?directory=1")&&data.categories.length)throw Error("Invalid preview");
  const age=Date.now()-Date.parse(data.generatedAt);
  // A slow device clock can put a newly generated snapshot slightly in the future.
  if(!Number.isFinite(age) || age < -60_000 || age > 360_000)throw Error("Expired preview");
  return {data,source:age<120_000?"live":"cached"};
 }catch{return {data:fallback as DiscordPreview,source:"fallback"};}
 finally{clearTimeout(timeout);signal?.removeEventListener("abort",abort);}
}
const el=<K extends keyof HTMLElementTagNameMap>(tag:K,className="",text="")=>{const node=document.createElement(tag);node.className=className;node.textContent=text;return node;};
function avatar(person:PreviewPerson){
 const node=el("span","dcGenericAvatar",Array.from(person.name)[0]||"?");
 node.style.setProperty("--avatar-hue",String(Array.from(person.name).reduce((h,c)=>(h*31+c.charCodeAt(0))%360,0)));
 if(person.avatar&&discordImage(person.avatar)){const img=el("img");img.src=person.avatar;img.alt="";img.loading="lazy";img.referrerPolicy="no-referrer";img.addEventListener("error",()=>img.remove(),{once:true});node.append(img);}
 if(person.status){const dot=el("i","dcOnlineDot");dot.dataset.presence=person.status;node.append(dot);}
 return node;
}

async function olderMessages(endpoint:string,channel:string,before:string,signal:AbortSignal){
 const url=new URL(endpoint,location.href);
 url.searchParams.set("channel",channel);
 url.searchParams.set("before",before);
 const response=await fetch(url,{credentials:"omit",referrerPolicy:"no-referrer",signal});
 if(!response.ok)throw Error();
 const page:unknown=await response.json();
 if(!Array.isArray(page)||page.length>historyPageSize||!page.every(m=>isPreviewMessage(m)&&m.id&&BigInt(m.id)<BigInt(before)))throw Error();
 return page as PreviewMessage[];
}

// Only attribute a curated excerpt to a single public post on the same UTC day.
// The rail includes a second, inert copy for the looping animation.
export function showFeedbackAuthors(rail:HTMLElement,messages:PreviewMessage[]){
 const normalize=(text:string)=>text.trim().replace(/\s+/g," ").toLowerCase();
 for(const card of rail.querySelectorAll<HTMLElement>("article.rvCard")){
  const date=card.querySelector("time")?.dateTime;
  const quote=normalize(card.querySelector("blockquote")?.textContent?.slice(1,-1)??"");
  const face=card.querySelector(".rvFace");
  const name=card.querySelector("b");
  if(!date||!quote||!face||!name)continue;
  const matches=messages.filter(m=>!m.author.bot&&m.timestamp.slice(0,10)===date&&normalize(m.content).includes(quote));
  if(matches.length!==1||!matches[0].author.name.trim())continue;
  const author=matches[0].author;
  face.replaceChildren(avatar({...author,status:undefined}));
  name.textContent=author.name;
  name.dir="auto";
  name.translate=false;
 }
}
const previewIcons:Record<string,string>={verify:"🔐",tiktok:"💻",instagram:"📱",feedback:"🔥",welcome:"🌞","boost-prices":"📜",faq:"🔺",announcements:"📢"};
const channelHints:Record<string,string>={
 verify:"Join the server and follow the instructions in #verify to unlock the server.",
 tiktok:"Find the team’s TikTok links in Discord.",instagram:"Find the team’s Instagram links in Discord.",
 feedback:"Read player feedback in this channel on Discord.",
 welcome:"Meet the community and find out how to get started in Discord.",
 "boost-prices":"Choose a game in Services to calculate your price, or ask the team in Discord.",
 faq:"Read the FAQ below or join Discord to ask the team.",
 announcements:"Join Discord for the latest server announcements."
};
/** The same public directory drives the sidebar and the two rings. */
function memberOrbits(canvas:HTMLElement){
 const section=document.querySelector<HTMLElement>("#ready");
 const rings=section?.querySelectorAll<HTMLElement>(".orbit");
 if(!section||!rings?.length)return;
 const reduce=window.matchMedia?.("(prefers-reduced-motion: reduce)");
 let members:PreviewPerson[]=[], cursor=0, timer:ReturnType<typeof setInterval>|undefined;
 let visible=typeof IntersectionObserver==="undefined";
 const slots=Array.from(rings).flatMap((ring,index)=>{
  const size=index===0?10:6;
  return Array.from({length:size},(_,i)=>{
   const planet=el("button","orbitAvatar");
   planet.type="button";
   planet.disabled=true;
   planet.setAttribute("aria-hidden","true");
   planet.style.setProperty("--ring-phase",((i+0.25)/size*100)+"%");
   planet.style.setProperty("--compact-phase",((i+(index?10:0))/16*100)+"%");
   planet.style.setProperty("--avatar-hue",String((i*137+index*51)%360));
   planet.addEventListener("click",()=>{
    const search=canvas.querySelector<HTMLInputElement>(".dcMemberSearch");
    if(!search||!planet.title)return;
    const toggle=canvas.querySelector<HTMLButtonElement>(".dcRosterToggle");
    if(toggle?.offsetWidth&&toggle.getAttribute("aria-expanded")!=="true")toggle.click();
    search.value=planet.title;
    search.dispatchEvent(new Event("input"));
    canvas.scrollIntoView({block:"center",behavior:reduce?.matches?"instant":"smooth"});
    search.focus({preventScroll:true});
    search.select();
   });
   ring.append(planet);
   return planet;
  });
 });
 function paint(){
  slots.forEach((planet,i)=>{
   const person=i<members.length?members[(cursor+i)%members.length]:undefined;
   planet.disabled=!person;
   planet.title=person?.name||"";
   planet.setAttribute("aria-label",person?"Find "+person.name+" in Discord members":"");
   planet.setAttribute("aria-hidden",String(!person));
   planet.replaceChildren();
   if(person)planet.append(avatar(person));
  });
 }
 function sync(){
  clearInterval(timer);
  if(!visible||document.hidden||reduce?.matches||members.length<=slots.length)return;
  timer=setInterval(()=>{
   if(slots.some(planet=>planet.matches(":hover,:focus")))return;
   cursor=(cursor+slots.length)%members.length;
   paint();
  },12000);
 }
 const observer=typeof IntersectionObserver==="undefined"?null:new IntersectionObserver(entries=>{
  visible=entries.some(e=>e.isIntersecting);
  sync();
 });
 observer?.observe(section);
 document.addEventListener("visibilitychange",sync);
 reduce?.addEventListener("change",sync);
 return {
  update(data:DiscordPreview,source:PreviewResult["source"]){
   const people=source==="fallback"?[]:data.groups.flatMap(g=>g.members).filter(m=>!m.bot);
   if(people.length===members.length&&people.every((m,i)=>m.name===members[i].name&&m.avatar===members[i].avatar))return;
   members=people;
   cursor=0;
   paint();
   sync();
  },
  stop(){
   clearInterval(timer);
   observer?.disconnect();
   document.removeEventListener("visibilitychange",sync);
   reduce?.removeEventListener("change",sync);
   slots.forEach(slot=>slot.remove());
  }
 };
}

function memberSearch(roster:HTMLElement){
 let search=roster.querySelector<HTMLInputElement>(".dcMemberSearch");
 if(!search){
  search=el("input","dcMemberSearch");
  search.type="search";
  search.placeholder="Find a member";
  search.setAttribute("aria-label","Find a Discord member");
  search.addEventListener("input",()=>{
   const query=search!.value.trim().toLowerCase();
   let matches=0;
   for(const group of roster.querySelectorAll<HTMLElement>(".dcGroup")){
    let count=0;
    for(const row of group.querySelectorAll<HTMLElement>(".dcMember")){
     row.hidden=!row.querySelector("b")!.textContent!.toLowerCase().includes(query);
     if(!row.hidden)count++;
    }
    group.hidden=!!query&&!count;
    matches+=count;
   }
   const empty=roster.querySelector<HTMLElement>(".dcNoMatches");
   if(empty)empty.hidden=!query||!!matches;
   roster.scrollTop=0;
  });
  roster.prepend(search);
 }
 return search;
}

export function renderDiscordPreview(canvas:HTMLElement,data:DiscordPreview,source:PreviewResult["source"],endpoint=""){
 const previous=canvas.dataset.channel;
 const sidebar=canvas.querySelector<HTMLElement>(".dcChannels")!,roster=canvas.querySelector<HTMLElement>(".dcMembers")!,messages=canvas.querySelector<HTMLElement>(".dcMessages")!;
 canvas.removeAttribute("aria-hidden");canvas.setAttribute("role","region");canvas.setAttribute("aria-label","Discord channel preview");
 messages.tabIndex=0;
 messages.setAttribute("role","region");
 messages.setAttribute("aria-label","Discord messages");
 canvas.dataset.previewSource=source;
 canvas.dispatchEvent(new Event("discord-preview-data"));
 sidebar.replaceChildren();
 const scroll=roster.scrollTop;
 const search=memberSearch(roster);
 while(roster.lastChild!==search)roster.lastChild?.remove();
 // A channel guide is local copy only. Never mix sample posts into a live response.
 const guide=source!=="fallback"&&!data.categories.some(c=>c.channels.length);
 canvas.dataset.directory=String(guide);
 const categories=guide?fallback.categories.map(category=>({
  name:category.name,
  channels:category.channels.map(({id,name}):PreviewChannel=>({id,name,kind:"text",messages:[]}))
 })):data.categories;
 const channels=categories.flatMap(c=>c.channels);
 const decorated=source==="fallback"||guide;
 const toolbar=canvas.querySelector(".dcTop");
 if(toolbar&&!toolbar.querySelector(".dcRosterToggle")){
  const toggle=el("button","dcRosterToggle");
  toggle.type="button";
  roster.tabIndex=0;
  roster.setAttribute("role","region");
  roster.setAttribute("aria-label","Discord members");
  const showRoster=(open:boolean)=>{
   toggle.setAttribute("aria-expanded",String(open));
   toggle.setAttribute("aria-label",open?"Close members":"Toggle members");
   toggle.textContent=open?"Back to chat":"Members";
  };
  showRoster(false);
  toggle.addEventListener("click",()=>showRoster(toggle.getAttribute("aria-expanded")!=="true"));
  canvas.addEventListener("keydown",event=>{
   if(event.key!=="Escape"||toggle.getAttribute("aria-expanded")!=="true")return;
   event.preventDefault();
   event.stopPropagation();
   showRoster(false);
   toggle.focus();
  });
  toolbar.append(toggle);
 }
 const picker=el("select","dcPicker");
 picker.setAttribute("aria-label","Browse Discord channels");
 toolbar?.querySelector(".dcPicker")?.remove();
 if(channels.length)toolbar?.prepend(picker);
 picker.addEventListener("change",()=>{
  const selected=channels.find(channel=>channel.id===picker.value);
  if(selected)choose(selected,true);
 });
 const choose=(channel:PreviewChannel,refresh=false)=>{
  const keepReading=refresh&&previous===channel.id&&messages.scrollHeight-messages.clientHeight-messages.scrollTop>50;
  if(keepReading)return;
  messages.onscroll=null;
  picker.value=channel.id;
  canvas.dataset.channel=channel.id;
  for(const button of sidebar.querySelectorAll<HTMLButtonElement>("button")){const active=button.dataset.channel===channel.id;button.classList.toggle("is-selected",active);button.setAttribute("aria-pressed",String(active));}
  const title=canvas.querySelector(".dcChannelTitle b");
  const icon=decorated?previewIcons[channel.name]:undefined;
  if(title)title.textContent=icon?icon+" ┋ "+channel.name:channel.name;
  messages.replaceChildren();
  const welcome=el("div","dcWelcome");
  if(guide){
   welcome.append(el("span","dcWelcomeMark","#"),el("h3","",channel.name),el("p","","Channel guide"));
   const panel=el("div","dcLiveEmbed dcGuide");
   panel.append(el("p","",channelHints[channel.name]??"Join Discord to view this channel."));
   welcome.append(panel);
  }else if(channel.id==="sample-verify"){
   welcome.append(el("h3","","Verification"),el("p","","Example channel and messages"));
  }else{
   welcome.append(el("span","dcWelcomeMark",channel.kind==="voice"?"◖":"#"),el("h3","",channel.name));
  }
  messages.append(welcome);
  messages.scrollTop=0;
  if(!guide&&!channel.messages.length)messages.append(el("p","",channel.kind==="voice"?"Voice channel · join the server to participate.":decorated?(channelHints[channel.name]??"Join Discord to view this channel."):"Join the server to view more in this channel."));
  const postFor=(message:PreviewMessage)=>{
   const post=el("article","dcVerificationPost"),body=el("div"),author=el("div","dcPostAuthor",message.author.name);
   if(message.author.color&&message.author.color!=="#000000")author.style.color=message.author.color;
   post.append(avatar(message.author),body);
   if(message.author.bot)author.append(el("small","","APP"));
   const date=el("time","",new Intl.DateTimeFormat(document.documentElement.lang||"en",{dateStyle:"medium",timeStyle:"short"}).format(new Date(message.timestamp)));date.dateTime=message.timestamp;if(source!=="fallback")author.append(date);body.append(author);
   if(message.content)body.append(el("p","",message.content));
   for(const embed of message.embeds){const box=el("div","dcLiveEmbed");box.style.borderLeftColor=embed.color;if(embed.title)box.append(el("b","",embed.title));if(embed.description)box.append(el("p","",embed.description));for(const field of embed.fields){box.append(el("b","",field.name),el("p","",field.value));}body.append(box);}
   if(message.image){const img=el("img","dcMessageImage");img.src=message.image;img.alt="Discord message image";img.loading="lazy";img.referrerPolicy="no-referrer";body.append(img);}
   for(const reaction of message.reactions){const pill=el("span","dcVerificationReaction");pill.append(el("span","",reaction.emoji),el("b","",reaction.count.toLocaleString()));body.append(pill);}
   return post;
  };
  messages.append(...channel.messages.map(postFor));
  if(!endpoint||source==="fallback"||!channel.messages[0]?.id)return;
  const older=el("button","dcOlder","Load older messages");
  older.type="button";
  let before=channel.messages[0].id;
  if(channel.messages.length===5)welcome.after(older);
  const load=async()=>{
   if(older.disabled||!messages.contains(older))return;
   older.disabled=true;
   older.textContent="Loading…";
   const controller=new AbortController();
   const timeout=setTimeout(()=>controller.abort(),10000);
   try{
    const page=await olderMessages(endpoint,channel.id,before,controller.signal);
    if(!messages.contains(older))return;
    const anchor=older.nextElementSibling;
    const top=anchor?.getBoundingClientRect().top??0;
    older.after(...page.map(postFor));
    if(page.length<historyPageSize)older.remove();
    else before=page[0].id;
    older.textContent="Load older messages";
    if(anchor)messages.scrollTop+=anchor.getBoundingClientRect().top-top;
   }catch{
    older.textContent="Retry older messages";
   }finally{
    clearTimeout(timeout);
    older.disabled=false;
   }
  };
  older.onclick=()=>void load();
  messages.scrollTop=messages.scrollHeight;
  let lastTop=messages.scrollTop;
  messages.onscroll=()=>{
   const top=messages.scrollTop;
   if(top<lastTop&&top<110&&older.textContent==="Load older messages")void load();
   lastTop=top;
  };
 };
 for(const category of categories){
  if(category.name)sidebar.append(el("div","dcCategory","⌄ "+category.name));
  const group=el("optgroup");group.label=category.name||"ClutchVela";
  picker.append(group);
  for(const channel of category.channels){
   const option=el("option","","# "+channel.name);option.value=channel.id;group.append(option);
   const button=el("button","dcChannel");button.type="button";button.dataset.channel=channel.id;button.append(el("i","dcChannelHash",channel.kind==="voice"?"◖":"#"),el("span","",decorated&&previewIcons[channel.name]?previewIcons[channel.name]+" ┋ "+channel.name:channel.name));button.addEventListener("click",()=>choose(channel));sidebar.append(button);}
 }
 for(const group of data.groups){
  const heading=el("div","dcRoleGroup",group.name+" — "+group.count);
  if(!group.members.length){
   heading.classList.add("dcRoleTotal");
   heading.style.setProperty("--role-color",group.color==="#000000"?"var(--dc-muted)":group.color);
  }
  const block=el("div","dcGroup");
  block.append(heading);
  roster.append(block);
  for(const member of group.members){const row=el("div","dcMember"),name=el("b","",member.name);const tint=member.color??group.color;name.style.color=tint==="#000000"?"var(--dc-text)":tint;const text=el("span");text.append(name);if(member.bot)text.append(el("small","","APP"));name.dir="auto";row.append(avatar(member),text);block.append(row);}
 }
 if(data.customersCount)roster.append(el("div","dcRoleGroup","Community — "+data.customersCount.toLocaleString()));
 const empty=el("p","dcNoMatches","No matching members");
 empty.setAttribute("role","status");
 roster.append(empty);
 search.dispatchEvent(new Event("input"));
 roster.scrollTop=scroll;
 const selected=channels.find(c=>c.id===previous)||channels.find(c=>c.messages.length&&/announcements/i.test(c.name))||channels.find(c=>c.messages.length)||channels.find(c=>/verify|welcome/i.test(c.name))||channels[0];
 if(selected)choose(selected);else{messages.replaceChildren(el("p","","No public preview channels. Join the server to view channels."));const title=canvas.querySelector(".dcChannelTitle b");if(title)title.textContent="ClutchVela";}
}
/** Poll only while visible, with one request at a time; the browser never receives a bot credential. */
export function mountDiscordPreview(canvas:HTMLElement,endpoint:string){
 let stopped=false,visible=typeof IntersectionObserver==="undefined",pending=false,timer:ReturnType<typeof setTimeout>,freshness:ReturnType<typeof setTimeout>,controller:AbortController|undefined;
 let lastLiveAt=0;
 const orbits=memberOrbits(canvas);
 const feedback=document.getElementById("player-feedback");
 let bylinesLoaded=false;
 async function loadBylines(data:DiscordPreview){
  if(!feedback||bylinesLoaded)return;
  const channel=data.categories.flatMap(c=>c.channels).find(c=>c.id===mirrorChannels.feedback[1]);
  if(!channel?.messages.length)return;
  const before=channel.messages[0].id;
  let posts=channel.messages;
  try{
   if(before&&posts.length===5){
    const older=await olderMessages(endpoint,channel.id,before,AbortSignal.timeout(6000));
    posts=older.concat(posts);
   }
   bylinesLoaded=true;
  }catch{/* Leave unmatched quotes anonymous if history is unavailable. */}
  if(!stopped)showFeedbackAuthors(feedback,posts);
 }
 // Community totals come exclusively from the public invite. Bot snapshots can be older.
 const indicator=canvas.querySelector<HTMLElement>(".dcLiveStatus")??el("span","dcLiveStatus","Example preview");
 canvas.querySelector(".dcTitlebar")?.append(indicator);
 const showFreshness=()=>{clearTimeout(freshness);const live=lastLiveAt>0&&Date.now()-lastLiveAt<120000;indicator.textContent=live?(canvas.dataset.directory==="true"?"Live members":"Live"):canvas.dataset.previewSource==="fallback"?"Example preview":"Cached preview";indicator.classList.toggle("is-live",live);if(live)freshness=setTimeout(showFreshness,Math.max(1,120000-(Date.now()-lastLiveAt)));};
 const apply=(result:PreviewResult)=>{
  // Preserve channel focus and scroll when the same snapshot is returned.
  if(result.source==="fallback"&&canvas.dataset.previewSource==="fallback")return;
  if(result.source!=="fallback"&&canvas.dataset.previewSource===result.source&&canvas.dataset.snapshot===result.data.generatedAt)return;
  canvas.dataset.snapshot=result.data.generatedAt;
  renderDiscordPreview(canvas,result.data,result.source,endpoint);
  orbits?.update(result.data,result.source);
  if(result.source!=="fallback")void loadBylines(result.data);
  // Clock skew must never extend the live badge beyond two minutes from receipt.
  lastLiveAt=result.source==="live"?Math.min(Date.now(),Date.parse(result.data.generatedAt)):0;
  showFreshness();
 };
 const refresh=async()=>{
  if(stopped||pending||!visible||document.hidden)return;
  pending=true;controller=new AbortController();
  const result=await getPreviewData(endpoint,controller.signal);
  pending=false;
  if(!stopped&&!controller.signal.aborted)apply(result);
  if(!stopped&&visible&&!document.hidden)timer=setTimeout(refresh,controller.signal.aborted?0:60000);
 };
 const sync=()=>{clearTimeout(timer);if(!visible||document.hidden){controller?.abort();return;}showFreshness();void refresh();};
 apply({data:fallback as DiscordPreview,source:"fallback"});
 if(!endpoint)return ()=>{stopped=true;orbits?.stop();};
 const inView=new Set<Element>();
 const observer=typeof IntersectionObserver==="undefined"?null:new IntersectionObserver(entries=>{
  for(const entry of entries){if(entry.isIntersecting)inView.add(entry.target);else inView.delete(entry.target);}
  const next=inView.size>0;
  if(visible!==next){visible=next;sync();}
 },{rootMargin:"160px 0px"});
 observer?.observe(canvas);
 if(feedback)observer?.observe(feedback);
 const ready=document.querySelector("#ready");
 if(ready)observer?.observe(ready);
 document.addEventListener("visibilitychange",sync);if(visible)void refresh();
 return()=>{stopped=true;orbits?.stop();controller?.abort();clearTimeout(timer);clearTimeout(freshness);observer?.disconnect();document.removeEventListener("visibilitychange",sync);};
}
