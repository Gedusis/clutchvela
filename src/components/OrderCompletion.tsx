import { useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useLocale } from "@/i18n/LocaleContext";
import { supabase } from "@/integrations/supabase/client";
import type { OrderRow } from "@/lib/orderHelpers";

interface Props {
  order: Pick<OrderRow, "id" | "order_number" | "booster_id" | "game" | "region" | "from_rank" | "to_rank">;
  onCancel: () => void;
  onComplete: () => void;
}

export function OrderCompletion({ order, onCancel, onComplete }: Props) {
  const { t } = useLocale();
  const { user, isAdmin, isBooster } = useAuth();
  const assigned = !isAdmin && isBooster && user?.id === order.booster_id;
  const [decoded, setDecoded] = useState(false);
  const { toast } = useToast();
  const [choices, setChoices] = useState<{user_id: string; display_name: string}[]>();
  const [choice, setChoice] = useState(order.booster_id ?? "");
  const [message, setMessage] = useState(() => t("completion.default"));
  const [image, setImage] = useState<File>();
  const [preview, setPreview] = useState("");
  const [invalidImage, setInvalidImage] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isAdmin || order.booster_id) return;
    let active = true;
    async function load() {
      try {
        const { data, error } = await supabase.rpc("admin_completion_boosters",{ _order_id: order.id });
        if (error || !data) throw error;
        if (active) setChoices(data);
      } catch {
        if (active) setError("experience.loadError");
      }
    }
    void load();
    return () => { active = false; };
  }, [order.id, order.booster_id, isAdmin]);

  useEffect(() => {
    if (!image) return;
    const url = URL.createObjectURL(image);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);

  function selectImage(next?: File) {
    setError("");
    setDecoded(false);
    setPreview("");
    const invalid = !!next && (!["image/png","image/jpeg"].includes(next.type) || !next.size || next.size > 10 * 1024 * 1024);
    setInvalidImage(invalid);
    setImage(invalid ? undefined : next);
  }

  const manual = choice === "manual";
  const ready = (isAdmin || (assigned && !!image && decoded)) && !!choice && !!message.trim() && !invalidImage && !busy;
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!ready || !user || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    let path: string | null = null;
    try {
      if (image) {
        const name = order.id + "/" + user.id + "/" + crypto.randomUUID() + (image.type === "image/png" ? ".png" : ".jpg");
        const stored = await supabase.storage.from("order-attachments").upload(name, image, { upsert: false });
        if (stored.error) { setError(assigned ? "completion.retryImage" : "completion.upload"); return; }
        path = name;
      }
      const { data, error } = assigned
        ? await supabase.rpc("booster_complete_order", {
          _order_id: order.id, _message: message.trim(), _image_path: path!,
        })
        : await supabase.rpc("admin_complete_order", {
        _order_id: order.id, _expected_booster: order.booster_id, _booster_id: manual ? null : choice,
        _manual: manual, _message: message.trim(), _image_path: path,
      });
      if (error || data !== "completed") {
        // Only discard a staged file on a definite rejection. A lost response can follow a commit.
        if (path && data) await supabase.storage.from("order-attachments").remove([path]);
        if (assigned && data === "held") setError("completion.paused");
        else if (data && ["payment","abuse","contact","credentials"].includes(data)) setError("moderation.blocked." + data);
        else if (data && ["changed","ineligible","held","image"].includes(data)) setError("completion." + data);
        else setError("completion.unknown");
        return;
      }
      toast({title:t("orderDetail.toastOrderCompletedTitle"), description:t("completion.sent")});
      onComplete();
    } catch { setError("completion.unknown"); }
    finally { submitting.current = false; setBusy(false); }
  }

  if (!user || (!isAdmin && !assigned)) return null;
  return <Dialog open onOpenChange={open => {if (!open && !submitting.current) onCancel();}}>
    <DialogContent className="max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-md gap-4 overflow-y-auto overscroll-contain rounded-xl p-4 sm:p-6 [&>button]:right-1 [&>button]:top-1 [&>button]:grid [&>button]:size-11 [&>button]:place-items-center">
      <DialogHeader className="min-w-0 pr-8 text-left">
        <DialogTitle>{t("room.confirm")}</DialogTitle>
        <DialogDescription className="[overflow-wrap:anywhere]">
          {order.order_number} · {order.game} · {order.region}<br/>{order.from_rank} → {order.to_rank}
        </DialogDescription>
      </DialogHeader>
      <form className="grid min-w-0 grid-cols-1 gap-4" onSubmit={submit} aria-busy={busy}>
        <div className="space-y-2">
          {!order.booster_id && <>
            <label htmlFor="completion-booster" className="text-sm font-semibold">{t("completion.booster")}</label>
            <Select value={choice} disabled={busy} onValueChange={value=>{setChoice(value);setError("");}}>
              <SelectTrigger id="completion-booster" className="h-auto min-h-11 gap-2 text-left [&>span]:line-clamp-none [&>span]:break-words">
                <SelectValue placeholder={t("completion.choose")}/>
              </SelectTrigger>
              <SelectContent className="max-w-[90vw]">
                <SelectItem className="min-h-11" value="manual">{t("completion.manual")}</SelectItem>
                {choices?.map(row=><SelectItem className="min-h-11 [overflow-wrap:anywhere]" key={row.user_id} value={row.user_id}>{row.display_name}</SelectItem>)}
              </SelectContent>
            </Select>
          </>}
          {!order.booster_id && choice && !manual && <p className="text-sm">{t("completion.access")}</p>}
          <p className="border-l-2 border-accent pl-3 text-sm text-muted-foreground" aria-live="polite">
            {t(assigned ? "completion.share" : manual ? "completion.noEarnings" : choice ? "completion.earnings" : choices?.length===0 ? "completion.none" : "completion.explain")}
          </p>
        </div>
        <div className="space-y-2">
          <label htmlFor="completion-message" className="text-sm font-semibold">{t("completion.message")}</label>
          <Textarea id="completion-message" className="min-h-24 text-base" required maxLength={2000}
            value={message} disabled={busy} onChange={event=>{setMessage(event.target.value); setError("");}}/>
        </div>
        <div className="space-y-2">
          <input ref={input} type="file" hidden accept="image/png,image/jpeg" aria-label={t("completion.screenshot")}
            onChange={event=>{const file=event.target.files?.[0]; if(file) selectImage(file); event.target.value="";}}/>
          {image && preview && <img src={preview} alt={t("completion.screenshot")} onLoad={()=>setDecoded(true)} onError={()=>setInvalidImage(true)}
            className="max-h-40 w-full rounded-lg border border-border object-contain"/>}
          <div className="flex items-center gap-2">
            <Button type="button" className="h-auto min-h-11 min-w-0 flex-1 whitespace-normal" disabled={busy}
              variant="outline" onClick={()=>input.current?.click()}><ImagePlus aria-hidden/>{t("completion.screenshot")}</Button>
            {(image || invalidImage) && <Button className="size-11 shrink-0" variant="ghost" type="button" disabled={busy}
              aria-label={t("completion.remove")} onClick={()=>selectImage()}><X aria-hidden/></Button>}
          </div>
          <p className="text-xs text-muted-foreground">{t(assigned ? "completion.required" : "completion.private")}</p>
          {invalidImage && <p role="alert" className="text-sm">{t("completion.image")}</p>}
        </div>
        {error && <p role="alert" className="border-l-2 border-destructive pl-3 text-sm">{t(error)}</p>}
        <div className="flex flex-wrap-reverse gap-2">
          <Button type="button" variant="outline" disabled={busy} className="min-h-11 grow" onClick={onCancel}>{t("common.cancel")}</Button>
          <Button type="submit" className="h-auto min-h-11 grow whitespace-normal" disabled={!ready}>
            {busy?<Loader2 aria-hidden className="motion-safe:animate-spin"/>:<Send aria-hidden/>}{t("completion.submit")}
          </Button>
        </div>
      </form>
    </DialogContent>
  </Dialog>;
}
