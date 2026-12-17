import {readFileSync} from 'node:fs';
import {afterEach,expect,it,vi} from 'vitest';
import {mountDiscordStats} from '@/lib/communityStats';

const html=readFileSync('dist/index.html','utf8');
const script=readFileSync('dist/app.js','utf8');
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();document.body.innerHTML=''});
function mount(){document.body.innerHTML=html;return document.querySelector<HTMLElement>('.dcCanvas')!}
it('provides a text-based decorative preview with no inaccessible controls or screenshot roster',()=>{
 const canvas=mount();expect(canvas).toHaveAttribute('aria-hidden','true');
 expect(canvas.querySelector('img,image,button,a,input,textarea,[tabindex]')).toBeNull();
 expect(canvas.querySelector('.dcWelcome')).toHaveTextContent('Welcome to ClutchVela');
 expect(canvas.querySelector('.dcVerificationNotice')).toHaveTextContent('Complete verification in Discord');
 expect([...canvas.querySelectorAll('.dcChannel span')].map(node=>node.textContent)).toEqual(['verify','tiktok','instagram','ticket-for-order','feedback','welcome','boost-prices','faq','announcements','support-ticket']);
 expect(canvas.querySelectorAll('.dcMembers .dcGenericAvatar')).toHaveLength(34);
 expect(canvas.querySelector('.dcMembers .dcGenericAvatar svg')).not.toBeNull();
 expect(canvas.querySelector('.dcMembers .dcGenericAvatar')?.textContent).toBe('G');
 expect([...canvas.querySelectorAll('.dcRoleGroup')].map(node=>node.textContent)).toEqual(['Support Staff - 2','Boosters - 8','Customers - 24']);
 expect(new Set([...canvas.querySelectorAll('.dcMembers [data-presence]')].map(node=>(node as HTMLElement).dataset.presence))).toEqual(new Set(['online','idle','dnd']));
 expect(canvas.querySelectorAll('.dcToolbar .dcTool')).toHaveLength(4);
 expect(canvas.querySelector('.dcVerificationReaction')).toHaveTextContent('✅198');
 expect(document.querySelector('.discordAction')?.closest('[aria-hidden=true]')).toBeNull();
});
it('updates preview and accessible community counters together through the existing public invite mechanism',async()=>{
 vi.useFakeTimers();mount();
 vi.stubGlobal('fetch',vi.fn().mockResolvedValue({ok:true,json:async()=>({approximate_member_count:198,approximate_presence_count:22})}));
 const stop=mountDiscordStats(document,'https://discord.gg/example');
 try{await vi.advanceTimersByTimeAsync(0);for(const node of document.querySelectorAll('[data-member-total]'))expect(node.textContent).toBe('198');for(const node of document.querySelectorAll('[data-presence-total]'))expect(node.textContent).toBe('22')}finally{stop()}
});
it('enlarges the same sharp DOM window and restores its original position on close',()=>{
 const canvas=mount(),parent=canvas.parentElement!,dialog=document.querySelector('dialog')!;
 const $=(selector:string)=>document.querySelector(selector);
 const show=(content:string)=>{dialog.innerHTML=content};
 const start=script.indexOf("const inlineDiscord=$('.dcCanvas');"),end=script.indexOf('const previewMotion=',start);
 new Function('$','show','dialog',script.slice(start,end))($,show,dialog);
 (document.querySelector('.dcExpand') as HTMLButtonElement).click();
 expect(dialog.querySelector('.dcCanvas')).toBe(canvas);
 expect(canvas).toHaveAttribute('aria-hidden','true');
 dialog.dispatchEvent(new Event('close'));
 expect(parent.firstElementChild).toBe(canvas);
});

it('pauses decorative activity for reduced motion and never changes the live counters',async()=>{
 vi.useFakeTimers();vi.stubGlobal('IntersectionObserver',undefined);const canvas=mount();
 const changes=new Set<()=>void>();const media={matches:false,addEventListener:(_event:string,callback:()=>void)=>changes.add(callback),removeEventListener:(_event:string,callback:()=>void)=>changes.delete(callback)};
 const start=script.indexOf('function mountPreviewActivity('),end=script.indexOf('const previewMotion=',start);
 const install=new Function(script.slice(start,end)+';return mountPreviewActivity')();
 const counts=[...document.querySelectorAll('[data-member-total],[data-presence-total]')].map(node=>node.textContent);
 const stop=install(canvas,media);const count=canvas.querySelector('[data-preview-reactions]')!,typing=canvas.querySelector<HTMLElement>('.dcTyping')!;
 try{
  await vi.advanceTimersByTimeAsync(18000);expect(count.textContent).toBe('199');
  await vi.advanceTimersByTimeAsync(12000);expect(typing.hidden).toBe(false);
  await vi.advanceTimersByTimeAsync(4200);expect(typing.hidden).toBe(true);
  media.matches=true;changes.forEach(callback=>callback());await vi.advanceTimersByTimeAsync(60000);
  expect(count.textContent).toBe('199');expect(typing.hidden).toBe(true);
  expect([...document.querySelectorAll('[data-member-total],[data-presence-total]')].map(node=>node.textContent)).toEqual(counts);
 }finally{stop()}
 expect(changes.size).toBe(0);expect(vi.getTimerCount()).toBe(0);
});

it('seeds reactions from live members, ticks from that value and falls back without changing real counts',async()=>{
 vi.useFakeTimers();vi.stubGlobal('IntersectionObserver',undefined);const canvas=mount();
 const start=script.indexOf('function mountPreviewActivity('),end=script.indexOf('const previewMotion=',start);
 const install=new Function(script.slice(start,end)+';return mountPreviewActivity')();
 const stop=install(canvas,{matches:false,addEventListener:()=>{},removeEventListener:()=>{}});
 const members=canvas.querySelector<HTMLElement>('.dcTitlebar [data-member-total]')!,reaction=canvas.querySelector('[data-preview-reactions]')!;
 try{
  members.textContent='1,234';members.dataset.status='ready';await vi.advanceTimersByTimeAsync(0);expect(reaction.textContent).toBe('1,234');
  await vi.advanceTimersByTimeAsync(18000);expect(reaction.textContent).toBe('1,235');expect(members.textContent).toBe('1,234');
  members.dataset.status='retrying';await vi.advanceTimersByTimeAsync(0);expect(reaction.textContent).toBe('198');
  members.textContent='0';members.dataset.status='ready';await vi.advanceTimersByTimeAsync(0);expect(reaction.textContent).toBe('0');
 }finally{stop()}
});
