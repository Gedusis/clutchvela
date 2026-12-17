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
 expect(canvas.querySelectorAll('.dcMembers .dcGenericAvatar')).toHaveLength(6);
 expect(canvas.querySelector('.dcMembers')).toHaveTextContent('Community member');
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
