import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Headset } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PageShell } from "@/components/sections/PageShell";
import { useLocale } from "@/i18n/LocaleContext";
import { Button } from "@/components/ui/button";
import {StatePanel} from '@/components/StatePanel';
import { StatsRetry, TeamPlayer, type TeamMember } from "@/components/TeamPlayer";
import { useTeamStats } from "@/hooks/useTeamStats";
import gedusis from "@/assets/team/gedusis.png";
import dobis from "@/assets/team/dobis.png";

const staff = [
  {name:"Gedusis", image:gedusis, offset:"-left-[24px] -top-[8px]"},
  {name:"Dobis", image:dobis, offset:"-left-[22px] -top-[3px]"},
];

export default function Team() {
  const { t } = useLocale();
  const { stats, retryStats } = useTeamStats();
  const [members, setMembers] = useState<TeamMember[]>([]),
    [error, setError] = useState(""),
    [loading,setLoading] = useState(true),[retry,setRetry] = useState(0);
  useEffect(() => {
    let mounted = true;
    const request=new AbortController(),timeout=setTimeout(()=>request.abort(),12000);
    setLoading(true);setError("");setMembers([]);
    supabase
      .from("booster_profiles")
      .select("id,display_name,avatar_url,bio,languages,main_games,peak_rank,specialties")
      .eq("is_verified", true)
      .eq("is_active", true)
      .abortSignal(request.signal)
      .then(({ data, error }) => {
        clearTimeout(timeout);
        if (!mounted) return;
        setLoading(false);
        if (error) setError(error.message||"unavailable");
        else setMembers([...(data ?? [])].sort((a,b)=>a.display_name.localeCompare(b.display_name)));
      },()=>{
        clearTimeout(timeout);
        if(mounted){setLoading(false);setError("unavailable");}
      });
    return () => {
      mounted = false;
      clearTimeout(timeout);request.abort();
    };
  }, [retry]);
  useEffect(()=>{
    if(!error)return;
    const reconnect=()=>setRetry(value=>value+1);
    window.addEventListener("online",reconnect);
    return ()=>window.removeEventListener("online",reconnect);
  },[error]);
  return (
    <PageShell
      title={t("experience.teamTitle")}
      subtitle={t("experience.teamIntro")}
    >
      <h2 className="mb-5 text-2xl font-bold tracking-tight">{t("experience.teamBoosters")}</h2>
      {error && <StatePanel error body={t("proof.team")}>
        <Button type="button" className="min-h-11" variant="outline" onClick={()=>setRetry(value=>value+1)}>{t("common.tryAgain")}</Button>
        <Link className="context-link self-center py-3" to="/contact?topic=Team+match">{t("proof.match")}</Link>
      </StatePanel>}
      {loading && <p role="status" className="mb-5 min-h-36 text-muted-foreground">{t("detail.roster")}</p>}
      {members.length>0 && stats?.failed && <StatsRetry retry={retryStats}/>}
      <div className="grid min-w-0 gap-5" aria-busy={loading}>
        {members.map(member=><TeamPlayer key={member.id} member={member} stats={stats?.rows.get(member.id)}/>)}
      </div>
      {!loading && !members.length && !error && <StatePanel body={t("experience.noTeam")}/>}
      <section className="mt-9 sm:mt-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-bold tracking-tight">{t("experience.teamStaff")}</h2>
          <Button asChild variant="outline" className="h-auto min-h-11 whitespace-normal rounded-xl">
            <Link to="/contact"><Headset aria-hidden/>{t("experience.teamContact")}</Link>
          </Button>
        </div>
        <ul className="mt-4 grid divide-y divide-border rounded-2xl border border-border bg-card px-5 sm:grid-cols-2 sm:divide-x sm:divide-y-0 sm:px-0 sm:py-5">
          {staff.map(({name,image,offset})=><li key={name} className="flex min-w-0 items-center gap-4 py-5 sm:px-6 sm:py-0">
            <span className="relative size-14 shrink-0 overflow-hidden rounded-full bg-secondary ring-1 ring-border ring-offset-2 ring-offset-card">
              <img src={image} alt="" className={"absolute h-auto max-w-none origin-top-left scale-[2] "+offset}/>
            </span>
            <div className="min-w-0 [overflow-wrap:anywhere]">
              <h3 className="text-xl font-bold tracking-tight">{name}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{t("experience.teamAdmin")}</p>
            </div>
            <svg role="img" aria-label={t("experience.teamDiscord")} className="ml-auto w-6 shrink-0 text-muted-foreground" viewBox="0 0 24 18">
              <path fill="currentColor" d="M5 2 9 1l.6 1.4a15 15 0 0 1 4.8 0L15 1l4 1c2.7 3.6 4 7.7 4 11.6a16 16 0 0 1-5.8 3l-1.3-2 2-1.1-.5-.4a14.5 14.5 0 0 1-10.8 0l-.5.4 2 1.1-1.3 2a16 16 0 0 1-5.8-3C1 9.7 2.3 5.6 5 2Z"/>
              <g className="fill-card"><ellipse cx="8.5" cy="9.3" rx="1.5" ry="1.9"/><ellipse cx="15.5" cy="9.3" rx="1.5" ry="1.9"/></g>
            </svg>
          </li>)}
        </ul>
      </section>
    </PageShell>
  );
}
