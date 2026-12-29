import { BadgeCheck } from "lucide-react";
import { useLocale } from "@/i18n/LocaleContext";
import type { CoachingDetails } from "./CoachProfileEditor";
export function CoachDetails({ profile }: { profile: Omit<CoachingDetails,"achievement_url"> }) {
  const { t } = useLocale();
  return (
    <div className="space-y-5">
      {profile.specialties?.length > 0 && (
        <div>
          <h3 className="mb-3 font-semibold">{t("finish.specialties")}</h3>
          <div className="flex flex-wrap gap-2">
            {profile.specialties.map((value) => (
              <span
                key={value}
                className="rounded-full border border-accent/20 bg-accent/5 px-3 py-1 text-sm"
              >
                {t("finish." + value)}
              </span>
            ))}
          </div>
        </div>
      )}
      {profile.achievement_text && (
        <div className="rounded-xl border border-border p-5">
          <h3 className="mb-3 font-semibold">{t("finish.achievements")}</h3>
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground">
            {profile.achievement_text}
          </p>
          <p className="mt-3 flex items-start gap-2 text-sm text-muted-foreground">
            {profile.achievement_verified_at && (
              <BadgeCheck size={18} className="shrink-0 text-success" />
            )}
            {t(
              profile.achievement_verified_at
                ? "finish.achievementVerified"
                : "finish.achievementUnverified",
            )}
          </p>
        </div>
      )}
    </div>
  );
}
