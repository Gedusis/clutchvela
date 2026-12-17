import {act,cleanup,render,screen} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {LocaleProvider} from '@/i18n/LocaleContext';
import {SummaryPrice} from '@/components/calculator/SummaryPrice';
import {formatEUR} from '@/data/pricing';
let frames:Map<number,FrameRequestCallback>,serial:number,reduced:boolean,listeners:Set<()=>void>;
beforeEach(()=>{
 frames=new Map();serial=0;reduced=false;listeners=new Set();
 vi.stubGlobal('requestAnimationFrame',(fn:FrameRequestCallback)=>{frames.set(++serial,fn);return serial});
 vi.stubGlobal('cancelAnimationFrame',(id:number)=>frames.delete(id));
 vi.stubGlobal('matchMedia',()=>({get matches(){return reduced},addEventListener:(_key:string,fn:()=>void)=>listeners.add(fn),removeEventListener:(_key:string,fn:()=>void)=>listeners.delete(fn)}));
});
afterEach(()=>{cleanup();vi.unstubAllGlobals()});
const view=(value:number)=><LocaleProvider><SummaryPrice value={value} announce/></LocaleProvider>;
const tick=(time:number)=>act(()=>{const batch=[...frames.values()];frames.clear();batch.forEach(fn=>fn(time))});
it('announces the exact final amount while only its hidden-from-AT visual frame counts',()=>{
 const {container,rerender}=render(view(10));rerender(view(20));
 const visual=container.querySelector('[data-price-frame]')!;
 expect(screen.getByText(formatEUR(20))).toBeInTheDocument();expect(visual).toHaveAttribute('aria-hidden','true');expect(visual).toHaveAttribute('data-price-frame',formatEUR(10));
 tick(0);tick(140);expect(visual.getAttribute('data-price-frame')).not.toBe(formatEUR(10));expect(visual.getAttribute('data-price-frame')).not.toBe(formatEUR(20));
 expect(container.querySelector('[aria-live]')).toHaveTextContent(formatEUR(20));tick(300);expect(visual).toHaveAttribute('data-price-frame',formatEUR(20));expect(frames.size).toBe(0);
});
it('snaps directly to the exact total with reduced motion',()=>{
 reduced=true;const {container,rerender}=render(view(10));rerender(view(20));expect(container.querySelector('[data-price-frame]')).toHaveAttribute('data-price-frame',formatEUR(20));expect(frames.size).toBe(0);
});
it('finishes an in-flight count immediately if reduced motion is enabled',()=>{
 const {container,rerender}=render(view(10));rerender(view(100));tick(0);tick(80);
 act(()=>{reduced=true;listeners.forEach(fn=>fn())});expect(container.querySelector('[data-price-frame]')).toHaveAttribute('data-price-frame',formatEUR(100));expect(frames.size).toBe(0);
});
it('cancels an old count when a newer selection changes the total',()=>{
 const {container,rerender,unmount}=render(view(10));rerender(view(100));tick(0);tick(100);const visual=container.querySelector('[data-price-frame]')!;const previous=visual.getAttribute('data-price-frame');
 rerender(view(30));expect(visual.getAttribute('data-price-frame')).toBe(previous);expect(screen.getByText(formatEUR(30))).toBeInTheDocument();tick(200);tick(500);expect(visual).toHaveAttribute('data-price-frame',formatEUR(30));unmount();expect(frames.size).toBe(0);
});
