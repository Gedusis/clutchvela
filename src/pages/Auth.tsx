import { translate } from "@/i18n/LocaleContext";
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
import { ArrowLeft, Loader2 } from "lucide-react";
const logo = "/clutchvela.svg";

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
  const [forgotBusy, setForgotBusy] = useState(false);
  const { user, loading } = useAuth();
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
    if (!loading && user && !user.is_anonymous) navigate(destination, { replace: true });
  }, [user, loading, navigate, destination]);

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
              ref: refCode || (typeof localStorage !== "undefined" ? localStorage.getItem("ekb_ref") || "" : ""),
            },
          },
        });
        if (error) throw error;
        toast({ title: "Welcome to ClutchVela!", description: data.session ? "Account created." : "Check your email to confirm your account." });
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
        toast({ title: "Welcome back", description: "Logged in successfully." });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      toast({ title: "Authentication error", description: msg, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async () => {
    const trimmed = email.trim();
    if (!trimmed) {
      toast({ title: "Enter your email", description: "Type your account email above first.", variant: "destructive" });
      return;
    }
    setForgotBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(trimmed, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setForgotBusy(false);
    if (error) {
      toast({ title: "Could not send reset email", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Check your email", description: "If an account exists, a reset link was sent." });
  };

  if (params.get("mode") === "recovery") return (
    <main id="main-content" className="flex min-h-screen items-center justify-center bg-background px-4 py-16">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8">
        <Link to="/auth" className="text-sm text-muted-foreground hover:text-foreground">← Sign in</Link>
        <h1 className="mb-3 mt-6 text-2xl font-bold">Reset your password</h1>
        <p className="mb-6 text-sm text-muted-foreground">Enter your account email. If an account exists, we will send a reset link. Check your spam folder too.</p>
        <form onSubmit={event => {event.preventDefault();void handleForgotPassword();}}>
          <Label htmlFor="recovery-email">Email</Label>
          <Input id="recovery-email" className="mb-5 mt-2" type="email" autoComplete="email" required value={email} onChange={event=>setEmail(event.target.value)} />
          <Button className="w-full" disabled={forgotBusy} type="submit">{forgotBusy ? "Sending…" : "Send reset link"}</Button>
        </form>
        <Link to="/contact?topic=Account+recovery" className="mt-5 block text-sm text-accent">Forgot your email? Contact support →</Link>
      </div>
    </main>
  );

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4">
      <div className="absolute inset-0 -z-10" style={{ background: "var(--gradient-hero)" }} aria-hidden />
      <Link to="/" className="absolute left-6 top-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back home
      </Link>

      <div className="w-full max-w-md rounded-2xl border border-border bg-card/80 p-8 backdrop-blur-xl shadow-[var(--shadow-card)]">
        <div className="mb-6 flex items-center gap-3">
          <img src={logo} alt="ClutchVela" className="h-12 w-12" width={48} height={48} />
          <div>
            <div className="text-lg font-extrabold">Clutch<span className="text-accent">Vela</span></div>
            <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Boosting</div>
          </div>
        </div>

        {import.meta.env.VITE_APP_ENV === "staging" && <p className="mb-3 text-xs font-semibold text-accent">{translate("experience.staging")}</p>}
        <h1 className="text-2xl font-bold">{mode === "signin" ? "Welcome back" : "Create your account"}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {mode === "signin" ? "Sign in to track your boost." : "Track orders, chat with boosters, climb fast."}
        </p>

        {mode === "signup" && refCode && (
          <div className="mt-4 rounded-lg border border-accent/40 bg-accent/10 px-3 py-2 text-sm">
            🎁 Referral code <span className="font-mono font-bold text-accent">{refCode}</span> applied — your friend earns 5% credit on your first orders.
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode === "signup" && (
            <div>
              <Label htmlFor="displayName">Display name</Label>
              <Input id="displayName" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="ClutchPlayer" maxLength={50} required />
            </div>
          )}
          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" maxLength={255} required />
          </div>
          <div>
            <Label htmlFor="password">Password</Label>
            <PasswordInput id="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "signup" ? "new-password" : "current-password"} aria-describedby={mode === "signup" ? "password-requirements" : undefined} minLength={mode === "signup" ? 8 : undefined} pattern={mode === "signup" ? "(?=.*[A-Z]).{8,}" : undefined} title={mode === "signup" ? "At least 8 characters and 1 uppercase letter." : undefined} placeholder={mode === "signup" ? "Create a password" : "Your password"} maxLength={72} required />
            {mode === "signup" && <p id="password-requirements" className="mt-2 text-xs text-muted-foreground">At least 8 characters and 1 uppercase letter.</p>}
            {mode === "signin" && (
              <button
                type="button"
                onClick={handleForgotPassword}
                disabled={forgotBusy}
                className="mt-2 text-xs font-semibold text-accent hover:underline disabled:opacity-50"
              >
                {forgotBusy ? "Sending…" : "Forgot password?"}
              </button>
            )}
          </div>
          <Button type="submit" variant="hero" size="lg" className="w-full" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === "signin" ? "Sign in" : "Create account"}
          </Button>
        </form>

        <div className="mt-6 text-center text-sm text-muted-foreground">
          {mode === "signin" ? (
            <>Don't have an account? <button onClick={() => setMode("signup")} className="font-semibold text-accent hover:underline">Sign up</button></>
          ) : (
            <>Already have an account? <button onClick={() => setMode("signin")} className="font-semibold text-accent hover:underline">Sign in</button></>
          )}
        </div>
      </div>
    </div>
  );
};

export default Auth;