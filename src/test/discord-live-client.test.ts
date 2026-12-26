import {afterEach,it,expect,vi} from "vitest";
import {readFileSync} from "node:fs";
import fixture from "../../dist/data/discord-preview.json";
import {getPreviewData,mountDiscordPreview,renderDiscordPreview} from "../lib/discordPreview";
import type {DiscordPreview} from "../../supabase/functions/discord-preview/schema";
const html=readFileSync("dist/index.html","utf8"),script=readFileSync("dist/app.js","utf8");
const data=():DiscordPreview=>({...structuredClone(fixture),generatedAt:new Date().toISOString()}) as DiscordPreview;
const mount=()=>{document.body.innerHTML=html;return document.querySelector<HTMLElement>(".dcCanvas")!;};
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();document.body.innerHTML="";});
it("silently uses the bundled sample on HTTP or schema failure",async()=>{
 const request=vi.fn().mockResolvedValueOnce(new Response(null,{status:503})).mockResolvedValueOnce(Response.json({...data(),privateUser:"leak"}));
 expect((await getPreviewData("https://example.test/preview",undefined,request)).source).toBe("fallback");
 const result=await getPreviewData("https://example.test/preview",undefined,request);expect(result.source).toBe("fallback");expect(result.data.guild.name).toBe("ClutchVela");
});
it("distinguishes fresh and cached snapshots and rejects expired data",async()=>{
 const value=data(),request=vi.fn().mockResolvedValueOnce(Response.json(value));expect((await getPreviewData("https://example.test",undefined,request)).source).toBe("live");
 value.generatedAt=new Date(Date.now()-180000).toISOString();request.mockResolvedValueOnce(Response.json(value));expect((await getPreviewData("https://example.test",undefined,request)).source).toBe("cached");
 value.generatedAt=new Date(Date.now()-400000).toISOString();request.mockResolvedValueOnce(Response.json(value));expect((await getPreviewData("https://example.test",undefined,request)).source).toBe("fallback");
});
it("allows small clock differences without extending the live badge",async()=>{
 vi.useFakeTimers();
 vi.stubGlobal("IntersectionObserver",undefined);
 const value=data();
 value.generatedAt=new Date(Date.now()+31_000).toISOString();
 const request=vi.fn(async()=>Response.json(value));
 vi.stubGlobal("fetch",request);
 const canvas=mount(),stop=mountDiscordPreview(canvas,"https://example.test/preview");
 await vi.advanceTimersByTimeAsync(0);
 expect(canvas.dataset.previewSource).toBe("live");
 await vi.advanceTimersByTimeAsync(120_000);
 expect(canvas.querySelector(".dcLiveStatus")).toHaveTextContent("Cached preview");
 stop();
 value.generatedAt=new Date(Date.now()+61_000).toISOString();
 expect((await getPreviewData("https://example.test/preview",undefined,request)).source).toBe("fallback");
});
it("times out after four seconds without retrying",async()=>{
 vi.useFakeTimers();const request=vi.fn((_url,init:RequestInit)=>new Promise<Response>((_resolve,reject)=>init.signal?.addEventListener("abort",()=>reject(Error("aborted")))));
 const result=getPreviewData("https://example.test",undefined,request);await vi.advanceTimersByTimeAsync(4000);expect((await result).source).toBe("fallback");expect(request).toHaveBeenCalledTimes(1);expect(vi.getTimerCount()).toBe(0);
});
it("renders real text safely, supports native channel buttons and preserves selection",()=>{
 const canvas=mount(),value=data();value.categories[0].channels[0].messages[0].content='<script>window.injected=true</script>';
 renderDiscordPreview(canvas,value,"live");expect(canvas).not.toHaveAttribute("aria-hidden");expect(canvas.querySelector("script")).toBeNull();expect(canvas.querySelector(".dcMessages")).toHaveTextContent("<script>");
 const button=canvas.querySelectorAll<HTMLButtonElement>(".dcChannel")[1];button.click();expect(button).toHaveAttribute("aria-pressed","true");expect(canvas.dataset.channel).toBe(button.dataset.channel);
 renderDiscordPreview(canvas,value,"live");expect(canvas.querySelector<HTMLButtonElement>('.dcChannel[aria-pressed="true"]')?.dataset.channel).toBe(button.dataset.channel);
 expect(canvas.querySelector("[data-preview-reactions]")).toBeNull();expect(canvas.querySelector(".dcRoleGroup")).toHaveTextContent("Support Staff");
});
it("polls only when onscreen, hides stale Live status and cleans up",async()=>{
 vi.useFakeTimers();let intersect:IntersectionObserverCallback=()=>{};
 vi.stubGlobal("IntersectionObserver",class{constructor(callback:IntersectionObserverCallback){intersect=callback;}observe(){}disconnect(){}});
 const request=vi.fn(async()=>Response.json(data()));vi.stubGlobal("fetch",request);
 const canvas=mount(),stop=mountDiscordPreview(canvas,"https://example.test/preview");
 expect(request).not.toHaveBeenCalled();intersect([{isIntersecting:true} as IntersectionObserverEntry],{} as IntersectionObserver);await vi.advanceTimersByTimeAsync(0);
 expect(request).toHaveBeenCalledTimes(1);expect(canvas.querySelector(".dcLiveStatus")).toHaveTextContent("Live");
 intersect([{isIntersecting:false} as IntersectionObserverEntry],{} as IntersectionObserver);await vi.advanceTimersByTimeAsync(121000);expect(request).toHaveBeenCalledTimes(1);expect(canvas.querySelector(".dcLiveStatus")).toHaveTextContent("Cached preview");
 intersect([{isIntersecting:true} as IntersectionObserverEntry],{} as IntersectionObserver);await vi.advanceTimersByTimeAsync(0);expect(request).toHaveBeenCalledTimes(2);
 stop();await vi.advanceTimersByTimeAsync(121000);expect(request).toHaveBeenCalledTimes(2);expect(vi.getTimerCount()).toBe(0);
});
it("disables simulated reactions and typing when live or sample DTO rendering takes over",async()=>{
 vi.useFakeTimers();vi.stubGlobal("IntersectionObserver",undefined);const canvas=mount();
 expect(script).not.toContain("mountPreviewActivity");
 renderDiscordPreview(canvas,data(),"live");await vi.advanceTimersByTimeAsync(60000);
 expect(canvas.querySelector(".dcVerificationReaction")).toHaveTextContent("420");expect(canvas.querySelector<HTMLElement>(".dcTyping")?.hidden).toBe(true);
});

it("never presents sample activity totals as real Discord counts",async()=>{
 vi.useFakeTimers();vi.stubGlobal("IntersectionObserver",undefined);vi.stubGlobal("fetch",vi.fn().mockRejectedValue(Error("offline")));
 const canvas=mount(),stop=mountDiscordPreview(canvas,"https://example.test/preview");await vi.advanceTimersByTimeAsync(700);
 expect(canvas.querySelector("[data-member-total]")).toBeNull();
 expect(canvas.querySelector(".dcWindowCounts,[data-preview-count]")).toBeNull();
 expect(canvas.querySelector(".dcLiveStatus")).toHaveTextContent("Example preview");
 expect(document.querySelectorAll("[data-member-total]").length).toBeGreaterThan(0);stop();
});

it("keeps the public invite counts and selected channel on failed bot refreshes",async()=>{
 vi.useFakeTimers();vi.stubGlobal("IntersectionObserver",undefined);
 const canvas=mount();
 vi.stubGlobal("fetch",vi.fn(async()=>new Response(null,{status:404})));
 const stop=mountDiscordPreview(canvas,"https://example.test/preview");
 const {mountDiscordStats}=await import("../lib/communityStats");
 vi.stubGlobal("fetch",vi.fn(async()=>Response.json({approximate_member_count:231,approximate_presence_count:19,guild:{name:"Guild"},channel:{name:"feedback"}})));
 const stopStats=mountDiscordStats(document,"https://discord.gg/example");
 const feedback=canvas.querySelector<HTMLButtonElement>('[data-channel="sample-feedback"]')!;
 feedback.click();feedback.focus();
 await vi.advanceTimersByTimeAsync(61000);
 expect(document.activeElement).toBe(feedback);
 expect(canvas.querySelector(".dcWindowCounts,[data-preview-count]")).toBeNull();
 expect(canvas.querySelectorAll(".dcCategory")).toHaveLength(4);
 expect(document.querySelector(".joinRoster [data-member-total]")).toHaveTextContent("231");
 expect(document.querySelectorAll("[data-presence-total]")).toHaveLength(2);
 for(const count of document.querySelectorAll("[data-presence-total]"))expect(count).toHaveTextContent("19");
 expect(document.querySelector(".dcDestination")).toHaveTextContent("Opens Guild in #feedback");
 expect(canvas.querySelector(".dcLiveStatus")).toHaveTextContent("Example preview");
 stopStats();stop();
});

it("keeps the window interactive without an endpoint and never labels example posts live",async()=>{
 vi.useFakeTimers();
 const request=vi.fn();
 vi.stubGlobal("fetch",request);
 const canvas=mount(),stop=mountDiscordPreview(canvas,"");
 try{
  expect(canvas).toHaveAttribute("aria-label","Discord channel preview");
  expect(canvas.querySelector(".dcLiveStatus")).toHaveTextContent("Example preview");
  const channel=canvas.querySelector<HTMLButtonElement>('[data-channel="sample-feedback"]')!;
  channel.click();
  await vi.advanceTimersByTimeAsync(61000);
  expect(canvas.querySelector(".dcPicker")).toHaveValue("sample-feedback");
  expect(canvas.querySelector(".dcMessages")).toHaveTextContent("Read player feedback");
  expect(request).not.toHaveBeenCalled();
  expect(vi.getTimerCount()).toBe(0);
 }finally{stop()}
});

it("lets mobile users choose the same channels as the desktop sidebar",()=>{
 const canvas=mount();
 renderDiscordPreview(canvas,data(),"fallback");
 const picker=canvas.querySelector<HTMLSelectElement>(".dcPicker")!;
 expect(picker.value).toBe("sample-verify");
 picker.value="sample-feedback";
 picker.dispatchEvent(new Event("change"));
 expect(canvas.querySelector(".dcChannelTitle")).toHaveTextContent("feedback");
 expect(canvas.querySelector('.dcChannel[aria-pressed="true"]')).toHaveTextContent("feedback");
 canvas.querySelector<HTMLButtonElement>(".dcChannel")!.click();
 expect(picker.value).toBe("sample-verify");
});

it("keeps a channel guide without duplicate totals or sample posts when no channels are public",()=>{
 const canvas=mount(),value=data();
 value.categories=[];
 value.groups=[{name:"EloKing",color:"#ff5544",count:6,members:[]}];
 renderDiscordPreview(canvas,value,"live");
 expect(canvas.querySelector(".dcRoleTotal")).toHaveTextContent("EloKing — 6");
 expect(canvas.querySelector(".dcMessages")).toHaveTextContent("Channel guide");
 expect(canvas.querySelector(".dcVerificationPost,.dcMember,.dcGuideStats")).toBeNull();
 canvas.querySelector<HTMLButtonElement>('[data-channel="sample-feedback"]')!.click();
 expect(canvas.querySelector(".dcMessages")).toHaveTextContent("Read player feedback");
 expect(value.categories).toEqual([]);
});

it("opens public announcements first when there are posts",()=>{
 const canvas=mount(),value=data();
 const first=value.categories[0].channels[0];
 value.categories[0].channels.push({...first,id:"999",name:"📢 ┋ announcements"});
 renderDiscordPreview(canvas,value,"live");
 expect(canvas.dataset.channel).toBe("999");
});

it("keeps the mobile member toggle through a live update and returns to chat on Escape",()=>{
 const canvas=mount(),value=data();
 value.categories=[];
 renderDiscordPreview(canvas,value,"live");
 const toggle=canvas.querySelector<HTMLButtonElement>(".dcRosterToggle")!;
 toggle.click();
 renderDiscordPreview(canvas,value,"live");
 expect(canvas.querySelectorAll(".dcRosterToggle")).toHaveLength(1);
 expect(toggle).toHaveAttribute("aria-expanded","true");
 expect(canvas.querySelectorAll(".dcMembers .dcMember").length).toBeGreaterThan(0);
 toggle.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true,cancelable:true}));
 expect(toggle).toHaveAttribute("aria-expanded","false");
 expect(toggle).toHaveTextContent("Members");
});

it("loads older messages before the oldest post, with independent author and roster colors",async()=>{
 const canvas=mount(),value=data();
 const source=value.categories[0].channels[0].messages[0];
 source.author.color="#cc9900";
 value.groups[0].members[0].color="#cc9900";
 value.categories=[{name:"Reviews",channels:[{id:"320",name:"feedback",kind:"text",messages:Array.from({length:5},(_,i)=>({...source,id:String(i+500)}))}]}];
 const request=vi.fn().mockResolvedValue(Response.json([{...source,id:"499",content:"Older feedback"}]));
 vi.stubGlobal("fetch",request);
 renderDiscordPreview(canvas,value,"live","https://example.test/preview");
 canvas.querySelector<HTMLButtonElement>(".dcOlder")!.click();
 await vi.waitFor(()=>expect(canvas.querySelectorAll(".dcVerificationPost")).toHaveLength(6));
 expect(request.mock.calls[0][0].toString()).toContain("?channel=320&before=500");
 expect(canvas.querySelector(".dcVerificationPost")).toHaveTextContent("Older feedback");
 expect(canvas.querySelector(".dcOlder")).toBeNull();
 expect(canvas.querySelector(".dcMember b")).toHaveStyle({color:"#cc9900"});
 expect(canvas.querySelector(".dcPostAuthor")).toHaveStyle({color:"#cc9900"});
});

it("searches all public members, keeps full names and preserves the filter on refresh",()=>{
 const canvas=mount(),value=data();
 const members=Array.from({length:154},(_,i)=>({...value.groups[0].members[0],name:"A very long player name "+i}));
 value.groups=[{name:"Customer",members,count:members.length,color:"#000000"}];
 renderDiscordPreview(canvas,value,"live");
 expect(canvas.querySelectorAll(".dcMember")).toHaveLength(154);
 const search=canvas.querySelector<HTMLInputElement>(".dcMemberSearch")!;
 search.value="PLAYER NAME 153";
 search.dispatchEvent(new Event("input"));
 search.focus();
 renderDiscordPreview(canvas,value,"live");
 expect(document.activeElement).toBe(search);
 expect(canvas.querySelectorAll(".dcMember:not([hidden])")).toHaveLength(1);
 expect(canvas.querySelector(".dcMember:not([hidden]) b")).toHaveTextContent(members[153].name);
});
it("cycles approved human profiles on the rings and removes them on cleanup",async()=>{
 vi.useFakeTimers();vi.stubGlobal("IntersectionObserver",undefined);
 const value=data(),canvas=mount();
 value.categories=[];
 const members=Array.from({length:19},(_,i)=>({...value.groups[0].members[0],bot:false,name:"Profile "+i}));
 value.groups[0].members=members;value.groups[0].count=members.length;
 value.groups.splice(1,1,{name:"Bots",members:[{name:"Robot",avatar:null,bot:true}],count:1,color:"#000000"});
 vi.stubGlobal("fetch",vi.fn(async()=>Response.json(value)));
 const stop=mountDiscordPreview(canvas,"https://example.test/preview");
 await vi.advanceTimersByTimeAsync(0);
 expect(document.querySelectorAll(".orbitAvatar:enabled")).toHaveLength(16);
 expect(document.querySelector(".orbitAvatar[title=Robot]")).toBeNull();
 await vi.advanceTimersByTimeAsync(12000);
 expect(document.querySelector(".orbitAvatar")).toHaveAttribute("title","Profile 16");
 canvas.scrollIntoView=vi.fn();
 document.querySelector<HTMLButtonElement>(".orbitAvatar")!.click();
 expect(canvas.querySelector(".dcMemberSearch")).toHaveValue("Profile 16");
 stop();
 expect(document.querySelector(".orbitAvatar")).toBeNull();
 expect(vi.getTimerCount()).toBe(0);
});

it("rejects chat content on the public directory route and allows a cold directory load",async()=>{
 vi.useFakeTimers();
 const url="https://example.test/preview?directory=1";
 const request=vi.fn().mockResolvedValueOnce(Response.json(data()));
 expect((await getPreviewData(url,undefined,request)).source).toBe("fallback");
 const value=data();
 value.categories=[];
 request.mockImplementationOnce((_url,init:RequestInit)=>new Promise((resolve,reject)=>{
  init.signal?.addEventListener("abort",()=>reject(Error("timeout")));
  setTimeout(()=>resolve(Response.json(value)),5100);
 }));
 const result=getPreviewData(url,undefined,request);
 await vi.advanceTimersByTimeAsync(5100);
 expect((await result).source).toBe("live");
});
