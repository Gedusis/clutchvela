import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { UserRound } from "lucide-react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { PageShell } from "@/components/sections/PageShell";
import { useLocale } from "@/i18n/LocaleContext";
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
    [error, setError] = useState("");
  useEffect(() => {
    let mounted = true;
    (supabase as SupabaseClient)
      .from("booster_profiles")
      .select("id,display_name,avatar_url,bio,languages,main_games,peak_rank,specialties")
      .eq("is_verified", true)
      .eq("is_active", true)
      .then(({ data, error }) => {
        if (!mounted) return;
        if (error) setError(error.message);
        else setMembers(data || []);
      });
    return () => {
      mounted = false;
    };
  }, []);
  return (
    <PageShell
      title={t("experience.teamTitle")}
      subtitle={t("experience.teamIntro")}
    >
      {error && (
        <p role="alert" className="mb-5 text-sm text-destructive">
          {t("experience.loadError")}
        </p>
      )}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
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
            <p className="my-3 text-sm text-muted-foreground">{member.bio}</p>
            <div className="mb-3 flex flex-wrap gap-2">{member.specialties?.map(value => <span key={value} className="rounded-full bg-secondary px-2 py-1 text-sm">{t("finish." + value)}</span>)}</div>
            <p className="text-xs text-muted-foreground">
              {member.main_games?.join(" · ")}
              <br />
              {member.languages?.join(" · ")}
            </p>
          </Link>
        ))}
      </div>
      {!members.length && !error && (
        <p className="text-muted-foreground">{t("experience.noTeam")}</p>
      )}
    </PageShell>
  );
}
