import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ReviewStars } from "@/components/ReviewStars";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { useLocale } from "@/i18n/LocaleContext";

type Reviews = Database["public"]["Functions"]["published_order_reviews"]["Returns"];

export const Testimonials = () => {
  const { t,language } = useLocale();
  const [reviews,setReviews]=useState<Reviews>([]);
  useEffect(()=>{
    const controller=new AbortController();
    supabase.rpc("published_order_reviews",{}).abortSignal(controller.signal).then(({data,error})=>{
      if (!controller.signal.aborted && !error && data) setReviews(data.filter(r=>r.comment).slice(0,4));
    });
    return ()=>controller.abort();
  },[]);
  if (!reviews.length) return null;
  return <section className="container py-20">
    <h2 className="mb-6 text-3xl font-extrabold tracking-tight">{t("boosterProfile.reviewsHeading")}</h2>
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {reviews.map(r=><figure key={r.id} className="rounded-2xl border border-border bg-card p-5">
        <ReviewStars rating={r.rating}/>
        <blockquote className="mt-3 whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{r.comment}</blockquote>
        <figcaption className="mt-4 text-xs text-muted-foreground">
          {t("testimonials.verifiedBuyer")} · {new Date(r.created_at).toLocaleDateString(language)}
        </figcaption>
      </figure>)}
    </div>
    <Link to="/results" className="context-link inline-flex min-h-11 items-center">{t("productFlow.reviews")}</Link>
  </section>;
};
