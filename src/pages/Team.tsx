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
      <section className="mt-10 border-t border-border pt-7 sm:mt-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-bold tracking-tight">{t("experience.teamStaff")}</h2>
          <Button asChild variant="outline" className="h-auto min-h-11 whitespace-normal">
            <Link to="/contact"><Headset aria-hidden/>{t("experience.teamContact")}</Link>
          </Button>
        </div>
        <ul className="mt-5 grid gap-5 sm:grid-cols-2">
          {staff.map(({name,image,offset})=><li key={name} className="flex min-w-0 items-center gap-4 rounded-2xl border border-border bg-card/70 p-5">
            <span className="relative size-14 shrink-0 overflow-hidden rounded-full bg-secondary">
              <img src={image} alt="" className={"absolute h-auto max-w-none origin-top-left scale-[2] "+offset}/>
            </span>
            <div className="min-w-0 [overflow-wrap:anywhere]">
              <h3 className="text-xl font-bold tracking-tight">{name}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{t("experience.teamAdmin")} · {t("experience.teamDiscord")}</p>
            </div>
          </li>)}
        </ul>
      </section>
    </PageShell>
  );
}
