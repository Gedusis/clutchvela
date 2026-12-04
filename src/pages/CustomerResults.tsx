import { useEffect, useState } from "react";
import { PageShell } from "@/components/sections/PageShell";
import { useLocale } from "@/i18n/LocaleContext";
import { supabase } from "@/integrations/supabase/client";
type Review = {
  id: string;
  rating: number;
  comment: string;
  display_name: string;
  created_at: string;
  game: string;
  service: string;
};
export default function CustomerResults() {
  const { t, language } = useLocale();
  const [game, setGame] = useState(""),
    [service, setService] = useState(""),
    [rows, setRows] = useState<Review[]>([]),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setRows([]);
    const rpc = supabase.rpc.bind(supabase) as (
      name: string,
      args: Record<string, string | null>,
    ) => PromiseLike<{
      data: Review[] | null;
      error: { message: string } | null;
    }>;
    rpc("published_order_reviews", {
      _game: game || null,
      _service: service || null,
    }).then(({ data, error }) => {
      if (!active) return;
      setLoading(false);
      if (error) setError(error.message);
      else setRows(data || []);
    });
    return () => {
      active = false;
    };
  }, [game, service]);
  return (
    <PageShell
      title={t("experience.resultsTitle")}
      subtitle={t("experience.resultsIntro")}
    >
      <div className="mb-7 flex flex-wrap gap-3">
        <select
          aria-label={t("training.yourGame")}
          value={game}
          onChange={(event) => setGame(event.target.value)}
          className="rounded-xl border border-border bg-card px-4 py-3"
        >
          <option value="">{t("experience.allGames")}</option>
          <option value="valorant">Valorant</option>
          <option value="cs2">CS2</option>
        </select>
        <select
          aria-label={t("experience.serviceFilter")}
          value={service}
          onChange={(event) => setService(event.target.value)}
          className="rounded-xl border border-border bg-card px-4 py-3"
        >
          <option value="">{t("experience.allServices")}</option>
          {["rank", "placement", "wins", "map", "wingman"].map((value) => (
            <option key={value} value={value}>
              {t("experience.service" + value)}
            </option>
          ))}
        </select>
      </div>
      {error && (
        <p role="alert" className="mb-5 text-sm text-destructive">
          {t("experience.loadError")}
        </p>
      )}
      {loading ? (
        <p>{t("common.loading")}</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((row) => (
            <article
              key={row.id}
              className="min-w-0 rounded-2xl border border-border bg-card/70 p-6 [overflow-wrap:anywhere]"
            >
              <div className="text-amber-400" aria-label={row.rating + "/5"}>
                {"★".repeat(row.rating)}
                {"☆".repeat(5 - row.rating)}
              </div>
              <p className="my-4 whitespace-pre-wrap text-sm leading-relaxed">
                {row.comment}
              </p>
              <div className="border-t border-border pt-4 text-xs text-muted-foreground">
                <b className="text-foreground">{row.display_name}</b>
                <br />
                {row.game.toUpperCase()} ·{" "}
                {t("experience.service" + row.service)}
                <br />
                <time>
                  {new Date(row.created_at).toLocaleDateString(language)}
                </time>
              </div>
            </article>
          ))}
        </div>
      )}
      {!loading && !rows.length && !error && (
        <p className="text-muted-foreground">{t("experience.noReviews")}</p>
      )}
    </PageShell>
  );
}
