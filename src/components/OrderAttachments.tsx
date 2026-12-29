import { subscribeWithSnapshot } from "@/lib/realtimeSnapshot";
import { useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useLocale } from "@/i18n/LocaleContext";
import { Paperclip, FileText, X, Upload, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
const db = supabase as SupabaseClient;
type Attachment = { id: string; filename: string; storage_path: string };
export function OrderFileButton({path, label}: {path:string; label:string}) {
  const { t } = useLocale();
  const [failed,setFailed] = useState(false);
  async function open() {
    const tab = window.open("about:blank", "_blank");
    if (tab) tab.opener = null;
    setFailed(false);
    try {
      const { data, error } = await supabase.storage.from("order-attachments").createSignedUrl(path, 60);
      if (error || !data?.signedUrl) throw error;
      if (tab) tab.location.replace(data.signedUrl);
      else window.location.assign(data.signedUrl);
    } catch {
      tab?.close();
      setFailed(true);
    }
  }
  return <div className="min-w-0 max-w-full">
    <Button type="button" variant="outline" onClick={open} className="h-auto min-h-11 max-w-full whitespace-normal text-left text-foreground">
      <FileText aria-hidden className="text-accent"/><span className="min-w-0 [overflow-wrap:anywhere]">{label} ↗</span>
    </Button>
    {failed && <p role="alert" className="mt-2 text-sm">{t("fileFlow.openFailed")}</p>}
  </div>;
}

export function OrderAttachments({ orderId }: { orderId: string }) {
  const { user } = useAuth();
  const { t } = useLocale();
  const [rows, setRows] = useState<Attachment[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [selected, setSelected] = useState<File>();
  const file = useRef<HTMLInputElement>(null);
  const [loadError,setLoadError] = useState(false),[retry,setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setRows([]);
    const refresh = () =>
      db
        .from("order_attachments")
        .select("id,filename,storage_path")
        .eq("order_id", orderId)
        .order("created_at")
        .then(({ data, error }) => {
          if (!active) return;
          setLoadError(Boolean(error));
          if (!error)
            setRows((current) => [
              ...new Map(
                [...(data || []), ...current].map((row) => [row.id, row]),
              ).values(),
            ]);
        },() => { if (active) setLoadError(true); });
    void refresh();
    const channel = supabase.channel("attachments-" + orderId).on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "order_attachments",
        filter: "order_id=eq." + orderId,
      },
      ({ new: row }) => {
        setRows((current) =>
          current.some((item) => item.id === row.id)
            ? current
            : [...current, row as Attachment],
        );
      },
    );
    subscribeWithSnapshot(channel, refresh);
    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [orderId,retry]);
  async function upload() {
    const media = selected;
    if (!media || !user || busy) return;
    if (
      media.size > 10 * 1024 * 1024 ||
      !["image/png", "image/jpeg", "application/pdf"].includes(media.type)
    ) {
      setError("PNG / JPEG / PDF · 10 MB");
      return;
    }
    setBusy(true);
    setError("");
    const path =
      orderId +
      "/" +
      user.id +
      "/" +
      crypto.randomUUID() +
      "." +
      { "image/png": "png", "image/jpeg": "jpg", "application/pdf": "pdf" }[
        media.type
      ];
    try {
      const stored = await supabase.storage
        .from("order-attachments")
        .upload(path, media, { upsert: false });
      if (stored.error) throw stored.error;
      const record = await db
        .from("order_attachments")
        .insert({
          order_id: orderId,
          user_id: user.id,
          filename: media.name.slice(0, 200),
          storage_path: path,
        })
        .select("id,filename,storage_path")
        .single();
      if (record.error) {
        await supabase.storage.from("order-attachments").remove([path]);
        throw record.error;
      }
      setRows((current) =>
        current.some((row) => row.id === record.data.id)
          ? current
          : [...current, record.data],
      );
      setSelected(undefined);
      if (file.current) file.current.value = "";
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section id="order-files" className="mt-4 scroll-mt-24 px-1">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-semibold"><Paperclip size={17} aria-hidden/>{t("room.files")} · {rows.length}</h2>
          <p id="file-formats" className="mt-1 text-sm text-muted-foreground">PNG / JPEG / PDF · 10 MB</p>
        </div>
        <input ref={file} type="file" accept="image/png,image/jpeg,application/pdf" hidden
          onChange={event => {
            setSelected(event.target.files?.[0]);
            event.target.value = "";
            setError("");
          }}/>
        <Button variant="outline" aria-describedby="file-formats" className="min-h-11" disabled={busy} onClick={() => file.current?.click()}>
          {t("room.choose")}
        </Button>
      </div>
      {selected && <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3">
        <span className="min-w-0 flex-1 basis-36 text-sm [overflow-wrap:anywhere]">{selected.name}</span>
        <Button variant="ghost" className="size-11 p-0" aria-label={t("common.cancel")} disabled={busy}
          onClick={() => {setSelected(undefined); setError("");}}><X aria-hidden/></Button>
        <Button className="min-h-11" disabled={busy} onClick={upload}>
          {busy ? <Loader2 aria-hidden className="motion-safe:animate-spin"/> : <Upload aria-hidden/>}{t("experience.attachFile")}
        </Button>
      </div>}
      {loadError && <div role="alert" className="mt-3 border-l-2 border-destructive pl-3 text-sm">
        <p>{t("fileFlow.loadFailed")}</p>
        <Button variant="outline" className="mt-2 min-h-11" onClick={()=>setRetry(value=>value+1)}>{t("fileFlow.retry")}</Button>
      </div>}
      {error && <p role="alert" className="mt-3 border-l-2 border-destructive pl-3 text-sm">{error}</p>}
      {rows.length > 0 && <div className="mt-3 flex flex-wrap gap-2">
        {rows.map(row => (
          <OrderFileButton key={row.id} path={row.storage_path} label={row.filename}/>
        ))}
      </div>}
    </section>
  );
}
