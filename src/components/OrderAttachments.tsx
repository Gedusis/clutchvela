import { subscribeWithSnapshot } from "@/lib/realtimeSnapshot";
import { useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useLocale } from "@/i18n/LocaleContext";
import { Button } from "@/components/ui/button";
const db = supabase as SupabaseClient;
type Attachment = { id: string; filename: string; storage_path: string };
export function OrderAttachments({ orderId }: { orderId: string }) {
  const { user } = useAuth();
  const { t } = useLocale();
  const [rows, setRows] = useState<Attachment[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const file = useRef<HTMLInputElement>(null);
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
          if (error) setError(error.message);
          else
            setRows((current) => [
              ...new Map(
                [...(data || []), ...current].map((row) => [row.id, row]),
              ).values(),
            ]);
        });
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
  }, [orderId]);
  async function upload() {
    const media = file.current?.files?.[0];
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
      if (file.current) file.current.value = "";
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function open(path: string) {
    const tab = window.open("about:blank", "_blank");
    if (tab) tab.opener = null;
    const { data, error } = await supabase.storage
      .from("order-attachments")
      .createSignedUrl(path, 60);
    if (error) {
      tab?.close();
      setError(error.message);
      return;
    }
    if (tab) tab.location.replace(data.signedUrl);
    else window.location.assign(data.signedUrl);
  }
  return (
    <div className="mt-5 border-t border-border pt-5">
      <h3 className="mb-3 text-sm font-semibold">
        {t("experience.attachment")}
      </h3>
      <div className="flex flex-wrap gap-3">
        <input
          ref={file}
          type="file"
          accept="image/png,image/jpeg,application/pdf"
          aria-label={t("experience.attachFile")}
          className="min-w-0 flex-1 text-xs"
        />
        <Button variant="outline" size="sm" disabled={busy} onClick={upload}>
          {t("experience.attachFile")}
        </Button>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-xs text-destructive">
          {error}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {rows.map((row) => (
          <button
            key={row.id}
            onClick={() => open(row.storage_path)}
            className="max-w-full rounded-lg border border-border px-3 py-2 text-left text-xs text-accent [overflow-wrap:anywhere]"
          >
            {row.filename} ↗
          </button>
        ))}
      </div>
    </div>
  );
}
