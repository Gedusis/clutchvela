import { useState } from "react";
import { Flag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useLocale } from "@/i18n/LocaleContext";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

const reasons = ["contact", "credentials", "payment", "abuse", "other"] as const;
type Reason = Tables<"admin_chat_reviews">["reason"];

export function ReportMessage({ messageId }: { messageId: string }) {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<Reason>();
  const [status, setStatus] = useState<"idle" | "busy" | "sent" | "error">("idle");
  const busy = status === "busy";

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!reason || busy) return;
    setStatus("busy");
    try {
      const { error } = await supabase.rpc("report_order_message", { _message_id: messageId, _reason: reason });
      if (error) throw error;
      setOpen(false);
      setStatus("sent");
    } catch {
      setStatus("error");
    }
  }

  if (status === "sent") return <span role="status" className="text-xs text-muted-foreground">{t("moderation.reported")}</span>;
  return (
    <Dialog open={open} onOpenChange={value => {
      if (busy) return;
      setOpen(value);
      setStatus("idle");
      setReason(undefined);
    }}>
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" size="sm" className="min-h-11 gap-1 px-2 text-xs text-muted-foreground">
          <Flag aria-hidden className="h-3.5 w-3.5" />{t("moderation.report")}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto motion-reduce:animate-none">
        <DialogHeader>
          <DialogTitle className="pr-5">{t("moderation.reportTitle")}</DialogTitle>
          <DialogDescription>{t("moderation.reportInfo")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} aria-busy={busy}>
          <fieldset disabled={busy}>
            <legend className="text-sm font-bold">{t("moderation.reason")}</legend>
            {reasons.map(option => (
              <label key={option} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 text-sm hover:bg-muted focus-within:ring-2 focus-within:ring-ring">
                <input type="radio" name="reason" value={option} checked={option === reason}
                  onChange={() => setReason(option)} className="h-4 w-4 accent-primary" />
                {t("moderation.reasons." + option)}
              </label>
            ))}
          </fieldset>
          {status === "error" && <p role="alert" className="mt-2 text-sm text-destructive">{t("common.somethingWentWrong")}</p>}
          <DialogFooter className="mt-4 gap-2">
            <Button className="min-h-11" type="button" variant="outline" disabled={busy} onClick={() => setOpen(false)}>{t("common.cancel")}</Button>
            <Button className="min-h-11" type="submit" disabled={!reason || busy}>{t(busy ? "common.loading" : "moderation.submit")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
