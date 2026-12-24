import fallback from "../../dist/data/discord-preview.json";
import {historyPageSize,discordImage,isDiscordPreview,isPreviewMessage} from "../../supabase/functions/discord-preview/schema";
import type {DiscordPreview,PreviewPerson,PreviewChannel,PreviewMessage} from "../../supabase/functions/discord-preview/schema";
export type PreviewResult={data:DiscordPreview;source:"live"|"cached"|"fallback"};
export async function getPreviewData(endpoint: string, signal?: AbortSignal, request: typeof fetch=fetch): Promise<PreviewResult> {
 if(!isDiscordPreview(fallback))throw Error("Invalid bundled preview");
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),4000);
 const abort=()=>controller.abort();signal?.addEventListener("abort",abort,{once:true});
 try{
  if(signal?.aborted)throw Error("Stopped");
  if(!endpoint)throw Error("Not configured");
  const response=await request(endpoint,{method:"GET",headers:{Accept:"application/vnd.clutchvela.history+json"},credentials:"omit",referrerPolicy:"no-referrer",signal:controller.signal,cache:"no-store"});
  if(!response.ok||Number(response.headers.get("Content-Length"))>500000)throw Error("Unavailable");
  const data:unknown=await response.json();
  if(!isDiscordPreview(data))throw Error("Invalid preview");
  const age=Date.now()-Date.parse(data.generatedAt);
  if(age < -30000 || age > 360000)throw Error("Expired preview");
  return {data,source:age>=-30000&&age<120000?"live":"cached"};
 }catch{return {data:fallback as DiscordPreview,source:"fallback"};}
 finally{clearTimeout(timeout);signal?.removeEventListener("abort",abort);}
}
const el=<K extends keyof HTMLElementTagNameMap>(tag:K,className="",text="")=>{const node=document.createElement(tag);node.className=className;node.textContent=text;return node;};
function avatar(person:PreviewPerson){
 const node=el("span","dcGenericAvatar",person.name.slice(0,1));
 node.style.setProperty("--avatar-hue",String(Array.from(person.name).reduce((h,c)=>(h*31+c.charCodeAt(0))%360,0)));
 if(person.avatar&&discordImage(person.avatar)){const img=el("img");img.src=person.avatar;img.alt="";img.loading="lazy";img.referrerPolicy="no-referrer";img.addEventListener("error",()=>img.remove(),{once:true});node.append(img);}
 if(person.status){const dot=el("i","dcOnlineDot");dot.dataset.presence=person.status;node.append(dot);}
 return node;
}
const previewIcons:Record<string,string>={verify:"🔐",tiktok:"💻",instagram:"📱",feedback:"🔥",welcome:"🌞","boost-prices":"📜",faq:"🔺",announcements:"📢"};
const channelHints:Record<string,string>={
 verify:"Join EloKingsBoosting and follow the instructions in #verify to unlock the server.",
 tiktok:"Find the team’s TikTok links in Discord.",instagram:"Find the team’s Instagram links in Discord.",
 feedback:"Read player feedback in Discord or browse the reviews below.",
 welcome:"Meet the community and find out how to get started in Discord.",
 "boost-prices":"Choose a game in Services to calculate your price, or ask the team in Discord.",
 faq:"Read the FAQ below or join Discord to ask the team.",
 announcements:"Join Discord for the latest server announcements."
};
export function renderDiscordPreview(canvas:HTMLElement,data:DiscordPreview,source:PreviewResult["source"],endpoint=""){
 const previous=canvas.dataset.channel;
 const sidebar=canvas.querySelector<HTMLElement>(".dcChannels")!,roster=canvas.querySelector<HTMLElement>(".dcMembers")!,messages=canvas.querySelector<HTMLElement>(".dcMessages")!;
 canvas.removeAttribute("aria-hidden");canvas.setAttribute("role","region");canvas.setAttribute("aria-label","ClutchVela Discord preview");
 messages.tabIndex=0;
 messages.setAttribute("role","region");
 messages.setAttribute("aria-label","Discord messages");
 canvas.dataset.previewSource=source;
 canvas.dispatchEvent(new Event("discord-preview-data"));
 sidebar.replaceChildren();roster.replaceChildren();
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
   panel.append(el("b","","EloKingsBoosting"),el("p","",channelHints[channel.name]??"Join Discord to view this channel."));
   const counts=el("div","dcGuideStats");
   counts.append(el("span","",data.guild.members.toLocaleString()+" members"),el("span","",data.guild.online.toLocaleString()+" online"));
   panel.append(counts);
   welcome.append(panel);
  }else if(channel.id==="sample-verify"){
   welcome.append(el("h3","","Welcome to ClutchVela"),el("p","","This is the beginning of this server."));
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
    const url=new URL(endpoint,location.href);
    url.searchParams.set("channel",channel.id);
    url.searchParams.set("before",before);
    const response=await fetch(url,{credentials:"omit",referrerPolicy:"no-referrer",signal:controller.signal});
    if(!response.ok)throw Error();
    const page:unknown=await response.json();
    if(!Array.isArray(page)||page.length>historyPageSize||!page.every(m=>isPreviewMessage(m)&&m.id&&BigInt(m.id)<BigInt(before)))throw Error();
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
  roster.append(heading);
  for(const member of group.members){const row=el("div","dcMember"),name=el("b","",member.name);const tint=member.color??group.color;name.style.color=tint==="#000000"?"var(--dc-text)":tint;const text=el("span");text.append(name);if(member.bot)text.append(el("small","","APP"));row.append(avatar(member),text);roster.append(row);}
 }
 if(data.customersCount)roster.append(el("div","dcRoleGroup","Community — "+data.customersCount.toLocaleString()));
 const selected=channels.find(c=>c.id===previous)||channels.find(c=>c.messages.length&&/announcements/i.test(c.name))||channels.find(c=>c.messages.length)||channels.find(c=>/verify|welcome/i.test(c.name))||channels[0];
 if(selected)choose(selected);else{messages.replaceChildren(el("p","","No public preview channels. Join the server to view channels."));const title=canvas.querySelector(".dcChannelTitle b");if(title)title.textContent="ClutchVela";}
}
/** Poll only while visible, with one request at a time; the browser never receives a bot credential. */
export function mountDiscordPreview(canvas:HTMLElement,endpoint:string){
 let stopped=false,visible=typeof IntersectionObserver==="undefined",pending=false,timer:ReturnType<typeof setTimeout>,freshness:ReturnType<typeof setTimeout>,controller:AbortController|undefined;
 let lastLiveAt=0;const frames=new Set<number>();
 // Only the renderer writes these counters. The public invite can supply counts even without the bot.
 for(const [attribute,key] of [["data-member-total","members"],["data-presence-total","online"]]){
  const node=canvas.querySelector<HTMLElement>("["+attribute+"]");
  if(node){node.removeAttribute(attribute);node.dataset.previewCount=key;node.removeAttribute("data-status");node.removeAttribute("title");}
 }
 const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
 const indicator=el("span","dcLiveStatus","Example preview");canvas.querySelector(".dcTitlebar")?.append(indicator);
 const showFreshness=()=>{clearTimeout(freshness);const live=lastLiveAt>0&&Date.now()-lastLiveAt<120000;indicator.textContent=live?(canvas.dataset.directory==="true"?"Live counts":"Live"):canvas.dataset.previewSource==="fallback"?"Example preview":"Cached preview";indicator.classList.toggle("is-live",live);if(live)freshness=setTimeout(showFreshness,Math.max(1,120000-(Date.now()-lastLiveAt)));};
 const tween=(selector:string,value:number)=>{
  const node=canvas.querySelector<HTMLElement>(selector);if(!node)return;
  const from=Number(node.textContent?.replace(/,/g,""));
  if(reduced.matches||!Number.isFinite(from)||from===value){node.textContent=value.toLocaleString("en-US");return;}
  const start=performance.now();
  const tick=(now:number)=>{const progress=reduced.matches?1:Math.min(1,(now-start)/650);node.textContent=Math.round(from+(value-from)*(1-Math.pow(1-progress,3))).toLocaleString("en-US");if(progress<1&&!stopped&&!document.hidden&&visible){const id=requestAnimationFrame(t=>{frames.delete(id);tick(t);});frames.add(id);}else node.textContent=value.toLocaleString("en-US");};tick(start);
 };
 const counts=canvas.querySelector<HTMLElement>(".dcWindowCounts");
 const syncInvite=()=>{
  if(canvas.dataset.previewSource!=="fallback")return;
  const {inviteMembers,inviteOnline}=canvas.dataset;
  if(counts)counts.hidden=inviteMembers===undefined||inviteOnline===undefined;
  if(inviteMembers===undefined||inviteOnline===undefined)return;
  for(const frame of frames)cancelAnimationFrame(frame);frames.clear();
  tween('[data-preview-count="members"]',Number(inviteMembers));
  tween('[data-preview-count="online"]',Number(inviteOnline));
 };
 canvas.addEventListener("discord-invite-counts",syncInvite);
 const apply=(result:PreviewResult)=>{
  // Preserve channel focus and scroll when the same snapshot is returned.
  if(result.source==="fallback"&&canvas.dataset.previewSource==="fallback")return;
  if(result.source!=="fallback"&&canvas.dataset.previewSource===result.source&&canvas.dataset.snapshot===result.data.generatedAt)return;
  canvas.dataset.snapshot=result.data.generatedAt;
  for(const frame of frames)cancelAnimationFrame(frame);frames.clear();
  renderDiscordPreview(canvas,result.data,result.source,endpoint);
  if(counts)counts.hidden=result.source==="fallback";
  if(result.source==="fallback"&&canvas.dataset.inviteMembers!==undefined)syncInvite();
  else {
   tween('[data-preview-count="members"]',result.data.guild.members);tween('[data-preview-count="online"]',result.data.guild.online);
  }
  if(result.source==="live")lastLiveAt=Date.parse(result.data.generatedAt);else lastLiveAt=0;
  showFreshness();
 };
 const refresh=async()=>{
  if(stopped||pending||!visible||document.hidden)return;
  pending=true;controller=new AbortController();
  const result=await getPreviewData(endpoint,controller.signal);
  pending=false;
  if(!stopped&&!controller.signal.aborted)apply(result);
  if(!stopped&&visible&&!document.hidden)timer=setTimeout(refresh,60000);
 };
 const sync=()=>{clearTimeout(timer);if(!visible||document.hidden){controller?.abort();return;}showFreshness();void refresh();};
 apply({data:fallback as DiscordPreview,source:"fallback"});
 const observer=typeof IntersectionObserver==="undefined"?null:new IntersectionObserver(entries=>{visible=entries.some(e=>e.isIntersecting);sync();});observer?.observe(canvas);
 document.addEventListener("visibilitychange",sync);if(visible)void refresh();
 return()=>{canvas.removeEventListener("discord-invite-counts",syncInvite);stopped=true;controller?.abort();clearTimeout(timer);clearTimeout(freshness);for(const frame of frames)cancelAnimationFrame(frame);observer?.disconnect();document.removeEventListener("visibilitychange",sync);};
}
