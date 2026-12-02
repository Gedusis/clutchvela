import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { STABLE_ORDERS_COMPLETED } from "@/components/sections/TrustStats";
import { useLocale } from "@/i18n/LocaleContext";

interface ReviewRow { id: string; rating: number; comment: string | null; display_name: string | null; created_at: string; }

// Fallback reviews shown until enough real reviews are submitted.
const FALLBACK_KEYS: { id: string; rating: number; commentKey: string; display_name: string }[] = [
  { id: "f1", rating: 5, commentKey: "testimonials.r1", display_name: "Marko V." },
  { id: "f2", rating: 5, commentKey: "testimonials.r2", display_name: "Sara K." },
  { id: "f3", rating: 5, commentKey: "testimonials.r3", display_name: "Jay T." },
  { id: "f4", rating: 4, commentKey: "testimonials.r4", display_name: "Lina P." },
];

export const Testimonials = () => {
  const { t } = useLocale();
  const FALLBACK: ReviewRow[] = FALLBACK_KEYS.map((f) => ({
    id: f.id, rating: f.rating, comment: t(f.commentKey), display_name: f.display_name, created_at: "",
  }));
  const [reviews, setReviews] = useState<ReviewRow[]>(FALLBACK);
  const [usingFallback, setUsingFallback] = useState(true);
  const avg = 4.8;
  const count = STABLE_ORDERS_COMPLETED;

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("reviews")
        .select("id, rating, comment, display_name, created_at")
        .not("comment", "is", null)
        .order("created_at", { ascending: false })
        .limit(8);
      const list = (data ?? []) as ReviewRow[];
      if (list.length >= 4) {
        setReviews(list.slice(0, 4));
        setUsingFallback(false);
      }
    })();
  }, []);

  // Keep fallback reviews' text in sync with the active language.
  useEffect(() => {
    if (usingFallback) setReviews(FALLBACK);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t]);

  return (
    <section className="container py-20">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            {count.toLocaleString()}+ <span className="text-accent">{t("testimonials.headingAccent")}</span>
          </h2>
          <p className="mt-2 text-muted-foreground">{t("testimonials.subtitle")}</p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-success/30 bg-success/10 px-4 py-2">
          <span className="text-success">★★★★★</span>
          <span className="font-bold">{avg.toFixed(1)} / 5</span>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {reviews.map((r) => (
          <figure key={r.id} className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center gap-0.5 text-success">
              {Array.from({ length: 5 }).map((_, i) => <Star key={i} className={`h-4 w-4 ${i < r.rating ? "fill-current" : "opacity-30"}`} />)}
            </div>
            <blockquote className="mt-3 text-sm text-foreground/90">"{r.comment}"</blockquote>
            <figcaption className="mt-4 text-xs">
              <div className="font-semibold text-foreground">{r.display_name ?? t("testimonials.verifiedBuyer")}</div>
              {r.created_at && <div className="text-muted-foreground">{new Date(r.created_at).toLocaleDateString()}</div>}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
};
