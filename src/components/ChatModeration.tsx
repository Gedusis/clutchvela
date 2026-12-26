import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/i18n/LocaleContext";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { boundedRead } from "@/lib/boundedRead";
import { subscribeWithSnapshot } from "@/lib/realtimeSnapshot";

type Flag = Tables<"admin_chat_reviews">;
const pageSize = 20;
const touch = "h-auto min-h-11 whitespace-normal";
const roleKeys: Record<string, string> = {
  customer: "orderDetail.roleCustomer", booster: "orderDetail.roleBooster", admin: "orderDetail.roleAdmin",
};

export function ChatModeration({ active, onCount }: { active: boolean; onCount: (count: number | null) => void }) {
  const { t, language } = useLocale();
  const [history, setHistory] = useState(false);
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<Flag[]>([]);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const refresh = () => setRevision(value => value + 1);

  useEffect(() => {
    const channel = supabase.channel("admin-chat-review")
      .on("postgres_changes", { event: "*", schema: "public", table: "order_chat_flags" }, refresh);
    subscribeWithSnapshot(channel, refresh);
    return () => { void supabase.removeChannel(channel); };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function read() {
      setLoading(true);
      setFailed(false);
      if (!active) {
        setRows([]);
        setHistory(false);
        setPage(0);
        setSaveError(false);
      }
      try {
        // Other admin panels need only the pending count, never the chat text.
        if (!active || history) {
          const result = await boundedRead(s => supabase.from("admin_chat_reviews")
            .select("id", { count: "exact", head: true }).is("decision", null).abortSignal(s), signal);
          if (result.error) throw result.error;
          if (!signal.aborted) onCount(result.count);
          if (!active) return;
        }
        const { data, error, count } = await boundedRead(s => {
          const query = supabase.from("admin_chat_reviews").select("*", { count: "exact" });
          return (history ? query.not("decision", "is", null) : query.is("decision", null))
            .order(history ? "reviewed_at" : "created_at", { ascending: false }).order("id")
            .range(page * pageSize, (page + 1) * pageSize).abortSignal(s);
        }, signal);
        if (error) throw error;
        if (signal.aborted) return;
        if (!history) onCount(count);
        if (!data?.length && page > 0) setPage(page - 1);
        setRows(data ?? []);
      } catch {
        if (!signal.aborted) {
          setFailed(true);
          onCount(null);
        }
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    }
    void read();
    return () => controller.abort();
  }, [active, history, onCount, page, revision]);

  async function review(id: string, decision: NonNullable<Flag["decision"]>) {
    if (saving) return;
    setSaving(true);
    setSaveError(false);
    try {
      const { error } = await supabase.rpc("review_chat_flag", { _flag_id: id, _decision: decision });
      if (error) throw error;
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
      refresh();
    }
  }

  if (!active) return null;
  const time = (stamp: string) => new Date(stamp).toLocaleString(language, { dateStyle: "medium", timeStyle: "short" });
  return (
    <section aria-labelledby="moderation-heading" className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="moderation-heading" className="text-xl font-bold">{t("moderation.queue")}</h2>
        <Button className={touch} variant="outline" onClick={refresh} disabled={loading}>
          <RefreshCw aria-hidden className="h-4 w-4" />{t("adminDesign.refresh")}
        </Button>
      </div>
      <div className="flex flex-wrap gap-2">
        {[false, true].map(done => (
          <Button key={String(done)} className={touch} variant={history === done ? "default" : "outline"}
            aria-pressed={history === done} onClick={() => { setHistory(done); setPage(0); setSaveError(false); }}>
            {t(done ? "moderation.history" : "common.pending")}
          </Button>
        ))}
      </div>
      {saveError && <p role="alert" className="text-destructive">{t("common.somethingWentWrong")}</p>}
      {failed ? <p role="alert" className="text-destructive">{t("experience.loadError")}</p> :
        loading ? <p role="status">{t("common.loading")}</p> :
        !rows.length ? <p role="status" className="text-muted-foreground">{t(history ? "moderation.emptyHistory" : "moderation.empty")}</p> :
        rows.slice(0, pageSize).map(flag => (
          <article key={flag.id} className="space-y-3 rounded-xl border border-border bg-card p-4 text-sm sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold">{t("moderation.reasons." + flag.reason)}</h3>
              <time dateTime={flag.created_at} className="text-xs text-muted-foreground">{time(flag.created_at)}</time>
            </div>
            <p className="font-medium">{flag.order_number} · {roleKeys[flag.sender_role] ? t(roleKeys[flag.sender_role]) : flag.sender_role} · {t(flag.message_id ? "moderation.manual" : "moderation.auto")}</p>
            {flag.message_id ?
              <blockquote className="max-h-56 overflow-y-auto whitespace-pre-wrap break-words border-l-2 border-accent pl-3">{flag.message}</blockquote> :
              <p className="text-muted-foreground">{t("moderation.noText")}</p>}
            <div className="space-y-1 break-words text-xs text-muted-foreground">
              {flag.sender_id && <p>{t("moderation.sender")} · {flag.sender_id}</p>}
              {flag.reporter_id && <p>{t("moderation.reporter")} · {flag.reporter_id}</p>}
              {flag.decision && flag.reviewed_at && <p>{t("moderation." + flag.decision)} · {time(flag.reviewed_at)} · {flag.reviewed_by}</p>}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline" className={touch}>
                <Link to={"/orders/" + flag.order_id + (flag.message_id ? "#message-" + flag.message_id : "#order-chat")}>{t("moderation.open")}</Link>
              </Button>
              {!flag.decision && <>
                <Button className={touch} disabled={saving} onClick={() => review(flag.id, "reviewed")}>{t("moderation.review")}</Button>
                <Button className={touch} variant="ghost" disabled={saving} onClick={() => review(flag.id, "dismissed")}>{t("moderation.dismiss")}</Button>
              </>}
            </div>
          </article>
        ))}
      {!failed && !loading && (page > 0 || rows.length > pageSize) && (
        <div className="flex flex-wrap justify-between gap-2">
          <Button className={touch} variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>{t("common.back")}</Button>
          <Button className={touch} variant="outline" disabled={rows.length <= pageSize} onClick={() => setPage(page + 1)}>{t("common.next")}</Button>
        </div>
      )}
    </section>
  );
}
