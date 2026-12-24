import { PageShell } from "@/components/sections/PageShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CheckCircle2, Trophy, Wallet, Clock, BadgeCheck, Clock4, XCircle, Upload, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useLocale } from "@/i18n/LocaleContext";
import { InvalidRankProof, OversizedRankProof, submitBoosterApplication } from "@/lib/boosterApplication";

const getPerks = (t: (path: string) => string) => [
  { icon: Wallet, title: t("becomeBooster.perk1Title"), body: t("becomeBooster.perk1Body") },
  { icon: Clock,  title: t("becomeBooster.perk2Title"), body: t("becomeBooster.perk2Body") },
  { icon: Trophy, title: t("becomeBooster.perk3Title"), body: t("becomeBooster.perk3Body") },
];

const getRequirements = (t: (path: string) => string) => [
  t("becomeBooster.req1"),
  t("becomeBooster.req2"),
  t("becomeBooster.req3"),
  t("becomeBooster.req4"),
  t("becomeBooster.req5"),
];

const BecomeBooster = () => {
  const { user } = useAuth();
  const { t } = useLocale();
  const perks = getPerks(t);
  const requirements = getRequirements(t);
  const [sending, setSending] = useState(false);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [existing, setExisting] = useState<{ status: string; reviewer_note: string | null } | null>(null);
  const [loadingExisting, setLoadingExisting] = useState(true);
  const [loadError,setLoadError] = useState(false),[retry,setRetry] = useState(0);

  useEffect(() => {
    let active=true;
    setExisting(null);setLoadError(false);
    if (!user || user.is_anonymous) { setLoadingExisting(false); return; }
    setLoadingExisting(true);
    supabase
      .from("booster_applications")
      .select("status, reviewer_note")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data,error }) => {
        if (!active) return;
        setExisting(data ?? null);
        setLoadError(Boolean(error));
        setLoadingExisting(false);
      },()=>{
        if (active) { setLoadError(true);setLoadingExisting(false); }
      });
    return ()=>{active=false;};
  }, [user,retry]);

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!user || user.is_anonymous) {
      toast.error(t("becomeBooster.toastSignInFirst"));
      return;
    }
    const fd = new FormData(e.currentTarget);
    const display_name  = String(fd.get("handle") || "").trim();
    const peak_rank     = String(fd.get("rank") || "").trim();
    const region        = String(fd.get("region") || "").trim();
    const discord       = String(fd.get("discord") || "").trim();
    const pitch         = String(fd.get("why") || "").trim();
    const games_main    = String(fd.get("games") || "").split(",").map((s) => s.trim()).filter(Boolean);
    const langs         = String(fd.get("languages") || "").split(",").map((s) => s.trim()).filter(Boolean);

    if (display_name.length < 2 || peak_rank.length < 2 || pitch.length < 20) {
      toast.error(t("becomeBooster.toastFillFields"));
      return;
    }
    setSending(true);
    try {
      await submitBoosterApplication(supabase,user.id,{
        display_name,
        peak_rank,
        main_games: games_main,
        languages: langs,
        pitch: `[${region}] ${discord ? "Discord: " + discord + " · " : ""}${pitch}`,
      },proofFile);

      toast.success(t("becomeBooster.toastSubmitted"));
      setExisting({ status: "pending", reviewer_note: null });
      (e.target as HTMLFormElement).reset();
      setProofFile(null);
    } catch (err: unknown) {
      const msg = err instanceof InvalidRankProof ? t("fileFlow.rankType") : err instanceof OversizedRankProof ? t("becomeBooster.toastProofTooBig") : t("becomeBooster.toastSubmitFailed");
      toast.error(msg);
    } finally {
      setSending(false);
    }
  };

  return (
    <PageShell
      eyebrow={t("becomeBooster.eyebrow")}
      title={t("becomeBooster.title")}
      subtitle={t("detail.apply")}
    >
      <div className="grid gap-8 lg:grid-cols-[360px_1fr] lg:items-start">
        <aside className="rounded-2xl border border-border bg-card/60 p-6">
          <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">{t("becomeBooster.requirementsTitle")}</h2>
          <ul className="mt-4 space-y-3">
            {requirements.map((r) => (
              <li key={r} className="flex gap-2 text-sm">
                <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-accent" />
                <span className="text-foreground/90">{r}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 border-t border-border pt-4 text-sm">{t("becomeBooster.proofLabel")}</p>
        </aside>
        {!user || user.is_anonymous ? (
          <div className="rounded-2xl border border-border bg-card/60 p-6 sm:p-8">
            <h2 className="text-xl font-bold">{t("becomeBooster.signInToApply")}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{t("becomeBooster.signInToApplyBody")}</p>
            <Button asChild variant="hero" className="mt-4"><Link to="/auth" state={{from:{pathname:"/become-a-booster"}}}>{t("becomeBooster.signInSignUp")}</Link></Button>
          </div>
        ) : loadingExisting ? (
          <div className="rounded-2xl border border-border bg-card/60 p-8 text-center text-sm text-muted-foreground">
            <Loader2 className="mx-auto h-5 w-5 animate-spin text-accent" />
          </div>
        ) : loadError ? (
          <div role="alert" className="rounded-2xl border border-border bg-card/60 p-6"><p>{t("experience.loadError")}</p><Button type="button" variant="outline" className="mt-4" onClick={()=>setRetry(value=>value+1)}>{t("fileFlow.retry")}</Button></div>
        ) : existing ? (
          <div className="rounded-2xl border border-border bg-card/60 p-6 sm:p-8">
            <h2 className="text-xl font-bold">{t("becomeBooster.applicationStatus")}</h2>
            <div className="mt-4 flex items-center gap-2">
              {existing.status === "approved" ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-success"><BadgeCheck className="h-3.5 w-3.5" /> {t("becomeBooster.statusApproved")}</span>
              ) : existing.status === "rejected" ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-destructive/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-destructive"><XCircle className="h-3.5 w-3.5" /> {t("becomeBooster.statusRejected")}</span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-accent"><Clock4 className="h-3.5 w-3.5" /> {t("becomeBooster.statusPending")}</span>
              )}
            </div>
            {existing.reviewer_note && (
              <p className="mt-3 rounded-lg bg-background/50 p-3 text-sm text-muted-foreground"><span className="font-semibold text-foreground">{t("becomeBooster.reviewerNote")}</span> {existing.reviewer_note}</p>
            )}
            {existing.status === "approved" && (
              <Button asChild variant="hero" className="mt-4"><Link to="/boosters">{t("becomeBooster.openBoosterPortal")}</Link></Button>
            )}
          </div>
        ) : (
        <form onSubmit={onSubmit} className="rounded-2xl border border-border bg-card/60 p-6 sm:p-8">
          <h2 className="text-xl font-bold">{t("becomeBooster.applicationTitle")}</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="handle">{t("becomeBooster.handleLabel")}</Label>
              <Input id="handle" name="handle" required className="mt-1.5" placeholder={t("becomeBooster.handlePlaceholder")} />
            </div>
            <div>
              <Label htmlFor="discord">{t("becomeBooster.discordLabel")}</Label>
              <Input id="discord" name="discord" required className="mt-1.5" placeholder={t("becomeBooster.discordPlaceholder")} />
            </div>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="rank">{t("becomeBooster.rankLabel")}</Label>
              <Input id="rank" name="rank" required className="mt-1.5" placeholder={t("becomeBooster.rankPlaceholder")} />
            </div>
            <div>
              <Label htmlFor="region">{t("becomeBooster.regionLabel")}</Label>
              <Input id="region" name="region" required className="mt-1.5" placeholder={t("becomeBooster.regionPlaceholder")} />
            </div>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="games">{t("becomeBooster.gamesLabel")}</Label>
              <Input id="games" name="games" className="mt-1.5" placeholder={t("becomeBooster.gamesPlaceholder")} />
            </div>
            <div>
              <Label htmlFor="languages">{t("becomeBooster.languagesLabel")}</Label>
              <Input id="languages" name="languages" className="mt-1.5" placeholder={t("becomeBooster.languagesPlaceholder")} />
            </div>
          </div>
          <div className="mt-4">
            <Label htmlFor="proofFile">{t("becomeBooster.proofLabel")}</Label>
            <div className="mt-1.5 flex items-center gap-3">
              <label htmlFor="proofFile" className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm hover:border-accent">
                <Upload className="h-4 w-4" /> {proofFile ? t("becomeBooster.changeFile") : t("becomeBooster.chooseFile")}
              </label>
              <input id="proofFile" type="file" accept="image/png,image/jpeg" className="hidden"
                     onChange={(e) => setProofFile(e.target.files?.[0] ?? null)} />
              <span className="text-xs text-muted-foreground truncate">{proofFile?.name ?? t("becomeBooster.noFileSelected")}</span>
            </div>
          </div>
          <div className="mt-4">
            <Label htmlFor="why">{t("becomeBooster.whyLabel")}</Label>
            <Textarea id="why" name="why" rows={4} required minLength={20} className="mt-1.5" placeholder={t("becomeBooster.whyPlaceholder")} />
          </div>
          <Button type="submit" variant="hero" size="lg" className="mt-5 w-full" disabled={sending}>
            {sending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{sending ? t("becomeBooster.submitting") : t("becomeBooster.submitApplication")}
          </Button>
        </form>
        )}

      </div>
      <div className="mt-9">
      <div className="grid gap-4 sm:grid-cols-3">
        {perks.map((p) => {
          const Icon = p.icon;
          return (
            <div key={p.title} className="rounded-2xl border border-border bg-card/60 p-6">
              <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-accent/15 text-accent">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-bold">{p.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{p.body}</p>
            </div>
          );
        })}
      </div>
      </div>
    </PageShell>
  );
};

export default BecomeBooster;
