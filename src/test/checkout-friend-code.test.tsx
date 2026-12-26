import {act,cleanup,renderHook,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
const rpc=vi.hoisted(()=>vi.fn());
vi.mock('@/integrations/supabase/client',()=>({supabase:{rpc}}));
import {useCheckoutFriendCode} from '@/hooks/useCheckoutFriendCode';
const deferred=()=>{let resolve!:(value:unknown)=>void;const promise=new Promise(resolveValue=>{resolve=resolveValue;});return {promise,resolve};};
beforeEach(()=>rpc.mockReset());afterEach(()=>{cleanup();vi.useRealTimers();});
it('never applies an old code response to an edited code',async()=>{
 const first=deferred();rpc.mockReturnValue({abortSignal:()=>first.promise});const {result}=renderHook(useCheckoutFriendCode);
 act(()=>result.current.setCode('first'));let pending:Promise<void>;act(()=>{pending=result.current.apply();});expect(result.current.checking).toBe(true);
 act(()=>result.current.setCode('second'));await act(async()=>{first.resolve({data:[{valid:true,discount_percent:25}],error:null});await pending!;});expect(result.current.status).toBeNull();expect(result.current.code).toBe('SECOND');expect(result.current.checking).toBe(false);
 rpc.mockReturnValue({abortSignal:()=>Promise.resolve({data:[{kind:'friend',valid:true,discount_percent:5}],error:null})});await act(()=>result.current.apply());expect(result.current.status).toMatchObject({kind:'friend',code:'SECOND',pct:5});
});
it('separates unavailable transport from invalid codes and supports retry',async()=>{
 rpc.mockReturnValue({abortSignal:()=>Promise.resolve({data:null,error:{message:'Offline'}})});const {result}=renderHook(useCheckoutFriendCode);act(()=>result.current.setCode('hello'));await act(()=>result.current.apply());expect(result.current.error).toBe('unavailable');
 rpc.mockReturnValue({abortSignal:()=>Promise.resolve({data:[],error:null})});await act(()=>result.current.apply());expect(result.current.error).toBe('invalid');expect(result.current.status).toBeNull();
});
it('ends a stuck read after the deadline and ignores its eventual result',async()=>{
 vi.useFakeTimers();const read=deferred();rpc.mockReturnValue({abortSignal:()=>read.promise});const {result}=renderHook(useCheckoutFriendCode);act(()=>result.current.setCode('hello'));act(()=>{void result.current.apply();});await act(()=>vi.advanceTimersByTimeAsync(12001));expect(result.current.checking).toBe(false);expect(result.current.error).toBe('unavailable');await act(async()=>read.resolve({data:[{valid:true,discount_percent:5}],error:null}));expect(result.current.status).toBeNull();
});
it('rejects invalid discount values rather than estimating a price',async()=>{
 rpc.mockReturnValue({abortSignal:()=>Promise.resolve({data:[{kind:'promo',valid:true,discount_percent:101}],error:null})});const {result}=renderHook(useCheckoutFriendCode);act(()=>result.current.setCode('bad'));await act(()=>result.current.apply());expect(result.current.status).toBeNull();expect(result.current.error).toBe('invalid');
});
it('clears promo eligibility when the checkout account changes',async()=>{
 const {result,rerender}=renderHook((id:string)=>useCheckoutFriendCode(id),{initialProps:'buyer'});
 act(()=>result.current.setCode(' vela2027 '));
 rpc.mockReturnValue({abortSignal:async()=>({data:[{kind:'promo',valid:true,discount_percent:10}],error:null})});
 await act(()=>result.current.apply());
 expect(rpc).toHaveBeenCalledWith('lookup_checkout_code',{_code:'VELA2027'});
 expect(result.current.status).toMatchObject({kind:'promo',code:'VELA2027',pct:10});
 rerender('other');
 expect(result.current.status).toBeNull();
 for(const reason of ['signin','pending','used']){
   rpc.mockReturnValue({abortSignal:async()=>({data:[{kind:'promo',valid:false,reason,discount_percent:10}],error:null})});
   await act(()=>result.current.apply());
   expect(result.current.error).toBe(reason==='used'?'invalid':reason);
   expect(result.current.status).toBeNull();
 }
});
