import { Star } from "lucide-react";
import { useLocale } from "@/i18n/LocaleContext";

export function ReviewStars({rating}:{rating:number}) {
  const {t}=useLocale();
  return <span className="inline-flex items-center gap-1" role="img" aria-label={t("ratings.score",{rating})}>
    {[1,2,3,4,5].map(value=><Star key={value} aria-hidden size={17}
      className={value<=rating?"fill-current text-accent":"text-muted-foreground/60"}/>)}
  </span>;
}

export function RatingSummary({rating,count}:{rating:number | null;count:number}) {
  const {t,language}=useLocale();
  if (!count || rating==null) return <span className="text-sm font-normal text-muted-foreground">{t("boosterProfile.noReviews")}</span>;
  return <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
    <strong className="inline-flex items-center gap-1.5 tabular-nums">
      <Star aria-hidden className="size-4 fill-current text-accent"/>
      {rating.toLocaleString(language,{minimumFractionDigits:1,maximumFractionDigits:2})} / 5
    </strong>
    <span className="font-normal text-muted-foreground">{t(count===1?"ratings.single":"ratings.count",{count})}</span>
  </span>;
}
