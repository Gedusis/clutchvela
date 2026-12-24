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
 expect(canvas.querySelector('.dcVerificationReaction')).toHaveTextContent('✅420');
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

it('keeps the illustration static while the live preview initializes',async()=>{
 vi.useFakeTimers();
 const canvas=mount();
 expect(script).not.toContain('mountPreviewActivity');
 const reaction=canvas.querySelector('.dcVerificationReaction');
 const original=reaction?.textContent;
 await vi.advanceTimersByTimeAsync(60000);
 expect(reaction?.textContent).toBe(original);
 expect(canvas.querySelector<HTMLElement>('.dcTyping')?.hidden).toBe(true);
});

it('hides missing counts until the public invite recovers, keeping the join action available',async()=>{
 vi.useFakeTimers();mount();
 vi.stubGlobal('fetch',vi.fn().mockRejectedValueOnce(Error('offline'))
  .mockResolvedValue({ok:true,json:async()=>({approximate_member_count:200,approximate_presence_count:0})}));
 const stop=mountDiscordStats(document,'https://discord.gg/example');
 try{
  await vi.advanceTimersByTimeAsync(0);
  expect(document.querySelectorAll('[data-discord-stat]:not([hidden])')).toHaveLength(0);
  expect(document.querySelector('.discordStatus')).toBeVisible();
  expect(document.querySelector('[data-discord-fallback]')).toBeVisible();
  await vi.advanceTimersByTimeAsync(15000);
  expect(document.querySelectorAll('[data-discord-stat][hidden]')).toHaveLength(0);
  expect(document.querySelector('.discordStatus')).not.toBeVisible();
  expect(document.querySelector('[data-presence-total]')).toHaveTextContent('0');
 }finally{stop()}
});
