import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { UserRound } from "lucide-react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { PageShell } from "@/components/sections/PageShell";
import { useLocale } from "@/i18n/LocaleContext";
import { Button } from "@/components/ui/button";
import {StatePanel} from '@/components/StatePanel';
type Member = {
  id: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
  languages: string[];
  main_games: string[];
  peak_rank: string | null;
  specialties?: string[];
};
export default function Team() {
  const { t } = useLocale();
  const [members, setMembers] = useState<Member[]>([]),
    [error, setError] = useState(""),
    [loading,setLoading] = useState(true),[retry,setRetry] = useState(0);
  useEffect(() => {
    let mounted = true;
    const request=new AbortController(),timeout=setTimeout(()=>request.abort(),12000);
    setLoading(true);setError("");setMembers([]);
    (supabase as SupabaseClient)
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
        else setMembers(data || []);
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
      {error && (
        <StatePanel error body={t('proof.team')}><Button type="button" variant="outline" onClick={()=>setRetry(value=>value+1)}>{t("common.tryAgain")}</Button><Link className="context-link self-center py-2" to="/contact?topic=Team+match">{t("proof.match")}</Link></StatePanel>
      )}
      {loading&&<p role="status" className="mb-5 min-h-36 text-muted-foreground">{t("detail.roster")}</p>}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-busy={loading}>
        {members.map((member) => (
          <Link
            key={member.id}
            to={"/boosters/" + member.id}
            className="min-w-0 rounded-2xl border border-border bg-card/70 p-6 [overflow-wrap:anywhere] transition hover:border-accent/50"
          >
            <div className="mb-4 flex items-center gap-4">
              {member.avatar_url ? (
                <img
                  src={member.avatar_url}
                  alt=""
                  className="h-14 w-14 rounded-full object-cover"
                  loading="lazy"
                />
              ) : (
                <UserRound className="h-14 w-14 rounded-full bg-secondary p-3" />
              )}
              <h2 className="text-xl font-bold">{member.display_name}</h2>
            </div>
            {member.peak_rank && (
              <p className="text-sm font-semibold text-accent">
                {member.peak_rank}
              </p>
            )}
            <p className="my-2 text-sm text-muted-foreground">{[member.main_games?.join(" · "),member.languages?.join(" · ")].filter(Boolean).join(" / ")}</p>
            <div className="mb-3 flex flex-wrap gap-2">{member.specialties?.map(value => <span key={value} className="rounded-full bg-secondary px-2 py-1 text-sm">{t("finish." + value)}</span>)}</div>
            {member.bio&&<p className="mt-4 border-t border-border pt-4 text-sm leading-relaxed text-muted-foreground">{member.bio}</p>}
          </Link>
        ))}
      </div>
      {!loading && !members.length && !error && (
        <StatePanel body={t('experience.noTeam')}/>
      )}
    </PageShell>
  );
}
