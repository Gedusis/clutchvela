import {act,cleanup,renderHook,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
const api=vi.hoisted(()=>({user:null as null|{id:string},read:vi.fn()}));
vi.mock('@/hooks/useAuth',()=>({useAuth:()=>({user:api.user})}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{from:(table:string)=>{let uid:string;const builder={select:()=>builder,eq:(_field:string,value:string)=>{uid=value;return builder;},order:()=>builder,limit:()=>builder,maybeSingle:()=>api.read(table,uid),abortSignal:()=>builder,then:(resolve,reject)=>Promise.resolve(api.read(table,uid)).then(resolve,reject)};return builder;}}}));
import {useMembership} from '@/hooks/useMembership';
const deferred=()=>{let resolve!:(value:unknown)=>void;const promise=new Promise(res=>{resolve=res;});return {promise,resolve};};
const data=(table:string,amount=10)=>({data:table==='profiles'?{is_member:true,membership_tier:2,credit_balance:amount}:[],error:null});
beforeEach(()=>{api.user={id:'alice'};api.read.mockReset();api.read.mockImplementation((table:string)=>Promise.resolve(data(table)));});afterEach(()=>{cleanup();vi.useRealTimers();});
it('does not expose an old account snapshot after switching accounts',async()=>{
 const old=deferred();api.read.mockImplementation((table:string,uid:string)=>uid==='alice'?old.promise:Promise.resolve(data(table,20)));const {result,rerender}=renderHook(useMembership);
 await act(async()=>{});const staleRefresh=result.current.refresh;api.user={id:'bob'};rerender();expect(result.current.creditBalance).toBe(0);expect(result.current.codes).toEqual([]);await waitFor(()=>expect(result.current.loading).toBe(false));expect(result.current.creditBalance).toBe(20);await act(()=>staleRefresh());expect(result.current.creditBalance).toBe(20);
 await act(async()=>old.resolve(data('profiles',999)));expect(result.current.creditBalance).toBe(20);api.user=null;rerender();expect(result.current.creditBalance).toBe(0);expect(result.current.isMember).toBe(false);
});
it('shows failure instead of claiming there are no benefits and recovers on retry',async()=>{
 api.read.mockResolvedValue({data:null,error:{message:'Offline'}});const {result}=renderHook(useMembership);await waitFor(()=>expect(result.current.error).toBe(true));expect(result.current.loading).toBe(false);
 api.read.mockImplementation((table:string)=>Promise.resolve(data(table)));await act(()=>result.current.refresh());expect(result.current.error).toBe(false);expect(result.current.membershipTier).toBe(2);
});
it('bounds a stuck lookup and retries when connectivity returns',async()=>{
 vi.useFakeTimers();api.read.mockReturnValue(new Promise(()=>{}));const {result}=renderHook(useMembership);await act(()=>vi.advanceTimersByTimeAsync(12001));expect(result.current.error).toBe(true);expect(result.current.loading).toBe(false);
 api.read.mockImplementation((table:string)=>Promise.resolve(data(table)));await act(async()=>window.dispatchEvent(new Event('online')));expect(result.current.error).toBe(false);expect(result.current.creditBalance).toBe(10);
});
