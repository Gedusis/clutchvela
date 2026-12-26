import type {DiscordPreview, PreviewChannel, PreviewMessage, PreviewPerson} from "./schema.ts";
import {historyPageSize,discordImage, isDiscordPreview} from "./schema.ts";
import {mirrorChannels,mirrorGuild,previewConfig} from "./config.ts";
export interface Role {id: string; name: string; permissions: string; position: number; hoist: boolean; color: number}
export interface Overwrite {id: string; type: number; allow: string; deny: string}
export interface Channel {id: string; name: string; type: number; position: number; parent_id?: string | null; nsfw?: boolean; permission_overwrites?: Overwrite[]}
export interface Member {nick?: string | null; roles: string[]; user: {id: string; username: string; global_name?: string | null; avatar?: string | null; bot?: boolean}}
export interface RawMessage {id?:string;author: Member["user"]; webhook_id?: string; content?: string; timestamp: string; embeds?: {title?: string; description?: string; color?: number; fields?: {name: string; value: string}[]; image?: {url?: string}}[]; attachments?: {url: string; content_type?: string}[]; reactions?: {emoji: {name?: string}; count: number}[]}
const VIEW=1024n, HISTORY=65536n, ADMIN=8n;
const excluded=/ticket|support|staff|admin|mod|log|private|transcript|booster-chat|coach-chat/i;
const customer=/customer|client|buyer|member|verified|server.?boost|^boost$|everyone/i;
const staff=/support|staff|admin|moderator|^mod$|coach|booster|developer|owner|manager/i;
const bits=(x: unknown) => typeof x==="string"&&/^\d+$/.test(x)?BigInt(x):null;
function permissions(base: bigint, overwrites: Overwrite[] | undefined, guild: string): bigint | null {
 if(!Array.isArray(overwrites)||overwrites.some(o=>typeof o.id!=="string"||![0,1].includes(o.type)||bits(o.allow)===null||bits(o.deny)===null))return null;
 const rows=overwrites.filter(o=>o.id===guild&&o.type===0);
 if(rows.length>1)return null;
 const row=rows[0];return row?(base&~bits(row.deny)!)|bits(row.allow)!:base;
}
const bareName=(name:string)=>name.normalize("NFKC").toLowerCase().replace(/^[^\p{L}\p{N}]+/u,"").trim();
function approvedPair(key:string,category:string,id:string){
 if(!Object.prototype.hasOwnProperty.call(mirrorChannels,key))return false;
 const [parent,pinned]=mirrorChannels[key];
 return parent===category&&pinned===id;
}

/** Recheck the public feed against the same directory before allowing posts or history. */
export function approvedCategories(categories:DiscordPreview["categories"]){
 const all=categories.flatMap(c=>c.channels);
 return categories.map(category=>{
  const parent=bareName(category.name);
  if(categories.some(c=>c!==category&&bareName(c.name)===parent))return {...category,channels:[]};
  const channels=category.channels.filter(ch=>{
   const key=bareName(ch.name);
   if(!approvedPair(key,parent,ch.id)||ch.kind==="voice")return false;
   if(previewConfig.excludeChannelNames.includes(ch.name)||previewConfig.excludeChannelIds.includes(ch.id))return false;
   return !all.some(other=>other!==ch&&(other.id===ch.id||bareName(other.name)===key));
  });
  return {...category,channels};
 }).filter(c=>c.channels.length>0);
}

function mirrorKey(c:Channel,channels:Channel[],guild:string){
 if(guild!==mirrorGuild||![0,5].includes(c.type)||c.nsfw!==false||excluded.test(c.name))return;
 const key=bareName(c.name);
 const parent=channels.find(p=>p.id===c.parent_id&&p.type===4);
 if(!parent||parent.nsfw===true||excluded.test(parent.name))return;
 const category=bareName(parent.name);
 if(!approvedPair(key,category,c.id))return;
 if(channels.some(p=>p.type===4&&p.id!==parent.id&&bareName(p.name)===category))return;
 if(channels.some(other=>other.id!==c.id&&bareName(other.name)===key))return;
 return key;
}
/** Conservative: a category denial cannot be promoted by a child. Unsynced children also need their own permission. */
export function publicChannel(channel: Channel, channels: Channel[], roles: Role[], guild: string): boolean {
 if(![0,2,5].includes(channel.type)||channel.nsfw!==false||excluded.test(channel.name)||previewConfig.excludeChannelNames.includes(channel.name)||previewConfig.excludeChannelIds.includes(channel.id))return false;
 if(guild===mirrorGuild)return !!mirrorKey(channel,channels,guild);
 const everyone=roles.find(r=>r.id===guild),base=bits(everyone?.permissions);
 if(base===null)return false;
 const need=channel.type===2?VIEW:VIEW|HISTORY;
 const allowed=(value: bigint|null)=>value!==null&&((value&ADMIN)!==0n||(value&need)===need);
 if(channel.parent_id){const category=channels.find(c=>c.id===channel.parent_id&&c.type===4);if(!category||category.nsfw===true||excluded.test(category.name)||!allowed(permissions(base,category.permission_overwrites,guild)))return false;}
 return allowed(permissions(base,channel.permission_overwrites,guild));
}
export function makePreview(roles: Role[], channels: Channel[], members: Member[], messages: Map<string, RawMessage[]>, counts: {members: number; online: number}, guild: string, now: number, secrets: string[]=[]): DiscordPreview {
 const clean=(value: unknown,max=800) => {
  let result=typeof value==="string"?value:"";
  for(const secret of secrets)if(secret)result=result.split(secret).join("[redacted]");
  return result.replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi,"[email]").replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g,"[address]").replace(/\b[0-9a-f]{0,4}(?::[0-9a-f]{0,4}){3,7}\b/gi,"[address]").replace(/\b\d{17,20}\b/g,"[reference]").split("").filter(ch=>ch.charCodeAt(0)>=32||[9,10,13].includes(ch.charCodeAt(0))).join("").slice(0,max);
 };
 const publicRoles=roles.filter(r=>r.hoist&&staff.test(r.name)&&!customer.test(r.name)).sort((a,b)=>b.position-a.position||a.id.localeCompare(b.id));
 const customerIds=new Set(roles.filter(r=>customer.test(r.name)&&r.id!==guild).map(r=>r.id));
 const isCustomer=(m: Member)=>m.roles.some(id=>customerIds.has(id));
 // Roster eligibility is separate from permission to publish posts and mentions.
 const staffMembers=members.filter(m=>!isCustomer(m)&&m.roles.some(id=>publicRoles.some(r=>r.id===id)));
 const staffById=new Map(staffMembers.map(m=>[m.user.id,m]));
 const publicChannels=channels.filter(c=>publicChannel(c,channels,roles,guild)).sort((a,b)=>a.position-b.position||a.id.localeCompare(b.id));
 const mentionText=(value: unknown,max=800)=>clean((typeof value==="string"?value:"").replace(/<@!?(\d+)>/g,(_match,id)=>{const m=staffById.get(id);return m?"@"+(m.nick||m.user.global_name||m.user.username):"@member"}).replace(/<@&(\d+)>/g,(_match,id)=>{const role=publicRoles.find(r=>r.id===id);return role?"@"+role.name:"@community"}).replace(/<#(\d+)>/g,(_match,id)=>{const channel=publicChannels.find(c=>c.id===id);return channel?"#"+channel.name:"#channel"}).replace(/<a?:([\w-]+):\d+>/g,":$1:"),max);
 // Discord hoists a role independently of the first role with a color.
 const ordered=[...roles].sort((a,b)=>b.position-a.position||a.id.localeCompare(b.id));
 const byUser=new Map(members.map(m=>[m.user.id,m]));
 const person=(user: Member["user"],nick?: string|null): PreviewPerson=>{
  const avatar=user.avatar&&/^[a-zA-Z0-9_]+$/.test(user.avatar)&&/^\d+$/.test(user.id)?"https://cdn.discordapp.com/avatars/"+user.id+"/"+user.avatar+".png?size=64":null;
  const profile=byUser.get(user.id);
  const colored=ordered.find(r=>r.color!==0&&profile?.roles.includes(r.id));
  return {...(guild===mirrorGuild?{color:hex(colored?.color??0)}:{}),name:clean(nick||profile?.nick||user.global_name||user.username,100),avatar,bot:!!user.bot};
 };
 const hex=(color: number)=>"#"+Math.max(0,Math.min(0xffffff,color||0)).toString(16).padStart(6,"0");
 const mapMessage=(raw: RawMessage,mirrored:boolean): PreviewMessage | null=>{
  const member=staffById.get(raw.author.id);
  if(!mirrored&&!raw.author.bot&&!raw.webhook_id&&!member)return null;
  const images=[...(raw.attachments||[]).filter(a=>a.content_type?.startsWith("image/")).map(a=>a.url),...(raw.embeds||[]).map(e=>e.image?.url)];
  return {...(raw.id?{id:raw.id}:{}),author:person(raw.author,member?.nick),content:mentionText(raw.content),timestamp:raw.timestamp,embeds:(raw.embeds||[]).slice(0,3).map(e=>({title:mentionText(e.title,256),description:mentionText(e.description),color:hex(e.color||0),fields:(e.fields||[]).slice(0,8).map(f=>({name:mentionText(f.name,100),value:mentionText(f.value,400)}))})),image:images.find(discordImage)||null,reactions:(raw.reactions||[]).slice(0,8).map(r=>({emoji:clean(r.emoji.name||"✓",48),count:r.count}))};
 };
 const categories: DiscordPreview["categories"]=[];
 const parents=[...channels.filter(c=>c.type===4).sort((a,b)=>a.position-b.position),{id:"",name:"",position:-1}];
 parents.sort((a,b)=>a.position-b.position);
 for(const parent of parents){
  const rows=publicChannels.filter(c=>(c.parent_id||"")===parent.id).map((c): PreviewChannel=>({id:c.id,name:clean(c.name,100),kind:c.type===2?"voice":c.type===5?"announcement":"text",messages:c.type===2?[]:(messages.get(c.id)||[]).slice(0,historyPageSize).map(raw=>mapMessage(raw,guild===mirrorGuild)).filter((m): m is PreviewMessage=>!!m).reverse()}));
  if(rows.length)categories.push({name:clean(parent.name,100),channels:rows});
 }
 const groups=publicRoles.map(role=>{
  const people=staffMembers.filter(m=>publicRoles.find(r=>m.roles.includes(r.id))?.id===role.id);
  return {name:clean(role.name,100),color:hex(role.color),count:people.length,members:people.slice(0,24).map(m=>person(m.user,m.nick))};
 }).filter(g=>g.count>0);
 // When the public roster is empty, show only aggregate role totals.
 // These totals never grant message visibility.
 if(guild!==mirrorGuild&&!groups.length){
  for(const name of ["Owner","Co-Owner","EloKing","Support Staff"]){
   const role=roles.find(r=>r.name===name);
   if(!role)continue;
   const count=members.filter(m=>!m.user.bot&&m.roles.includes(role.id)).length;
   if(count)groups.push({name,color:hex(role.color),count,members:[]});
  }
 }
 // This guild's exact Customer role is public in the roster. Never use
 // the broad customer matcher to publish names or grant access to posts.
 const customerRoles=roles.filter(r=>r.name==="Customer");
 const listedRole=guild===mirrorGuild&&customerRoles.length===1?customerRoles[0]:undefined;
 const optIn=roles.filter(r=>r.name==="Website Preview");
 if(guild!==mirrorGuild&&optIn.length===1){
  const featured=members.filter(m=>!m.user.bot&&!staffById.has(m.user.id)&&m.roles.includes(optIn[0].id));
  const teamRoles=["Owner","Co-Owner","EloKing","Support Staff"].map(name=>roles.find(r=>r.name===name));
  const directory=new Map<Role|undefined,Member[]>();
  for(const m of featured){
   const role=teamRoles.find(r=>r&&m.roles.includes(r.id));
   if(!directory.has(role))directory.set(role,[]);
   directory.get(role)!.push(m);
  }
  for(const [role,people] of directory){
   const name=role?.name??"Community members";
   let group=groups.find(g=>g.name===name);
   if(!group){
    group={name,color:hex(role?.color??optIn[0].color),count:people.length,members:[]};
    groups.push(group);
   }else if(group.members.length){
    group.count+=people.length;
   }
   for(const m of people.slice(0,24-group.members.length))group.members.push(person(m.user,m.nick));
  }
 }
 if(guild===mirrorGuild){
  const featuredRole=optIn.length===1?optIn[0]:undefined;
  const roster=members.filter(m=>m.user.bot?roles.some(r=>r.name==="Bots"&&m.roles.includes(r.id)):
   staffById.has(m.user.id)||(listedRole&&m.roles.includes(listedRole.id))||(featuredRole&&m.roles.includes(featuredRole.id)));
  const headings=ordered.filter(r=>r.hoist&&["Owner","Co-Owner","EloKing","Support Staff","Bots","Customer"].includes(r.name));
  groups.length=0;
  const seen=new Set<string>();
  for(const heading of [...headings,undefined]){
   const people=roster.filter(m=>!seen.has(m.user.id)&&(!heading||m.roles.includes(heading.id)));
   if(!people.length)continue;
   for(const m of people)seen.add(m.user.id);
   const entries=people.map(m=>person(m.user,m.nick)).sort((a,b)=>a.name.localeCompare(b.name,"en",{sensitivity:"base"}));
   groups.push({name:heading?.name??"Community members",color:hex(heading?.color??0),count:people.length,members:entries.slice(0,heading?.name==="Customer"?1000:24)});
  }
 }
 const data: DiscordPreview={version:1,generatedAt:new Date(now).toISOString(),guild:{name:"ClutchVela",...counts},categories,groups,customersCount:listedRole?0:members.filter(isCustomer).length};
 if(!isDiscordPreview(data))throw Error("Invalid preview");
 return data;
}
