import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useLocale } from "@/i18n/LocaleContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
export const SPECIALTIES = [
  "precision",
  "tracking",
  "movement",
  "vod",
  "teamplay",
] as const;
export type CoachingDetails = {
  specialties: string[];
  achievement_text: string;
  achievement_url: string;
  achievement_verified_at: string | null;
};
type Profile = CoachingDetails & {
  id: string;
  display_name: string;
  bio: string | null;
};
const db = supabase as SupabaseClient;

export function CoachProfileEditor({ review = false }: { review?: boolean }) {
  const { user, isAdmin } = useAuth();
  const { t } = useLocale();
  const [profiles, setProfiles] = useState<Profile[]>([]),
    [error, setError] = useState(""),
    [saved, setSaved] = useState(false),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!user || (review && !isAdmin)) return;
    let active = true;
    const query = db
      .from("booster_profiles")
      .select(
        "id,display_name,bio,specialties,achievement_text,achievement_url,achievement_verified_at",
      )
      .order("created_at")
      .limit(100);
    if (!review) query.eq("user_id", user.id);
    query.then(({ data, error }) => {
      if (!active) return;
      if (error) setError(t("experience.loadError"));
      else setProfiles(data || []);
    });
    return () => {
      active = false;
    };
  }, [user, review, isAdmin, t]);
  if ((!review && !profiles.length && !error) || (review && !isAdmin))
    return null;
  async function save(profile: Profile) {
    setBusy(true);
    setError("");
    setSaved(false);
    const result = await db
      .from("booster_profiles")
      .update({
        bio: profile.bio,
        specialties: profile.specialties,
        achievement_text: profile.achievement_text.trim(),
        achievement_url: profile.achievement_url.trim(),
      })
      .eq("id", profile.id)
      .select("*")
      .single();
    setBusy(false);
    if (result.error) setError(t("finish.saveError"));
    else {
      setProfiles((current) =>
        current.map((item) => (item.id === profile.id ? result.data : item)),
      );
      setSaved(true);
    }
  }
  const change = (id: string, patch: Partial<Profile>) => {
    setSaved(false);
    setProfiles((current) =>
      current.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  };
  return (
    <section className="my-8 rounded-2xl border border-border bg-card/70 p-5 sm:p-6">
      <h2 className="text-xl font-bold">
        {t(review ? "finish.manageCoaches" : "finish.coachDetails")}
      </h2>
      <p className="my-3 text-sm text-muted-foreground">
        {t("finish.profileIntro")}
      </p>
      {error && (
        <p role="alert" className="my-4 text-sm text-destructive">
          {error}
        </p>
      )}
      {saved && (
        <p role="status" className="my-4 text-sm text-success">
          {t("finish.profileSaved")}
        </p>
      )}
      {review && !profiles.length && (
        <p className="text-sm text-muted-foreground">
          {t("finish.noProfiles")}
        </p>
      )}
      <div className="space-y-5">
        {profiles.map((profile) => (
          <form
            key={profile.id}
            className="space-y-4 rounded-xl border border-border p-4"
            onSubmit={(event) => {
              event.preventDefault();
              void save(profile);
            }}
          >
            <h3 className="font-bold">{profile.display_name}</h3>
            {!review && (
              <>
                <label className="block text-sm">
                  {t("finish.profileIntro")}
                  <textarea
                    className="mt-2 block min-h-24 w-full rounded-lg border border-border bg-background p-3"
                    maxLength={1500}
                    value={profile.bio || ""}
                    onChange={(event) =>
                      change(profile.id, { bio: event.target.value })
                    }
                  />
                </label>
                <fieldset>
                  <legend className="mb-3 text-sm font-semibold">
                    {t("finish.specialties")}
                  </legend>
                  <div className="flex flex-wrap gap-3">
                    {SPECIALTIES.map((value) => (
                      <label
                        key={value}
                        className="flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 text-sm"
                      >
                        <input
                          type="checkbox"
                          checked={profile.specialties.includes(value)}
                          onChange={(event) =>
                            change(profile.id, {
                              specialties: event.target.checked
                                ? [...profile.specialties, value]
                                : profile.specialties.filter(
                                    (item) => item !== value,
                                  ),
                            })
                          }
                        />
                        {t("finish." + value)}
                      </label>
                    ))}
                  </div>
                </fieldset>
              </>
            )}
            <label className="block text-sm">
              {t("finish.achievements")}
              <textarea
                readOnly={review}
                value={profile.achievement_text}
                maxLength={1200}
                className="mt-2 block min-h-24 w-full rounded-lg border border-border bg-background p-3"
                onChange={(event) =>
                  change(profile.id, { achievement_text: event.target.value })
                }
              />
            </label>
            {review ? (
              profile.achievement_url && (
                <a
                  className="block break-all text-sm text-accent underline"
                  href={profile.achievement_url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t("finish.evidence")}
                </a>
              )
            ) : (
              <label className="block text-sm">
                {t("finish.evidence")}
                <Input
                  type="url"
                  pattern="https://.*"
                  maxLength={1000}
                  value={profile.achievement_url}
                  onChange={(event) =>
                    change(profile.id, { achievement_url: event.target.value })
                  }
                  className="mt-2"
                />
              </label>
            )}
            {profile.achievement_text && (
              <p className="text-sm text-muted-foreground">
                {t(
                  profile.achievement_verified_at
                    ? "finish.achievementVerified"
                    : "finish.achievementUnverified",
                )}
              </p>
            )}
            {review ? (
              <Button
                type="button"
                variant="outline"
                disabled={
                  busy || !profile.achievement_text || !profile.achievement_url
                }
                onClick={async () => {
                  setBusy(true);
                  setError("");
                  const result = await db
                    .from("booster_profiles")
                    .update({
                      achievement_verified_at: profile.achievement_verified_at
                        ? null
                        : new Date().toISOString(),
                    })
                    .eq("id", profile.id)
                    .eq("achievement_text", profile.achievement_text)
                    .eq("achievement_url", profile.achievement_url)
                    .select("*")
                    .maybeSingle();
                  setBusy(false);
                  if (result.error || !result.data)
                    setError(t("finish.saveError"));
                  else
                    setProfiles((current) =>
                      current.map((item) =>
                        item.id === profile.id ? result.data : item,
                      ),
                    );
                }}
              >
                {t(
                  profile.achievement_verified_at
                    ? "finish.revokeAchievement"
                    : "finish.verifyAchievement",
                )}
              </Button>
            ) : (
              <Button disabled={busy}>{t("finish.saveProfile")}</Button>
            )}
          </form>
        ))}
      </div>
    </section>
  );
}
