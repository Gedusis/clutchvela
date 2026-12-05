import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

type AppRole = "customer" | "booster" | "admin" | "support" | "owner";

interface AuthCtx {
  user: User | null;
  session: Session | null;
  roles: AppRole[];
  loading: boolean;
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

  useEffect(() => {
    let current = 0;
    let active = true;
    let lastId: string | null | undefined;
    const {data:sub} = supabase.auth.onAuthStateChange((_event,next)=>{
      const uid=next?.user.id ?? null;
      setSession(next);
      setUser(next?.user ?? null);
      if (uid === lastId) return;
      lastId=uid;
      const version=++current;
      setRoles([]);
      setLoading(Boolean(uid));
      if (!uid) return;
      setTimeout(async ()=>{
        const {data} = await supabase.from("user_roles").select("role").eq("user_id",uid);
        if (!active || version !== current) return;
        setRoles((data ?? []).map(row=>row.role as AppRole));
        setLoading(false);
      },0);
    });
    return ()=>{active=false;sub.subscription.unsubscribe();};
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
