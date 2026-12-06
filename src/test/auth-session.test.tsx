import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";
const api=vi.hoisted(()=>({signOut:vi.fn(),getSession:vi.fn(),roles:vi.fn(),listener:null as ((event:AuthChangeEvent,session:Session|null)=>void)|null}));
vi.mock("@/integrations/supabase/client",()=>({supabase:{auth:{onAuthStateChange:(callback:typeof api.listener)=>{api.listener=callback;return {data:{subscription:{unsubscribe:vi.fn()}}};},signOut:api.signOut,getSession:api.getSession},from:()=>({select:()=>({eq:()=>({abortSignal:api.roles})})})}}));
import {AuthProvider,useAuth} from "@/hooks/useAuth";
const session={user:{id:"alice"}} as Session;
beforeEach(()=>{vi.clearAllMocks();api.listener=null;api.roles.mockResolvedValue({data:[{role:'admin'}],error:null});});
afterEach(()=>{cleanup();vi.useRealTimers();});
async function signedIn(){const view=renderHook(()=>useAuth(),{wrapper:AuthProvider});act(()=>api.listener?.("INITIAL_SESSION",session));await waitFor(()=>expect(view.result.current.isAdmin).toBe(true));return view;}
it("treats a cleared local session as signed out despite remote revocation failure",async()=>{
 const view=await signedIn();api.signOut.mockImplementation(async()=>{api.listener?.("SIGNED_OUT",null);return {error:Error("Network")};});api.getSession.mockResolvedValue({data:{session:null},error:null});
 await act(()=>view.result.current.signOut());expect(view.result.current.user).toBeNull();expect(view.result.current.roles).toEqual([]);expect(api.signOut).toHaveBeenCalledWith({scope:"local"});
});
it("does not silently clear roles if local sign-out failed and a session remains",async()=>{
 const view=await signedIn();api.signOut.mockResolvedValue({error:Error("Storage unavailable")});api.getSession.mockResolvedValue({data:{session},error:null});
 await act(async()=>{await expect(view.result.current.signOut()).rejects.toThrow("Storage unavailable");});expect(view.result.current.isAdmin).toBe(true);expect(view.result.current.user?.id).toBe("alice");
});
it('releases failed role loading, grants no roles and supports retry',async()=>{
 api.roles.mockRejectedValueOnce(Error('Offline'));const view=renderHook(()=>useAuth(),{wrapper:AuthProvider});act(()=>api.listener?.('INITIAL_SESSION',session));await waitFor(()=>expect(view.result.current.rolesError).toBe(true));expect(view.result.current.loading).toBe(false);expect(view.result.current.isAdmin).toBe(false);act(()=>view.result.current.retryRoles());await waitFor(()=>expect(view.result.current.isAdmin).toBe(true));expect(view.result.current.rolesError).toBe(false);
});
it('retries failed role reads when connectivity returns',async()=>{
 api.roles.mockResolvedValueOnce({data:null,error:{message:'Offline'}});const view=renderHook(()=>useAuth(),{wrapper:AuthProvider});act(()=>api.listener?.('INITIAL_SESSION',session));await waitFor(()=>expect(view.result.current.rolesError).toBe(true));act(()=>window.dispatchEvent(new Event('online')));await waitFor(()=>expect(view.result.current.isAdmin).toBe(true));
});
it('does not restore old account roles from a late request',async()=>{
 let finish!:(value:unknown)=>void;api.roles.mockReturnValueOnce(new Promise(resolve=>{finish=resolve;})).mockResolvedValue({data:[{role:'customer'}],error:null});const view=renderHook(()=>useAuth(),{wrapper:AuthProvider});act(()=>api.listener?.('INITIAL_SESSION',session));await waitFor(()=>expect(api.roles).toHaveBeenCalledTimes(1));act(()=>api.listener?.('SIGNED_IN',{user:{id:'bob'}} as Session));await waitFor(()=>expect(view.result.current.roles).toEqual(['customer']));await act(async()=>finish({data:[{role:'admin'}],error:null}));expect(view.result.current.isAdmin).toBe(false);expect(view.result.current.user?.id).toBe('bob');
});
it('times out a stalled role request even if the transport ignores cancellation',async()=>{
 vi.useFakeTimers();api.roles.mockReturnValue(new Promise(()=>{}));const view=renderHook(()=>useAuth(),{wrapper:AuthProvider});act(()=>api.listener?.('INITIAL_SESSION',session));await act(()=>vi.advanceTimersByTimeAsync(12001));expect(view.result.current.loading).toBe(false);expect(view.result.current.rolesError).toBe(true);expect(view.result.current.roles).toEqual([]);
});
