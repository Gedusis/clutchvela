import { useEffect, useRef, useState } from "react";
import { Star, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useLocale } from "@/i18n/LocaleContext";
import { boundedRead } from "@/lib/boundedRead";
import { ReviewStars } from "@/components/ReviewStars";

type Review = Database["public"]["Functions"]["my_order_review"]["Returns"][number];

export function ReviewForm({orderId,assigned}:{orderId:string;assigned:boolean}) {
  const {user}=useAuth();
  return user ? <OrderReview key={user.id+orderId} orderId={orderId} assigned={assigned}/> : null;
}

function OrderReview({orderId,assigned}:{orderId:string;assigned:boolean}) {
  const {t}=useLocale();
  const [rating,setRating]=useState(0);
  const [hover,setHover]=useState(0);
  const [comment,setComment]=useState("");
  const [review,setReview]=useState<Review | null>();
  const [error,setError]=useState("");
  const [attempt,retry]=useState(0);
  const lock=useRef(false);
  const [busy,setBusy]=useState(false);
  const title=t(assigned?"ratings.rateBooster":"review.rateTitle");

  useEffect(()=>{
    const controller=new AbortController();
    setError("");
    boundedRead(signal=>supabase.rpc("my_order_review",{_order_id:orderId}).abortSignal(signal),controller.signal)
      .then(({data,error})=>{
        if (error || !data) throw new Error();
        if (!controller.signal.aborted) setReview(data[0] ?? null);
      }).catch(()=>{if (!controller.signal.aborted) setError("experience.loadError");});
    return ()=>controller.abort();
  },[orderId,attempt]);

  async function submit(event:React.FormEvent) {
    event.preventDefault();
    if (!rating || lock.current || review!==null) return;
    lock.current=true;
    setBusy(true);
    setError("");
    try {
      const {data,error}=await supabase.rpc("submit_order_review",{
        _order_id:orderId,_rating:rating,_comment:comment.trim() || null,
      });
      if (error || !data?.length) throw new Error();
      setReview(data[0]);
    } catch {setError("ratings.failed");}
    finally {lock.current=false;setBusy(false);}
  }

  if (review===undefined) return error ? <div role="alert" className="space-y-2 text-sm">
    <p>{t(error)}</p><Button variant="outline" className="min-h-11" onClick={()=>retry(i=>i+1)}>{t("common.tryAgain")}</Button>
  </div> : <p role="status">{t("common.loading")}</p>;

  if (review) return <section role="status" className="cv-room-panel space-y-3">
    <h2 className="font-bold">{t("review.submitted")}</h2>
    <ReviewStars rating={review.rating}/>
    {review.comment && <p className="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{review.comment}</p>}
    <p className="text-sm text-muted-foreground">{t("ratings.mine_"+review.state)}</p>
  </section>;

  return <form className="cv-room-panel space-y-4" onSubmit={submit} aria-busy={busy}>
    <fieldset disabled={busy} className="min-w-0">
      <legend className="text-lg font-bold">{title}</legend>
      <div className="mt-2 flex flex-wrap" onMouseLeave={()=>setHover(0)}>
        {[1,2,3,4,5].map(value=><label key={value} className="grid size-11 cursor-pointer place-items-center"
          onMouseEnter={()=>setHover(value)}>
          <input type="radio" name="rating" value={value} checked={value===rating} className="peer sr-only"
            aria-label={t("ratings.score",{rating:value})} onChange={()=>{setRating(value);setHover(0);setError("");}}/>
          <Star aria-hidden className={"size-7 rounded-sm transition-colors duration-150 peer-focus-visible:ring-2 peer-focus-visible:ring-ring motion-reduce:transition-none "+
            (value<=(hover || rating)?"fill-current text-accent":"text-muted-foreground")}/>
        </label>)}
      </div>
    </fieldset>
    <p id="review-privacy" className="text-sm leading-relaxed text-muted-foreground">{t("ratings.privacy")}</p>
    <div>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-1">
        <label htmlFor="review-body" className="text-sm font-semibold">{t("ratings.feedback")}</label>
        <span className="text-xs tabular-nums text-muted-foreground">{comment.length} / 1000</span>
      </div>
      <Textarea id="review-body" className="text-base" disabled={busy} value={comment} aria-describedby="review-privacy"
        onChange={event=>{setComment(event.target.value);setError("");}} placeholder={t("review.placeholder")} maxLength={1000} rows={3}/>
    </div>
    {error && <p role="alert" className="border-l-2 border-destructive pl-3 text-sm">{t(error)}</p>}
    <Button className="h-auto min-h-11 w-full whitespace-normal" disabled={!rating || busy} type="submit">
      {busy && <Loader2 aria-hidden className="motion-safe:animate-spin"/>}{t("review.submit")}
    </Button>
  </form>;
}
