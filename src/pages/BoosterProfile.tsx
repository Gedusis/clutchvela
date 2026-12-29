import {Button} from "@/components/ui/button";
import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { PageShell } from "@/components/sections/PageShell";
import { Loader2, Star, Trophy } from "lucide-react";
import { useLocale } from "@/i18n/LocaleContext";
import { StatsRetry, TeamPlayer } from "@/components/TeamPlayer";
import { useTeamStats } from "@/hooks/useTeamStats";
import { CoachDetails } from "@/components/CoachDetails";
import type { CoachingDetails } from "@/components/CoachProfileEditor";

interface BoosterProfileRow extends Omit<CoachingDetails,"achievement_url"> {
  id: string;
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
  languages: string[];
  main_games: string[];
  peak_rank: string | null;
  is_verified: boolean;
}
interface ReviewRow {
  id: string;
  rating: number;
  comment: string | null;
  display_name: string | null;
  created_at: string;
}

const BoosterProfile = () => {
  const { id } = useParams();
  const { t,language } = useLocale();
  const {stats,retryStats} = useTeamStats(id);
  const [profile, setProfile] = useState<BoosterProfileRow | null>(null);
  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [completed, setCompleted] = useState<number>();
  const [rating, setRating] = useState(0), [reviewCount, setReviewCount] = useState(0);
  const [failed,setFailed]=useState(false), [attempt,retry]=useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    let active = true;
    const timeout=setTimeout(()=>{if(active){active=false;setFailed(true);setLoading(false)}},12000);
    setFailed(false);setLoading(true); setProfile(null); setReviews([]); setCompleted(undefined); setRating(0); setReviewCount(0);
    (async () => {
      const { data: p, error } = await supabase.from("booster_profiles").select("id,user_id,display_name,avatar_url,bio,languages,main_games,peak_rank,is_verified,specialties,achievement_text,achievement_verified_at")
        .eq("id", id).eq("is_active",true).eq("is_verified",true).maybeSingle();
      if (!active) return;
      if(error) throw error;
      if (!p) { setLoading(false); return; }
      setProfile(p);
      const [{ data: r, error: reviewsError }, { data: totals, error: summaryError }] = await Promise.all([
        supabase.from("reviews").select("id, rating, comment, display_name, created_at").eq("booster_id", p.user_id).order("created_at", { ascending: false }).limit(20),
        (supabase as SupabaseClient).rpc("booster_public_summary", { _profile: id }),
      ]);
      if (!active) return;
      if(reviewsError || summaryError) throw Error();
      setReviews((r ?? []) as ReviewRow[]);
      if (!totals?.length) { setProfile(null); setLoading(false); return; }
      setCompleted(Number(totals[0].completed));
      setRating(Number(totals?.[0]?.rating || 0));
      setReviewCount(Number(totals?.[0]?.review_count || 0));
      setLoading(false);
    })().catch(()=>{if(active){setFailed(true);setLoading(false)}}).finally(()=>clearTimeout(timeout));
    return () => { active = false; clearTimeout(timeout); };
  }, [id,attempt]);

  if (loading) return <div role="status" aria-label={t("common.loading")} className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-6 w-6 animate-spin text-accent" /></div>;
  if (!profile) {
    return (
      <PageShell title={t(failed ? "proof.player" : "boosterProfile.notFoundTitle")} subtitle={failed ? undefined : t("boosterProfile.notFoundSubtitle")}>
        {failed && <Button className="mr-5" onClick={()=>retry(n=>n+1)}>{t("common.tryAgain")}</Button>}
        <Link to="/team" className="context-link inline-block py-3">{t("proof.back")}</Link>
      </PageShell>
    );
  }

  const avg = rating;

  return (
    <PageShell title={profile.display_name} subtitle={profile.bio || undefined} className="[overflow-wrap:anywhere]"
      heroActions={<Link to="/team" className="context-link mt-3 inline-flex min-h-11 items-center">{t("proof.back")}</Link>}>
      {stats?.failed && <StatsRetry retry={retryStats}/>}
      <TeamPlayer member={profile} stats={stats?.rows.get(profile.id)} completed={completed} detail/>
      <section className="mt-8 min-w-0 space-y-6">
          <CoachDetails profile={profile}/>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-xl font-bold"><Trophy aria-hidden className="size-5 text-accent"/>{t("boosterProfile.reviewsHeading")}</h2>
            {!failed && reviewCount>0 && <span className="flex items-center gap-2 font-semibold">
              <Star aria-hidden className="size-4 fill-current text-accent"/>{avg.toLocaleString(language,{maximumFractionDigits:2})} / 5 · {reviewCount}
            </span>}
          </div>
          {failed ? <div role="alert" className="py-4">
            <p>{t("detail.reviews")}</p>
            <Button className="mt-3" variant="outline" onClick={()=>retry(n=>n+1)}>{t("common.tryAgain")}</Button>
          </div> : reviews.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card/40 p-10 text-center text-sm text-muted-foreground">{t("boosterProfile.noReviews")}</div>
          ) : (
            <div className="grid gap-3">
              {reviews.map((r) => (
                <figure key={r.id} className="rounded-2xl border border-border bg-card p-5">
                  <div className="flex items-center gap-1 text-success">
                    {Array.from({ length: 5 }).map((_, i) => <Star key={i} className={`h-4 w-4 ${i < r.rating ? "fill-current" : "opacity-30"}`} />)}
                  </div>
                  {r.comment && <blockquote className="mt-2 text-sm text-foreground/90">"{r.comment}"</blockquote>}
                  <figcaption className="mt-3 text-xs text-muted-foreground">
                    {r.display_name ?? t("boosterProfile.anonymous")} · {new Date(r.created_at).toLocaleDateString(language)}
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
      </section>
    </PageShell>
  );
};

export default BoosterProfile;
