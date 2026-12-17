import {act,cleanup,renderHook} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {useScrolledNavigation} from '@/hooks/useScrolledNavigation';
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it('keeps state inside the dead band and batches wheel-driven scroll events per frame',()=>{
 let callback:FrameRequestCallback|undefined;
 const raf=vi.fn((next:FrameRequestCallback)=>{callback=next;return 1;});
 vi.stubGlobal('requestAnimationFrame',raf);vi.stubGlobal('cancelAnimationFrame',vi.fn());vi.stubGlobal('scrollY',0);
 const {result}=renderHook(()=>useScrolledNavigation());
 const scroll=(y:number)=>{vi.stubGlobal('scrollY',y);window.dispatchEvent(new Event('scroll'));};
 const flush=()=>act(()=>{const next=callback;callback=undefined;next?.(0);});
 act(()=>{scroll(17);scroll(30);scroll(48);});expect(raf).toHaveBeenCalledTimes(1);flush();expect(result.current).toBe(false);
 act(()=>scroll(49));flush();expect(result.current).toBe(true);
 for(const y of [48,30,16,8]){act(()=>scroll(y));flush();expect(result.current).toBe(true);}
 act(()=>scroll(7));flush();expect(result.current).toBe(false);
 act(()=>scroll(30));flush();expect(result.current).toBe(false);
});
it('cancels a pending frame and removes its listener on unmount',()=>{
 const raf=vi.fn(()=>42),cancel=vi.fn();vi.stubGlobal('scrollY',0);vi.stubGlobal('requestAnimationFrame',raf);vi.stubGlobal('cancelAnimationFrame',cancel);
 const {unmount}=renderHook(()=>useScrolledNavigation());act(()=>window.dispatchEvent(new Event('scroll')));unmount();expect(cancel).toHaveBeenCalledWith(42);
 const before=raf.mock.calls.length;window.dispatchEvent(new Event('scroll'));expect(raf.mock.calls.length).toBe(before);
});
