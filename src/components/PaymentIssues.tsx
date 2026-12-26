import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { useLocale } from "@/i18n/LocaleContext";
import { Button } from "@/components/ui/button";

type Issue = Database["public"]["Views"]["order_payment_issues"]["Row"];

export function PaymentIssues({ refresh, onCount }: { refresh: () => void; onCount?: (count: number | null) => void }) {
  const { t } = useLocale();
  const [rows, setRows] = useState<Issue[]>([]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    const { data, error } = await supabase.from("order_payment_issues").select("*")
      .order("updated_at", { ascending: false });
    setFailed(Boolean(error));
    setRows(data ?? []);
    onCount?.(error ? null : (data ?? []).length);
  }, [onCount]);
  useEffect(() => { void load(); }, [load]);

  async function review(id: string, decision: "release" | "cancel") {
    const note = window.prompt(t(decision === "cancel" ? "finish.cancelNote" : "finish.releaseNote"))?.trim();
    if (!note || busy) return;
    setBusy(true);
    try {
      const { error } = await supabase.rpc("review_payment_hold", {
        hold_id: id, decision, review_note: note,
      });
      if (error) return setFailed(true);
      await load();
      refresh();
    } finally { setBusy(false); }
  }

  return <section className="space-y-3 rounded-xl border border-border p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-lg font-bold">{t("finish.paymentIssues")} ({rows.length})</h2>
      <Button size="sm" variant="outline" disabled={busy} onClick={load}>{t("finish.refreshIssues")}</Button>
    </div>
    {failed && <p role="alert">{t("finish.issueFailed")}</p>}
    {rows.map(row => <div key={row.hold_id ?? row.object_id + row.updated_at}
      className="flex flex-wrap items-center gap-3 border-t pt-3 text-sm">
      <div className="min-w-0 flex-1 basis-60 break-words">
        <strong>{row.reason.replace(/_/g," ")}{row.action !== row.reason && " · " + row.action.replace(/_/g," ")} · {row.currency?.toUpperCase()} {((row.amount_cents ?? 0)/100).toFixed(2)}</strong>
        <p>{row.order_id ?? row.object_id}{row.work_status && " · " + row.work_status}</p>
        {row.deadline && <p>{t("finish.evidenceDue")} {new Date(row.deadline).toLocaleString()}</p>}
      </div>
      {row.hold_id && <>
        <Button size="sm" variant="outline" disabled={busy} onClick={()=>review(row.hold_id!, "release")}>{t("finish.releaseHold")}</Button>
        {["paid","in_progress"].includes(row.work_status ?? "") &&
          <Button size="sm" disabled={busy} onClick={()=>review(row.hold_id!, "cancel")}>{t("finish.cancelHeld")}</Button>}
      </>}
    </div>)}
  </section>;
}
