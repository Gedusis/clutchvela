import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Star, Loader2 } from "lucide-react";
import { useLocale } from "@/i18n/LocaleContext";

/** Customer review form, shown on completed orders the user owns. */
export const ReviewForm = ({
  orderId,
  boosterId,
  customerName,
}: {
  orderId: string;
  boosterId: string | null;
  customerName: string | null;
}) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const { t } = useLocale();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [existingId, setExistingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.from("reviews").select("id, rating, comment").eq("order_id", orderId).maybeSingle()
      .then(({ data }) => {
        if (data) {
          setExistingId(data.id);
          setRating(data.rating);
          setComment(data.comment ?? "");
        }
      });
  }, [orderId]);

  const submit = async () => {
    if (!user) return;
    if (rating < 1 || rating > 5) return;
    setBusy(true);
    const { error } = await supabase.from("reviews").insert({
      order_id: orderId,
      user_id: user.id,
      booster_id: boosterId,
      rating,
      comment: comment.trim().slice(0, 1000) || null,
      display_name: customerName ?? user.email?.split("@")[0] ?? "Anonymous",
    });
    setBusy(false);
    if (error) {
      toast({ title: t("review.toastCouldNotSubmit"), description: error.message, variant: "destructive" });
      return;
    }
    setExistingId("submitted");
    toast({ title: t("review.toastThanks") });
  };

  if (existingId) {
    return (
      <div className="rounded-2xl border border-success/30 bg-success/10 p-5 text-center">
        <div className="mb-1 flex justify-center text-success">
          {Array.from({ length: 5 }).map((_, i) => <Star key={i} className={`h-5 w-5 ${i < rating ? "fill-current" : "opacity-30"}`} />)}
        </div>
        <div className="text-sm font-bold text-success">{t("review.submitted")}</div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-accent/30 bg-gradient-to-br from-accent/5 to-card p-5">
      <div className="mb-3 text-sm font-bold">{t("review.rateTitle")}</div>
      <div className="mb-3 flex gap-1">
        {Array.from({ length: 5 }).map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setRating(i + 1)}
            className="transition-transform hover:scale-110"
            aria-label={t("review.starsAria").replace("{value}", String(i + 1))}
          >
            <Star className={`h-7 w-7 ${i < rating ? "fill-current text-success" : "text-muted-foreground"}`} />
          </button>
        ))}
      </div>
      <Textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder={t("review.placeholder")} maxLength={1000} rows={3} />
      <Button variant="hero" className="mt-3 w-full" onClick={submit} disabled={busy}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : t("review.submit")}
      </Button>
    </div>
  );
};