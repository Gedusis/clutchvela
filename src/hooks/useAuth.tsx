import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import {boundedRead} from '@/lib/boundedRead';

type AppRole = "customer" | "booster" | "admin" | "support" | "owner";

interface AuthCtx {
  user: User | null;
  session: Session | null;
  roles: AppRole[];
  loading: boolean;
  rolesError: boolean;
  retryRoles: () => void;
  signOut: () => Promise<void>;
  isAdmin: boolean;
  isBooster: boolean;
  isSupport: boolean;
  isOwner: boolean;
}

const AuthContext = createContext<AuthCtx | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [rolesError,setRolesError]=useState(false);
  const reloadRoles=useRef(()=>{});

  useEffect(() => {
    let current = 0;
    let active = true;
    let lastId: string | null | undefined;
    let request:AbortController|undefined,timer:ReturnType<typeof setTimeout>|undefined,failed=false;
    const loadRoles=(uid:string|null)=>{
      const version=++current;request?.abort();clearTimeout(timer);failed=false;
      setRoles([]);setRolesError(false);setLoading(Boolean(uid));
      if(!uid)return;
      const controller=new AbortController();request=controller;
      timer=setTimeout(async()=>{
        try{
          const {data,error}=await boundedRead(signal=>supabase.from('user_roles').select('role').eq('user_id',uid).abortSignal(signal),controller.signal);
          if(error)throw error;
          if(active&&version===current)setRoles((data??[]).map(row=>row.role as AppRole));
        }catch{if(active&&version===current){failed=true;setRoles([]);setRolesError(true);}}
        finally{if(active&&version===current)setLoading(false);}
      },0);
    };
    reloadRoles.current=()=>{if(active)loadRoles(lastId??null);};
    const reconnect=()=>{if(failed)loadRoles(lastId??null);};window.addEventListener('online',reconnect);
    const {data:sub} = supabase.auth.onAuthStateChange((_event,next)=>{
      const uid=next?.user.id ?? null;
      setSession(next);
      setUser(next?.user ?? null);
      if (uid === lastId) return;
      lastId=uid;
      loadRoles(uid);
    });
    return ()=>{active=false;request?.abort();clearTimeout(timer);window.removeEventListener('online',reconnect);reloadRoles.current=()=>{};sub.subscription.unsubscribe();};
  },[]);

  const signOut = async () => {
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) {
      // Local logout clears this browser before attempting remote revocation.
      // A network error must not be reported as a failed local logout once cleared.
      const { data } = await supabase.auth.getSession();
      if (data.session) throw error;
    }
    setRoles([]);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        roles,
        loading,
        rolesError,
        retryRoles:()=>reloadRoles.current(),
        signOut,
        isAdmin: roles.includes("admin"),
        isBooster: roles.includes("booster"),
        isSupport: roles.includes("support"),
        isOwner: roles.includes("owner"),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
};
