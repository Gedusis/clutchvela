import {Button} from "@/components/ui/button";
import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { PageShell } from "@/components/sections/PageShell";
import { Loader2, Star, Globe, Trophy, Gamepad2, BadgeCheck } from "lucide-react";
import { useLocale } from "@/i18n/LocaleContext";
import { CoachDetails } from "@/components/CoachDetails";
import type { CoachingDetails } from "@/components/CoachProfileEditor";

interface BoosterProfileRow extends CoachingDetails {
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
  const { t } = useLocale();
  const [profile, setProfile] = useState<BoosterProfileRow | null>(null);
  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [completed, setCompleted] = useState(0);
  const [rating, setRating] = useState(0), [reviewCount, setReviewCount] = useState(0);
  const [failed,setFailed]=useState(false), [attempt,retry]=useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    let active = true;
    const timeout=setTimeout(()=>{if(active){active=false;setFailed(true);setLoading(false)}},12000);
    setFailed(false);setLoading(true); setProfile(null); setReviews([]); setCompleted(0); setRating(0); setReviewCount(0);
    (async () => {
      const { data: p, error } = await supabase.from("booster_profiles").select("*").eq("id", id).maybeSingle();
      if (!active) return;
      if(error) throw error;
      if (!p) { setLoading(false); return; }
      setProfile(p as unknown as BoosterProfileRow);
      const [{ data: r, error: reviewsError }, { data: totals, error: summaryError }] = await Promise.all([
        supabase.from("reviews").select("id, rating, comment, display_name, created_at").eq("booster_id", p.user_id).order("created_at", { ascending: false }).limit(20),
        (supabase as SupabaseClient).rpc("booster_public_summary", { _profile: id }),
      ]);
      if (!active) return;
      if(reviewsError || summaryError) throw Error();
      setReviews((r ?? []) as ReviewRow[]);
      setCompleted(Number(totals?.[0]?.completed || 0));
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
    <PageShell eyebrow={t("boosterProfile.eyebrow")} title={profile.display_name} subtitle={profile.bio ?? t("boosterProfile.defaultBio")}>
      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <aside className="space-y-4">
          <div className="rounded-2xl border border-border bg-card p-5 text-center">
            <div className="mx-auto mb-3 grid h-24 w-24 place-items-center overflow-hidden rounded-full border-2 border-accent/40 bg-secondary">
              {profile.avatar_url ? (
                <img src={profile.avatar_url} alt={profile.display_name} className="h-full w-full object-cover" />
              ) : (
                <span className="text-3xl font-extrabold text-accent">{profile.display_name.slice(0, 1).toUpperCase()}</span>
              )}
            </div>
            {profile.is_verified && (
              <div className="mb-2 inline-flex items-center gap-1 rounded-full bg-success/15 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-success">
                <BadgeCheck className="h-3.5 w-3.5" /> {t("boosterProfile.verifiedBadge")}
              </div>
            )}
            {!failed && <><div className="flex items-center justify-center gap-1 text-success">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} className={`h-4 w-4 ${i < Math.round(avg) ? "fill-current" : "opacity-30"}`} />
              ))}
            </div>
            <div className="mt-1 text-sm font-bold">{avg ? avg.toFixed(2) : "—"} <span className="text-xs text-muted-foreground">({reviewCount})</span></div></>}
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg bg-secondary p-2"><div className="font-extrabold text-accent">{failed?"—":completed}</div><div className="text-muted-foreground">{t("boosterProfile.completed")}</div></div>
              <div className="rounded-lg bg-secondary p-2"><div className="font-extrabold text-accent">{profile.peak_rank ?? "—"}</div><div className="text-muted-foreground">{t("boosterProfile.peak")}</div></div>
            </div>
          </div>
          {profile.languages.length > 0 && (
            <div className="rounded-2xl border border-border bg-card p-5">
              <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground"><Globe className="h-3 w-3" /> {t("boosterProfile.languages")}</div>
              <div className="flex flex-wrap gap-1.5">
                {profile.languages.map((l) => <span key={l} className="rounded-full bg-secondary px-2.5 py-0.5 text-xs">{l}</span>)}
              </div>
            </div>
          )}
          {profile.main_games.length > 0 && (
            <div className="rounded-2xl border border-border bg-card p-5">
              <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground"><Gamepad2 className="h-3 w-3" /> {t("boosterProfile.games")}</div>
              <div className="flex flex-wrap gap-1.5">
                {profile.main_games.map((g) => <span key={g} className="rounded-full bg-primary/15 px-2.5 py-0.5 text-xs capitalize text-primary-glow">{g}</span>)}
              </div>
            </div>
          )}
        </aside>

        <section className="space-y-6">
          <CoachDetails profile={profile}/>
          <h2 className="mb-4 flex items-center gap-2 text-xl font-bold"><Trophy className="h-5 w-5 text-accent" /> {t("boosterProfile.reviewsHeading")}</h2>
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
                    {r.display_name ?? t("boosterProfile.anonymous")} · {new Date(r.created_at).toLocaleDateString()}
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
        </section>
      </div>
    </PageShell>
  );
};

export default BoosterProfile;
