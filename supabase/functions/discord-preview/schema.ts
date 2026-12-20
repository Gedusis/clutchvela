export const historyPageSize=25;
/** Public DTO only. This module is safe to import in the browser. */
export interface PreviewPerson { color?: string; name: string; avatar: string | null; bot: boolean; status?: "online" | "idle" | "dnd" }
export interface PreviewEmbed { title: string; description: string; color: string; fields: {name: string; value: string}[] }
export interface PreviewMessage { id?: string; author: PreviewPerson; content: string; timestamp: string; embeds: PreviewEmbed[]; image: string | null; reactions: {emoji: string; count: number}[] }
export interface PreviewChannel { id: string; name: string; kind: "text" | "announcement" | "voice"; messages: PreviewMessage[] }
export interface DiscordPreview { version: 1; generatedAt: string; guild: {name: "ClutchVela"; members: number; online: number}; categories: {name: string; channels: PreviewChannel[]}[]; groups: {name: string; color: string; count: number; members: PreviewPerson[]}[]; customersCount: number }
const object=(x: unknown): x is Record<string, unknown> => !!x && typeof x==="object" && !Array.isArray(x);
const exact=(x: Record<string, unknown>, keys: string[]) => Object.keys(x).every(k=>keys.includes(k));
const text=(x: unknown, max=800): x is string => typeof x==="string" && x.length<=max && !/<@!?\d+>|<@&\d+>|<#\d+>|\b\d{17,20}\b/.test(x);
const count=(x: unknown): x is number => Number.isSafeInteger(x) && (x as number)>=0;
const color=(x: unknown): x is string => typeof x==="string" && /^#[0-9a-f]{6}$/i.test(x);
export function discordImage(x: unknown): x is string {
 if(typeof x!=="string"||x.length>1200)return false;
 try { const u=new URL(x); return u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&["cdn.discordapp.com","media.discordapp.net"].includes(u.hostname)&&/^\/(avatars|guilds|embed\/avatars|attachments)\//.test(u.pathname)&&/\.(png|jpe?g|webp|gif)$/i.test(u.pathname); }catch{return false;}
}
const image=(x: unknown)=>x===null||discordImage(x);
const date=(x: unknown)=>typeof x==="string"&&x.length<=40&&Number.isFinite(Date.parse(x));
const person=(x: unknown): boolean => object(x)&&exact(x,["name","avatar","bot","status","color"])&&(x.color===undefined||color(x.color))&&text(x.name,100)&&image(x.avatar)&&typeof x.bot==="boolean"&&(x.status===undefined||["online","idle","dnd"].includes(String(x.status)));
const embed=(x: unknown): boolean => object(x)&&exact(x,["title","description","color","fields"])&&text(x.title,256)&&text(x.description)&&color(x.color)&&Array.isArray(x.fields)&&x.fields.length<=8&&x.fields.every(f=>object(f)&&exact(f,["name","value"])&&text(f.name,100)&&text(f.value,400));
export const isPreviewMessage=(x: unknown): x is PreviewMessage => object(x)&&exact(x,["id","author","content","timestamp","embeds","image","reactions"])&&(x.id===undefined||typeof x.id==="string"&&/^\d{1,20}$/.test(x.id))&&person(x.author)&&text(x.content)&&date(x.timestamp)&&image(x.image)&&Array.isArray(x.embeds)&&x.embeds.length<=3&&x.embeds.every(embed)&&Array.isArray(x.reactions)&&x.reactions.length<=8&&x.reactions.every(r=>object(r)&&exact(r,["emoji","count"])&&text(r.emoji,48)&&count(r.count));
export function isDiscordPreview(x: unknown): x is DiscordPreview {
 return object(x)&&exact(x,["version","generatedAt","guild","categories","groups","customersCount"])&&x.version===1&&date(x.generatedAt)&&object(x.guild)&&exact(x.guild,["name","members","online"])&&x.guild.name==="ClutchVela"&&count(x.guild.members)&&count(x.guild.online)&&count(x.customersCount)&&Array.isArray(x.categories)&&x.categories.length<=50&&x.categories.every(c=>object(c)&&exact(c,["name","channels"])&&text(c.name,100)&&Array.isArray(c.channels)&&c.channels.length<=50&&c.channels.every(ch=>object(ch)&&exact(ch,["id","name","kind","messages"])&&typeof ch.id==="string"&&/^(?:\d{1,20}|sample-[a-z-]+)$/.test(ch.id)&&text(ch.name,100)&&["text","announcement","voice"].includes(String(ch.kind))&&Array.isArray(ch.messages)&&ch.messages.length<=historyPageSize&&ch.messages.every(isPreviewMessage)))&&Array.isArray(x.groups)&&x.groups.length<=100&&x.groups.every(g=>object(g)&&exact(g,["name","color","count","members"])&&text(g.name,100)&&color(g.color)&&count(g.count)&&Array.isArray(g.members)&&g.members.length<=(g.name==="Customer"?1000:24)&&g.members.every(person));
}
