import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { boundedRead } from "@/lib/boundedRead";

export type Stats = Database["public"]["Functions"]["public_team_stats"]["Returns"][number];

export function useTeamStats(profile?: string) {
  const [attempt, retry] = useState(0);
  const [result, setResult] = useState<{profile?:string; rows:Map<string,Stats>; failed:boolean}>();
  useEffect(() => {
    const controller = new AbortController();
    setResult(undefined);
    boundedRead(signal => supabase.rpc("public_team_stats", profile ? {_profile:profile} : {})
      .abortSignal(signal),controller.signal)
      .then(({data,error}) => {
        if (error || !data) throw Error();
        if (!controller.signal.aborted) setResult({profile, rows:new Map(data.map(row=>[row.profile_id,row])),failed:false});
      }).catch(() => {
        if (!controller.signal.aborted) setResult({profile,rows:new Map(),failed:true});
      });
    return () => controller.abort();
  }, [profile,attempt]);
  return { stats:result?.profile===profile ? result : undefined, retryStats:()=>retry(n=>n+1) };
}
