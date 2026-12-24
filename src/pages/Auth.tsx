import { useLocale } from "@/i18n/LocaleContext";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Loader2, MailCheck } from "lucide-react";
const logo = "/clutchvela.svg";
const savedReferral=()=>{try{return localStorage.getItem('ekb_ref')||'';}catch{return '';}};

const signUpSchema = z.object({
  email: z.string().trim().email("Invalid email").max(255),
  password: z.string().min(8, "At least 8 characters required").max(72).regex(/[A-Z]/, "Include at least 1 uppercase letter"),
  displayName: z.string().trim().min(2, "Min 2 characters").max(50),
});
const signInSchema = z.object({
  email: z.string().trim().email("Invalid email").max(255),
  password: z.string().min(1, "Required").max(72),
});

const Auth = () => {
  const [params] = useSearchParams();
  const [mode, setMode] = useState<"signin" | "signup">(params.get("mode") === "signup" ? "signup" : "signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);
  const [recoveryResult,setRecoveryResult]=useState<"sent"|"error"|null>(null);
  const [forgotBusy, setForgotBusy] = useState(false);
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(null);
  const { t } = useLocale();
  const { user, loading } = useAuth();
  const recovering = params.get("mode") === "recovery";
  useEffect(() => {
    document.title = t(recovering ? "authFlow.recoveryTitle" : mode === "signup" ? "auth.createAccount" : "auth.signIn") + " — ClutchVela";
  }, [recovering, mode, t]);
  const navigate = useNavigate();
  const from = useLocation().state?.from;
  const destination = from?.pathname?.startsWith("/") && !from.pathname.startsWith("//")
    ? from.pathname + (from.search || "") + (from.hash || "") : "/dashboard";
  const { toast } = useToast();

  const refCode = (params.get("ref") || "").trim().toUpperCase();
  useEffect(() => {
    if (refCode) {
      try { localStorage.setItem("ekb_ref", refCode); } catch { /* ignore */ }
    }
  }, [refCode]);

  useEffect(() => {
    if (!recovering && !loading && user && !user.is_anonymous) navigate(destination, { replace: true,state:{restoreGuestCheckout:from?.restoreGuestCheckout===true&&from?.pathname==='/checkout'} });
  }, [recovering, user, loading, navigate, destination,from?.restoreGuestCheckout,from?.pathname]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signup") {
        const parsed = signUpSchema.safeParse({ email, password, displayName });
        if (!parsed.success) {
          const err = parsed.error.flatten().fieldErrors;
          throw new Error(Object.values(err).flat()[0] || "Invalid input");
        }
        const { data, error } = await supabase.auth.signUp({
          email: parsed.data.email,
          password: parsed.data.password,
          options: {
            emailRedirectTo: window.location.origin + destination,
            data: {
              display_name: parsed.data.displayName,
              ref: refCode || savedReferral(),
            },
          },
        });
        if (error) throw error;
        if (!data.session) { setConfirmationEmail(parsed.data.email); setPassword(""); }
        toast({ title: t("auth.toastWelcomeTitle"), description: data.session ? t("auth.toastWelcomeDesc") : t("authFlow.confirmTitle") });
      } else {
        const parsed = signInSchema.safeParse({ email, password });
        if (!parsed.success) {
          const err = parsed.error.flatten().fieldErrors;
          throw new Error(Object.values(err).flat()[0] || "Invalid input");
        }
        const { error } = await supabase.auth.signInWithPassword({
          email: parsed.data.email,
          password: parsed.data.password,
        });
        if (error) throw error;
        // The signed-in destination confirms success without covering the next form.
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t("auth.toastSomethingWrong");
      toast({ title: t("auth.toastAuthErrorTitle"), description: msg, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async () => {
    if (forgotBusy) return;
    const trimmed = email.trim();
    if (!signInSchema.shape.email.safeParse(trimmed).success) {
      toast({ title: t("auth.toastEnterEmailTitle"), description: t(trimmed ? "auth.invalidEmail" : "auth.toastEnterEmailDesc"), variant: "destructive" });
      return;
    }
    setRecoveryResult(null);setForgotBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(trimmed, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      setRecoveryResult("sent");
      toast({ title: t("auth.toastCheckEmailTitle"), description: t("auth.toastCheckEmailDesc") });
    } catch {
      setRecoveryResult("error");
      toast({ title: t("auth.toastResetFailTitle"), description: t("auth.toastSomethingWrong"), variant: "destructive" });
    } finally {
      setForgotBusy(false);
    }
  };

  if (params.get("mode") === "recovery") return (
    <main id="main-content" className="flex min-h-screen items-center justify-center bg-background px-4 py-16">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8">
        <Link to="/auth" state={{from}} className="inline-flex min-h-11 items-center text-sm text-muted-foreground hover:text-foreground">← {t("auth.signIn")}</Link>
        <h1 className="mb-3 mt-6 text-2xl font-bold">{t("authFlow.recoveryTitle")}</h1>
        <p className="mb-6 text-sm text-muted-foreground">{t("authFlow.recoveryBody")}</p>
        <form onSubmit={event => {event.preventDefault();void handleForgotPassword();}} aria-busy={forgotBusy}>
          <Label htmlFor="recovery-email">{t("auth.emailLabel")}</Label>
          <Input id="recovery-email" className="mb-5 mt-2" type="email" autoComplete="email" required value={email} onChange={event=>setEmail(event.target.value)} />
          <Button className="w-full" disabled={forgotBusy} type="submit">{t(forgotBusy ? "auth.sending" : "authFlow.sendLink")}</Button>
        </form>
        {recoveryResult && <p role={recoveryResult==="error"?"alert":"status"} className="mt-4 text-sm">
          {t(recoveryResult==="sent"?"auth.toastCheckEmailDesc":"auth.toastResetFailTitle")}</p>}
        <Link to="/contact?topic=Account+recovery" className="mt-5 block text-sm text-accent">{t("authFlow.support")}</Link>
      </div>
    </main>
  );

  return (
    <main id="main-content" className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-24">
      <div className="absolute inset-0 -z-10" style={{ background: "var(--gradient-hero)" }} aria-hidden />
      <Link to="/" className="absolute left-6 top-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> {t("auth.backHome")}
      </Link>

      <div className="w-full max-w-md rounded-2xl border border-border bg-card/80 p-8 backdrop-blur-xl shadow-[var(--shadow-card)]">
        <div className="mb-6 flex items-center gap-3">
          <img src={logo} alt="ClutchVela" className="h-12 w-12" width={48} height={48} />
          <div>
            <div className="text-lg font-extrabold">Clutch<span className="text-accent">Vela</span></div>
            <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Boosting</div>
          </div>
        </div>

        {import.meta.env.VITE_APP_ENV === "staging" && <p className="mb-3 text-xs font-semibold text-accent">{t("experience.staging")}</p>}
        {confirmationEmail ? <div role="status" className="space-y-5">
          <MailCheck className="h-10 w-10 text-accent" aria-hidden />
          <h1 className="text-2xl font-bold">{t("authFlow.confirmTitle")}</h1>
          <p className="break-words text-sm leading-relaxed text-muted-foreground">{t("authFlow.confirmBody", {email:confirmationEmail})}</p>
          <Button className="w-full" onClick={() => {setConfirmationEmail(null);setMode("signin");}}>{t("auth.signIn")}</Button>
          <Button variant="outline" className="w-full" onClick={() => {setConfirmationEmail(null);setMode("signup");}}>{t("authFlow.changeEmail")}</Button>
        </div> : <>
        <h1 className="text-2xl font-bold">{t(mode === "signin" ? "auth.welcomeBackTitle" : "auth.createAccountTitle")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t(mode === "signin" ? "auth.signInSubtitle" : "auth.signUpSubtitle")}
        </p>

        {mode === "signup" && refCode && (
          <div className="mt-4 rounded-lg border border-accent/40 bg-accent/10 px-3 py-2 text-sm">
            {t("auth.referralApplied", {value:refCode})}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" aria-busy={busy}>
          {mode === "signup" && (
            <div>
              <Label htmlFor="displayName">{t("auth.displayNameLabel")}</Label>
              <Input id="displayName" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="ClutchPlayer" maxLength={50} required />
            </div>
          )}
          <div>
            <Label htmlFor="email">{t("auth.emailLabel")}</Label>
            <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" maxLength={255} required />
          </div>
          <div>
            <Label htmlFor="password">{t("auth.passwordLabel")}</Label>
            <PasswordInput id="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "signup" ? "new-password" : "current-password"} aria-describedby={mode === "signup" ? "password-requirements" : undefined} minLength={mode === "signup" ? 8 : undefined} pattern={mode === "signup" ? "(?=.*[A-Z]).{8,}" : undefined} title={mode === "signup" ? t("authFlow.rules") : undefined} placeholder={t(mode === "signup" ? "auth.passwordPlaceholderSignup" : "auth.passwordPlaceholderSignin")} maxLength={72} required />
            {mode === "signup" && <p id="password-requirements" className="mt-2 text-xs text-muted-foreground">{t("authFlow.rules")}</p>}
            {mode === "signin" && (
              <button
                type="button"
                onClick={()=>{setRecoveryResult(null);setPassword("");navigate("/auth?mode=recovery",{state:{from}})}}
                disabled={forgotBusy}
                className="min-h-11 text-sm font-semibold text-accent hover:underline disabled:opacity-50"
              >
                {t(forgotBusy ? "auth.sending" : "auth.forgotPassword")}
              </button>
            )}
          </div>
          <Button type="submit" variant="hero" size="lg" className="w-full" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {t(mode === "signin" ? "auth.signIn" : "auth.createAccount")}
          </Button>
        </form>

        <div className="mt-6 text-center text-sm text-muted-foreground">
          {mode === "signin" ? (
            <>{t("auth.noAccount")} <button onClick={() => setMode("signup")} className="min-h-11 font-semibold text-accent hover:underline">{t("auth.signUp")}</button></>
          ) : (
            <>{t("auth.haveAccount")} <button onClick={() => setMode("signin")} className="min-h-11 font-semibold text-accent hover:underline">{t("auth.signIn")}</button></>
          )}
        </div>
        </>}
      </div>
    </main>
  );
};

export default Auth;
