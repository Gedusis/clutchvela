import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Header } from "@/components/sections/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { useAuth } from "@/hooks/useAuth";
import { useLocale } from "@/i18n/LocaleContext";
import { supabase } from "@/integrations/supabase/client";
import { verifyAccountPassword } from "@/lib/accountPassword";
import { UserRound, KeyRound, LogOut } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

function AccountSession() {
  const { user, signOut } = useAuth();
  const { t } = useLocale();
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true), [loadError, setLoadError] = useState(false), [retry, setRetry] = useState(0);
  const [nameBusy, setNameBusy] = useState(false), [nameError, setNameError] = useState(""), [nameSaved, setNameSaved] = useState(false);
  const [current, setCurrent] = useState(""), [password, setPassword] = useState(""), [confirm, setConfirm] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false), [passwordError, setPasswordError] = useState(""), [passwordSaved, setPasswordSaved] = useState(false);
  const [exitBusy, setExitBusy] = useState(false), [exitError, setExitError] = useState(false), [confirmExit, setConfirmExit] = useState(false);
  const nameLock = useRef(false), passwordLock = useRef(false), exitLock = useRef(false), active = useRef(true);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  const [saving,setSaving]=useState(false), [saveError,setSaveError]=useState(false);
  const [options,setOptions]=useState<{id:string;order_number:string}[] | null>(null);
  async function findOrders() {
    if (!user?.is_anonymous || saving) return;
    setSaving(true);setSaveError(false);setConfirmExit(false);
    try {
      const result=await supabase.from("orders").select("id,order_number")
        .eq("user_id",user.id).in("status",["paid","in_progress","completed"]).order("created_at",{ascending:false});
      if(result.error)throw result.error;
      if(active.current)setOptions(result.data);
    } catch { if(active.current)setSaveError(true); }
    finally {if(active.current)setSaving(false);}
  }
  const registered = Boolean(user && !user.is_anonymous && user.email);

  useEffect(() => {
    if (!registered || !user) { setLoading(false); return; }
    let mounted = true; setLoading(true); setLoadError(false);
    (async () => { try {
      const { data, error } = await supabase.from("profiles").select("display_name").eq("user_id", user.id).maybeSingle();
      if (error || !data) throw error || Error("Profile unavailable");
      if (mounted) setName(data.display_name || "");
    } catch { if (mounted) setLoadError(true); }
    finally { if (mounted) setLoading(false); } })();
    return () => { mounted = false; };
  }, [registered, user?.id, retry]);

  async function saveName(event: React.FormEvent) {
    event.preventDefault(); if (!registered || !user || nameLock.current) return;
    const value = name.trim(); setNameSaved(false); setNameError("");
    if (value.length < 2 || value.length > 50) { setNameError(t("accountSettings.nameRule")); return; }
    nameLock.current = true; setNameBusy(true);
    try { const { data, error } = await supabase.from("profiles").update({ display_name: value }).eq("user_id", user.id).select("user_id");
      if (error || !data?.length) throw error || Error(t("accountSettings.saveFailed"));
      if (active.current) { setName(value); setNameSaved(true); }
    } catch { if (active.current) setNameError(t("accountSettings.saveFailed")); }
    finally { if (active.current) setNameBusy(false); nameLock.current = false; }
  }
  async function changePassword(event: React.FormEvent) {
    event.preventDefault(); if (!registered || !user?.email || passwordLock.current) return;
    setPasswordError(""); setPasswordSaved(false);
    if (!current || password.length < 8 || password.length > 72 || !/[A-Z]/.test(password)) { setPasswordError(t("authFlow.rules")); return; }
    if (password !== confirm) { setPasswordError(t("resetPassword.toastMismatchTitle")); return; }
    if (password === current) { setPasswordError(t("accountSettings.different")); return; }
    passwordLock.current = true; setPasswordBusy(true);
    try {
      await verifyAccountPassword(user.email, current, user.id);
      if (!active.current) return;
      const { error } = await supabase.auth.updateUser({ password, current_password: current });
      if (error) throw error;
      if (active.current) { setCurrent(""); setPassword(""); setConfirm(""); setPasswordSaved(true); }
    } catch (error) { if (active.current) {
      const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
      setPasswordError(t(code === "invalid_credentials" || code === "current_password_mismatch" ? "accountSettings.wrongCurrent" : code === "weak_password" ? "accountSettings.weak" : "accountSettings.passwordFailed"));
    } } finally { if (active.current) setPasswordBusy(false); passwordLock.current = false; }
  }
  async function exit() {
    if (exitLock.current) return; exitLock.current = true; setExitBusy(true); setExitError(false);
    try { await signOut(); } catch { if (active.current) setExitError(true); }
    finally { if (active.current) { setExitBusy(false); setConfirmExit(false); } exitLock.current = false; }
  }

  return <div className="min-h-screen bg-background"><Header variant="product"/><main id="main-content" className="container max-w-4xl py-5 sm:py-10">
    <Link to="/dashboard" className="inline-flex min-h-11 items-center text-sm text-muted-foreground hover:text-foreground">{t("orderDetail.backToDashboard")}</Link>
    <h1 className="mt-5 text-3xl font-extrabold">{t("accountSettings.title")}</h1><p className="mt-2 text-muted-foreground">{t("accountSettings.subtitle")}</p>
    {!registered ? <section className="mt-8 rounded-2xl border border-accent/30 bg-card/70 p-6"><h2 className="text-xl font-bold">{t("accountSettings.guest")}</h2><p className="mt-3 leading-relaxed text-muted-foreground">{t("accountSettings.guestBody")}</p><Button asChild className="mt-5" variant="outline"><Link to="/dashboard">{t("nav.dashboard")}</Link></Button></section> : <div className="mt-8 grid gap-6 md:grid-cols-2">
      <section className="rounded-2xl border border-border bg-card/70 p-6"><h2 className="flex items-center gap-2 text-xl font-bold"><UserRound aria-hidden className="h-5 w-5 text-accent" />{t("accountSettings.profile")}</h2>
        <p className="mb-6 mt-3 break-all text-sm text-muted-foreground">{user?.email}</p>
        {loading ? <p role="status">{t("common.loading")}</p> : loadError ? <div role="alert"><p>{t("accountSettings.loadFailed")}</p><Button type="button" variant="outline" className="mt-4" onClick={() => setRetry(value => value + 1)}>{t("common.tryAgain")}</Button></div> : <form onSubmit={saveName} aria-busy={nameBusy} className="space-y-3"><Label htmlFor="account-name">{t("auth.displayNameLabel")}</Label><Input id="account-name" autoComplete="nickname" required minLength={2} maxLength={50} value={name} onChange={event => { setName(event.target.value); setNameSaved(false); }} disabled={nameBusy} /><p className="text-sm text-muted-foreground">{t("accountSettings.nameRule")}</p>{nameError && <p role="alert" className="text-sm text-destructive">{nameError}</p>}{nameSaved && <p role="status" className="text-sm text-success">{t("accountSettings.nameSaved")}</p>}<Button type="submit" variant="hero" disabled={nameBusy}>{t(nameBusy ? "common.loading" : "common.save")}</Button></form>}
      </section>
      <section className="rounded-2xl border border-border bg-card/70 p-6"><h2 className="mb-6 flex items-center gap-2 text-xl font-bold"><KeyRound aria-hidden className="h-5 w-5 text-accent" />{t("accountSettings.password")}</h2>
        <form onSubmit={changePassword} aria-busy={passwordBusy} className="space-y-4">
          <div><Label htmlFor="account-current">{t("accountSettings.current")}</Label><PasswordInput id="account-current" className="mt-2" autoComplete="current-password" required maxLength={72} value={current} onChange={event => setCurrent(event.target.value)} disabled={passwordBusy} /></div>
          <div><Label htmlFor="account-password">{t("resetPassword.newPasswordLabel")}</Label><PasswordInput id="account-password" className="mt-2" autoComplete="new-password" required minLength={8} maxLength={72} pattern="(?=.*[A-Z]).{8,}" aria-describedby="account-password-rules" value={password} onChange={event => { setPassword(event.target.value); setPasswordSaved(false); }} disabled={passwordBusy} /><p id="account-password-rules" className="mt-2 text-sm text-muted-foreground">{t("authFlow.rules")}</p></div>
          <div><Label htmlFor="account-confirm">{t("resetPassword.confirmLabel")}</Label><PasswordInput id="account-confirm" className="mt-2" autoComplete="new-password" required maxLength={72} value={confirm} onChange={event => setConfirm(event.target.value)} disabled={passwordBusy} /></div>
          {passwordError && <p role="alert" className="text-sm text-destructive">{passwordError}</p>}{passwordSaved && <p role="status" className="text-sm text-success">{t("accountSettings.passwordSaved")}</p>}
          <Button type="submit" variant="hero" disabled={passwordBusy}>{t(passwordBusy ? "common.loading" : "resetPassword.submit")}</Button>
        </form><Link to="/auth?mode=recovery" className="mt-5 block text-sm text-accent hover:underline">{t("accountSettings.forgot")}</Link>
      </section>
    </div>}
    <section id="session" className="mt-6 rounded-2xl border border-border bg-card/70 p-6"><h2 className="text-xl font-bold">{t("accountSettings.session")}</h2><p className="mt-2 text-sm text-muted-foreground">{t(registered ? "accountSettings.exitBody" : "accountSettings.guestExit")}</p>{user?.is_anonymous && <div className="mt-4">
      <Button variant="hero" type="button" disabled={saving||exitBusy} onClick={findOrders}>{t(saving?"common.loading":"access.access")}</Button>
      {saveError&&<p role="alert">{t("orderFlow.ordersError")} <Link className="context-link" to="/contact">{t("orderFlow.support")}</Link></p>}
      {options && <div className="mt-3 grid gap-2" role="status">
        {options.length===0 && <Link className="context-link" to="/contact?topic=Order+question">{t("orderFlow.support")}</Link>}
        {options.map(o=><Link className="context-link py-2" key={o.id} to={"/checkout/success/"+o.id}>{o.order_number} · {t("orderFlow.saveEmail")}</Link>)}
      </div>}
    </div>}{exitError && <p role="alert" className="mt-3 text-sm text-destructive">{t("accountSettings.exitFailed")}</p>}<Button type="button" variant="outline" className="mt-5" disabled={saving || exitBusy || nameBusy || passwordBusy} onClick={() => { if (registered) void exit(); else setConfirmExit(true); }}><LogOut aria-hidden className="h-4 w-4" />{t(exitBusy ? "common.loading" : "nav.signOut")}</Button></section>
    <AlertDialog open={confirmExit} onOpenChange={setConfirmExit}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{t("accountSettings.leaveGuest")}</AlertDialogTitle><AlertDialogDescription>{t("accountSettings.guestExit")}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter className="flex-wrap gap-2"><Button disabled={saving||exitBusy} onClick={findOrders}>{t("access.access")}</Button><AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel><AlertDialogAction disabled={exitBusy} onClick={event => { event.preventDefault(); void exit(); }}>{t("nav.signOut")}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </main></div>;
}
export default function Account() { const { user } = useAuth(); return <AccountSession key={user?.id || "guest"} />; }
