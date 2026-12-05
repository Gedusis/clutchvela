import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";
const api=vi.hoisted(()=>({signOut:vi.fn(),getSession:vi.fn(),listener:null as ((event:AuthChangeEvent,session:Session|null)=>void)|null}));
vi.mock("@/integrations/supabase/client",()=>({supabase:{auth:{onAuthStateChange:(callback:typeof api.listener)=>{api.listener=callback;return {data:{subscription:{unsubscribe:vi.fn()}}};},signOut:api.signOut,getSession:api.getSession},from:()=>({select:()=>({eq:async()=>({data:[{role:"admin"}],error:null})})})}}));
import {AuthProvider,useAuth} from "@/hooks/useAuth";
const session={user:{id:"alice"}} as Session;
beforeEach(()=>{vi.clearAllMocks();api.listener=null;});
afterEach(cleanup);
async function signedIn(){const view=renderHook(()=>useAuth(),{wrapper:AuthProvider});act(()=>api.listener?.("INITIAL_SESSION",session));await waitFor(()=>expect(view.result.current.isAdmin).toBe(true));return view;}
it("treats a cleared local session as signed out despite remote revocation failure",async()=>{
 const view=await signedIn();api.signOut.mockImplementation(async()=>{api.listener?.("SIGNED_OUT",null);return {error:Error("Network")};});api.getSession.mockResolvedValue({data:{session:null},error:null});
 await act(()=>view.result.current.signOut());expect(view.result.current.user).toBeNull();expect(view.result.current.roles).toEqual([]);expect(api.signOut).toHaveBeenCalledWith({scope:"local"});
});
it("does not silently clear roles if local sign-out failed and a session remains",async()=>{
 const view=await signedIn();api.signOut.mockResolvedValue({error:Error("Storage unavailable")});api.getSession.mockResolvedValue({data:{session},error:null});
 await act(async()=>{await expect(view.result.current.signOut()).rejects.toThrow("Storage unavailable");});expect(view.result.current.isAdmin).toBe(true);expect(view.result.current.user?.id).toBe("alice");
});
