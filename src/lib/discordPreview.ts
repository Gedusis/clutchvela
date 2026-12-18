import fallback from "../../dist/data/discord-preview.json";
import {discordImage,isDiscordPreview} from "../../supabase/functions/discord-preview/schema";
import type {DiscordPreview,PreviewPerson,PreviewChannel} from "../../supabase/functions/discord-preview/schema";
export type PreviewResult={data:DiscordPreview;source:"live"|"cached"|"fallback"};
export async function getPreviewData(endpoint: string, signal?: AbortSignal, request: typeof fetch=fetch): Promise<PreviewResult> {
 if(!isDiscordPreview(fallback))throw Error("Invalid bundled preview");
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),4000);
 const abort=()=>controller.abort();signal?.addEventListener("abort",abort,{once:true});
 try{
  if(signal?.aborted)throw Error("Stopped");
  if(!endpoint)throw Error("Not configured");
  const response=await request(endpoint,{method:"GET",credentials:"omit",referrerPolicy:"no-referrer",signal:controller.signal,cache:"no-store"});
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
 if(person.avatar&&discordImage(person.avatar)){const img=el("img");img.src=person.avatar;img.alt="";img.loading="lazy";img.referrerPolicy="no-referrer";img.addEventListener("error",()=>img.remove(),{once:true});node.append(img);}
 if(person.status){const dot=el("i","dcOnlineDot");dot.dataset.presence=person.status;node.append(dot);}
 return node;
}
export function renderDiscordPreview(canvas:HTMLElement,data:DiscordPreview,source:PreviewResult["source"]){
 const previous=canvas.dataset.channel;
 const sidebar=canvas.querySelector<HTMLElement>(".dcChannels")!,roster=canvas.querySelector<HTMLElement>(".dcMembers")!,messages=canvas.querySelector<HTMLElement>(".dcMessages")!;
 canvas.removeAttribute("aria-hidden");canvas.setAttribute("role","region");canvas.setAttribute("aria-label","ClutchVela Discord preview");
 canvas.dataset.previewSource=source;
 canvas.dispatchEvent(new Event("discord-preview-data"));
 sidebar.replaceChildren();roster.replaceChildren();
 const channels=data.categories.flatMap(c=>c.channels);
 const choose=(channel:PreviewChannel)=>{
  canvas.dataset.channel=channel.id;
  for(const button of sidebar.querySelectorAll<HTMLButtonElement>("button")){const active=button.dataset.channel===channel.id;button.classList.toggle("is-selected",active);button.setAttribute("aria-pressed",String(active));}
  const title=canvas.querySelector(".dcChannelTitle b");if(title)title.textContent=channel.name;
  messages.replaceChildren();
  const welcome=el("div","dcWelcome");welcome.append(el("span","dcWelcomeMark",channel.kind==="voice"?"◖":"#"),el("h3","","Welcome to ClutchVela"));messages.append(welcome);
  if(!channel.messages.length)messages.append(el("p","",channel.kind==="voice"?"Voice channel · join the server to participate.":source==="fallback"?"Example preview · join the server to view this channel.":"Join the server to view more in this channel."));
  for(const message of channel.messages){
   const post=el("article","dcVerificationPost"),body=el("div"),author=el("div","dcPostAuthor",message.author.name);
   post.append(avatar(message.author),body);
   if(message.author.bot)author.append(el("small","","APP"));
   const date=el("time","",new Intl.DateTimeFormat(document.documentElement.lang||"en",{dateStyle:"medium",timeStyle:"short"}).format(new Date(message.timestamp)));date.dateTime=message.timestamp;author.append(date);body.append(author);
   if(message.content)body.append(el("p","",message.content));
   for(const embed of message.embeds){const box=el("div","dcLiveEmbed");box.style.borderLeftColor=embed.color;if(embed.title)box.append(el("b","",embed.title));if(embed.description)box.append(el("p","",embed.description));for(const field of embed.fields){box.append(el("b","",field.name),el("p","",field.value));}body.append(box);}
   if(message.image){const img=el("img","dcMessageImage");img.src=message.image;img.alt="Discord message image";img.loading="lazy";img.referrerPolicy="no-referrer";body.append(img);}
   for(const reaction of message.reactions){const pill=el("span","dcVerificationReaction");pill.append(el("span","",reaction.emoji),el("b","",reaction.count.toLocaleString()));body.append(pill);}
   messages.append(post);
  }
 };
 for(const category of data.categories){
  if(category.name)sidebar.append(el("div","dcCategory","⌄ "+category.name));
  for(const channel of category.channels){const button=el("button","dcChannel");button.type="button";button.dataset.channel=channel.id;button.append(el("i","dcChannelHash",channel.kind==="voice"?"◖":"#"),el("span","",channel.name));button.addEventListener("click",()=>choose(channel));sidebar.append(button);}
 }
 for(const group of data.groups){
  roster.append(el("div","dcRoleGroup",group.name+" — "+group.count));
  for(const member of group.members){const row=el("div","dcMember"),name=el("b","",member.name);name.style.color=group.color==="#000000"?"var(--dc-text)":group.color;const text=el("span");text.append(name);if(member.bot)text.append(el("small","","APP"));row.append(avatar(member),text);roster.append(row);}
 }
 if(data.customersCount)roster.append(el("div","dcRoleGroup","Community — "+data.customersCount.toLocaleString()));
 if(source==="fallback")roster.prepend(el("div","dcRoleGroup","Example preview"));
 const selected=channels.find(c=>c.id===previous)||channels.find(c=>/verify|welcome/i.test(c.name))||channels[0];
 if(selected)choose(selected);else{messages.replaceChildren(el("p","","No public preview channels. Join the server to view channels."));const title=canvas.querySelector(".dcChannelTitle b");if(title)title.textContent="ClutchVela";}
}
/** Poll only while visible, with one request at a time; the browser never receives a bot credential. */
export function mountDiscordPreview(canvas:HTMLElement,endpoint:string){
 let stopped=false,visible=typeof IntersectionObserver==="undefined",pending=false,timer:ReturnType<typeof setTimeout>,freshness:ReturnType<typeof setTimeout>,controller:AbortController|undefined;
 let lastLiveAt=0;const frames=new Set<number>();
 // Own the window counters so the legacy invite refresher cannot overwrite fallback or tween frames.
 for(const [attribute,key] of [["data-member-total","members"],["data-presence-total","online"]]){
  const node=canvas.querySelector<HTMLElement>("["+attribute+"]");
  if(node){node.removeAttribute(attribute);node.dataset.previewCount=key;node.removeAttribute("data-status");node.removeAttribute("title");}
 }
 const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
 const indicator=el("span","dcLiveStatus","Example preview");canvas.querySelector(".dcTitlebar")?.append(indicator);
 const showFreshness=()=>{clearTimeout(freshness);const live=lastLiveAt>0&&Date.now()-lastLiveAt<120000;indicator.textContent=live?"Live":canvas.dataset.previewSource==="fallback"?"Example preview":"Cached preview";indicator.classList.toggle("is-live",live);if(live)freshness=setTimeout(showFreshness,Math.max(1,120000-(Date.now()-lastLiveAt)));};
 const tween=(selector:string,value:number)=>{
  const node=canvas.querySelector<HTMLElement>(selector);if(!node)return;
  const from=Number(node.textContent?.replace(/,/g,""));
  if(reduced.matches||!Number.isFinite(from)||from===value){node.textContent=value.toLocaleString("en-US");return;}
  const start=performance.now();
  const tick=(now:number)=>{const progress=reduced.matches?1:Math.min(1,(now-start)/650);node.textContent=Math.round(from+(value-from)*(1-Math.pow(1-progress,3))).toLocaleString("en-US");if(progress<1&&!stopped&&!document.hidden&&visible){const id=requestAnimationFrame(t=>{frames.delete(id);tick(t);});frames.add(id);}else node.textContent=value.toLocaleString("en-US");};tick(start);
 };
 const apply=(result:PreviewResult)=>{
  for(const frame of frames)cancelAnimationFrame(frame);frames.clear();
  renderDiscordPreview(canvas,result.data,result.source);
  // Outside counters still use the public invite; this window labels fallback numbers as examples.
  tween('[data-preview-count="members"]',result.data.guild.members);tween('[data-preview-count="online"]',result.data.guild.online);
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
 return()=>{stopped=true;controller?.abort();clearTimeout(timer);clearTimeout(freshness);for(const frame of frames)cancelAnimationFrame(frame);observer?.disconnect();document.removeEventListener("visibilitychange",sync);};
}
