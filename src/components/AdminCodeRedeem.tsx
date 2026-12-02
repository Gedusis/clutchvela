import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { KeyRound, Loader2, LifeBuoy } from "lucide-react";
import { useLocale } from "@/i18n/LocaleContext";

/** Lets a signed-in user paste an invite code (admin / support / owner) or
 *  the current month's owner code to grant themselves the matching role.
 *  Also exposes an emergency owner-recovery button (allow-listed emails). */
export const AdminCodeRedeem = () => {
  const { t } = useLocale();
  const { toast } = useToast();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [recovering, setRecovering] = useState(false);

  const submit = async () => {
    if (!code.trim()) return;
    setBusy(true);
    const trimmed = code.trim();
    try {
      // Try invite code first, then the rotating monthly owner code.
      const invite = await supabase.rpc("redeem_admin_code", { _code: trimmed });
      if (invite.error) {
        const owner = await supabase.rpc("redeem_owner_monthly_code", { _code: trimmed });
        if (owner.error) throw new Error(invite.error.message);
        toast({ title: t("staffCode.toastOwnerGrantedTitle"), description: t("staffCode.toastOwnerGrantedDesc") });
      } else {
        toast({ title: t("staffCode.toastAccessGrantedTitle"), description: t("staffCode.toastAccessGrantedDesc") });
      }
      setCode("");
      setTimeout(() => window.location.reload(), 1200);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t("staffCode.toastCouldNotRedeem");
      toast({ title: t("staffCode.toastInvalidCodeTitle"), description: msg, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const recover = async () => {
    setRecovering(true);
    try {
      const { data, error } = await supabase.functions.invoke("owner-recover");
      if (error) throw error;
      const recoveredCode = (data as { code?: string })?.code;
      toast({
        title: t("staffCode.toastOwnerRestoredTitle"),
        description: recoveredCode ? t("staffCode.toastOwnerRestoredDescWithCode", { value: recoveredCode }) : t("staffCode.toastOwnerRestoredDescNoCode"),
      });
      setTimeout(() => window.location.reload(), 1500);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t("staffCode.toastRecoveryFailedTitle");
      toast({ title: t("staffCode.toastRecoveryFailedTitle"), description: msg, variant: "destructive" });
    } finally {
      setRecovering(false);
    }
  };

  return (
    <div className="rounded-2xl border border-border/60 bg-card/60 p-4">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
        <KeyRound className="h-3.5 w-3.5 text-accent" /> {t("staffCode.label")}
      </div>
      <div className="mt-3 flex gap-2">
        <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder={t("staffCode.placeholder")} maxLength={64} />
        <Button onClick={submit} disabled={busy || !code.trim()} variant="outline">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : t("staffCode.submitBtn")}
        </Button>
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">
        {t("staffCode.helperText")}
      </p>
      <div className="mt-3 border-t border-border/60 pt-3">
        <Button
          variant="ghost"
          size="sm"
          className="h-auto gap-1 px-0 text-[11px] text-muted-foreground hover:text-accent"
          onClick={recover}
          disabled={recovering}
        >
          {recovering ? <Loader2 className="h-3 w-3 animate-spin" /> : <LifeBuoy className="h-3 w-3" />}
          {t("staffCode.recoverPrompt")}
        </Button>
      </div>
    </div>
  );
};
