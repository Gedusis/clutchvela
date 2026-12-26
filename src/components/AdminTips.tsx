import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/i18n/LocaleContext";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { boundedRead } from "@/lib/boundedRead";
import { formatBilledAmount } from "@/lib/orderHelpers";

type Tip = Database["public"]["Functions"]["admin_order_tips"]["Returns"][number];
type Action = Database["public"]["Functions"]["review_order_tip"]["Args"]["action"];
const pageSize = 25;
const button = "h-auto min-h-11 whitespace-normal";

export function AdminTips() {
  const {t, language} = useLocale();
  const [rows, setRows] = useState<Tip[]>([]);
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    async function read() {
      setLoading(true);
      setFailed(false);
      try {
        const {data, error} = await boundedRead(signal => supabase.rpc("admin_order_tips")
          .order("decision", {nullsFirst: true}).order("payout_reference", {nullsFirst: true})
          .order("paid_at", {ascending: false}).order("id")
          .range(page * pageSize, (page + 1) * pageSize).abortSignal(signal), controller.signal);
        if (error) throw error;
        if (!controller.signal.aborted) setRows(data ?? []);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void read();
    return () => controller.abort();
  }, [page, revision]);

  async function review(tip: Tip, action: Action) {
    if (lock.current) return;
    const amount = formatBilledAmount(tip.amount_cents / 100, tip.currency, language);
    const details = {amount, order: tip.order_number, booster: tip.booster_name || tip.booster_id || ""};
    const reference = action === "sent" ? window.prompt(t("tips.reference", details))?.trim() : undefined;
    if (action === "sent" && !reference) return;
    if ((reference?.length ?? 0) > 120) return setSaveError(true);
    if (!window.confirm(t("tips.confirm_" + action, details))) return;
    lock.current = true;
    setSaving(true);
    setSaveError(false);
    try {
      const {error} = await supabase.rpc("review_order_tip", {tid: tip.id, action, reference});
      if (error) throw error;
    } catch {
      setSaveError(true);
    } finally {
      lock.current = false;
      setSaving(false);
      setRevision(value => value + 1);
    }
  }

  return <section aria-labelledby="tips-heading" className="space-y-4 rounded-xl border border-border bg-card/60 p-4 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 id="tips-heading" className="text-xl font-bold">{t("tips.queue")}</h2>
      <Button className={button} variant="outline" disabled={saving || loading}
        onClick={() => {setSaveError(false); setRevision(value => value + 1);}}>{t("adminDesign.refresh")}</Button>
    </div>
    <p className="max-w-2xl text-sm text-muted-foreground">{t("tips.manual")}</p>
    {saveError && <p role="alert" className="text-sm text-destructive">{t("tips.saveError")}</p>}
    {loading ? <p role="status">{t("common.loading")}</p> : failed ? <p role="alert">{t("experience.loadError")}</p> :
      rows.length === 0 ? <p role="status">{t("tips.empty")}</p> :
      rows.slice(0, pageSize).map(tip => <article key={tip.id} className="flex flex-wrap items-center justify-between gap-4 border-t pt-4 text-sm">
        <div className="min-w-0 flex-1 basis-64">
          <div className="flex flex-wrap items-center gap-x-3">
            <strong className="text-lg tabular-nums">{formatBilledAmount(tip.amount_cents / 100, tip.currency, language)}</strong>
            <Link to={"/orders/" + tip.order_id} className="context-link inline-flex min-h-11 items-center font-mono">{tip.order_number}</Link>
            <time className="text-xs text-muted-foreground" dateTime={tip.paid_at}>{new Date(tip.paid_at).toLocaleString(language)}</time>
          </div>
          <p>{t("tips.preference")} · <strong>{t("tips." + tip.recipient)}</strong></p>
          <p className="font-mono text-xs text-muted-foreground">{tip.intent_id}</p>
          {tip.booster_id && <p className="text-muted-foreground">{t("orderDetail.roleBooster")} · {tip.booster_name} <span className="font-mono text-xs">{tip.booster_id}</span></p>}
          <p className="mt-1 font-semibold">{t("tips." + (tip.payout_reference ? "sent" : tip.decision ?? "pending"))}
            {tip.payout_reference && <span className="font-mono font-normal"> · {tip.payout_reference}</span>}
          </p>
          {tip.on_hold && <p className="text-destructive">{t("tips.hold")}</p>}
        </div>
        {!tip.on_hold && !tip.decision && <div className="flex flex-wrap gap-2">
          <Button className={button} variant="outline" disabled={saving} onClick={() => review(tip,"kept")}>{t("tips.keep")}</Button>
          {tip.booster_id && <Button className={button} variant="hero" disabled={saving}
            onClick={() => review(tip,"approved")}>{t("tips.approve")}</Button>}
        </div>}
        {!tip.on_hold && tip.decision === "approved" && !tip.payout_reference &&
          <Button className={button} variant="outline" disabled={saving} onClick={() => review(tip,"sent")}>{t("tips.record")}</Button>}
      </article>)}
    {(page > 0 || rows.length > pageSize) && <div className="flex flex-wrap gap-2">
      <Button variant="outline" className={button} disabled={loading || saving || page === 0} onClick={() => setPage(page - 1)}>{t("common.back")}</Button>
      <Button variant="outline" className={button} disabled={loading || saving || failed || rows.length <= pageSize} onClick={() => setPage(page + 1)}>{t("common.next")}</Button>
    </div>}
  </section>;
}
