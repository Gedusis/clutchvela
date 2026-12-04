import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Loader2, KeyRound } from "lucide-react";
const logo = "/clutchvela.svg";
import { useLocale } from "@/i18n/LocaleContext";

/** Reset password landing page reached from the email recovery link. */
const ResetPassword = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t } = useLocale();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  // Supabase fires PASSWORD_RECOVERY once the recovery token in the URL hash
  // is parsed. We wait for that before allowing a new password to be set.
  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") setReady(true);
    });
    // If the user lands here already signed-in via the magic link, allow it too.
    supabase.auth.getSession().then(({ data }) => { if (data.session) setReady(true); });
    return () => { sub.subscription.unsubscribe(); };
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      toast({ title: t("resetPassword.toastTooShortTitle"), description: t("resetPassword.toastTooShortDesc"), variant: "destructive" });
      return;
    }
    if (!/[A-Z]/.test(password)) {
      toast({ title: "Include at least 1 uppercase letter", variant: "destructive" });
      return;
    }
    if (password !== confirm) {
      toast({ title: t("resetPassword.toastMismatchTitle"), variant: "destructive" });
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast({ title: t("resetPassword.toastFailTitle"), description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: t("resetPassword.toastSuccessTitle"), description: t("resetPassword.toastSuccessDesc") });
    setTimeout(() => navigate("/dashboard", { replace: true }), 800);
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4">
      <div className="absolute inset-0 -z-10" style={{ background: "var(--gradient-hero)" }} aria-hidden />
      <Link to="/" className="absolute left-6 top-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> {t("resetPassword.backHome")}
      </Link>
      <div className="w-full max-w-md rounded-2xl border border-border bg-card/80 p-8 backdrop-blur-xl shadow-[var(--shadow-card)]">
        <div className="mb-6 flex items-center gap-3">
          <img src={logo} alt="ClutchVela" className="h-12 w-12" width={48} height={48} />
          <div>
            <div className="text-lg font-extrabold">Clutch<span className="text-accent">Vela</span></div>
            <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Boosting</div>
          </div>
        </div>
        <div className="flex items-center gap-2 text-accent">
          <KeyRound className="h-4 w-4" />
          <span className="text-xs font-bold uppercase tracking-wider">{t("resetPassword.badgeLabel")}</span>
        </div>
        <h1 className="mt-2 text-2xl font-bold">{t("resetPassword.title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {ready ? t("resetPassword.subtitleReady") : t("resetPassword.subtitleVerifying")}
        </p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <div>
            <Label htmlFor="pwd">{t("resetPassword.newPasswordLabel")}</Label>
            <PasswordInput autoComplete="new-password" minLength={8} pattern="(?=.*[A-Z]).{8,}" title="At least 8 characters and 1 uppercase letter." aria-describedby="password-requirements" id="pwd" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t("resetPassword.newPasswordPlaceholder")} maxLength={72} required disabled={!ready} />
            <p id="password-requirements" className="mt-2 text-xs text-muted-foreground">At least 8 characters and 1 uppercase letter.</p>
          </div>
          <div>
            <Label htmlFor="confirm">{t("resetPassword.confirmLabel")}</Label>
            <PasswordInput id="confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder={t("resetPassword.confirmPlaceholder")} maxLength={72} required disabled={!ready} />
          </div>
          <Button type="submit" variant="hero" size="lg" className="w-full" disabled={busy || !ready}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {t("resetPassword.submit")}
          </Button>
        </form>
      </div>
    </div>
  );
};

export default ResetPassword;