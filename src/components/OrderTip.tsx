import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLocale } from "@/i18n/LocaleContext";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { boundedRead } from "@/lib/boundedRead";
import { formatBilledAmount, type OrderRow } from "@/lib/orderHelpers";
import { tipLimits } from "../../supabase/functions/_shared/payments";

type Tip = Database["public"]["Views"]["my_order_tips"]["Row"];

function parseCents(value: string) {
  const match = /^(\d{1,3})(?:[.,](\d{1,2}))?$/.exec(value.trim());
  if (!match) return null;
  const cents = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return cents >= tipLimits.min && cents <= tipLimits.max ? cents : null;
}

export function OrderTip({order}: {order: Pick<OrderRow, "id" | "booster_id" | "payment_currency">}) {
  const {t, language} = useLocale();
  const {search, hash} = useLocation();
  const returned = new URLSearchParams(search).get("tip") === "return";
  const currency = order.payment_currency ?? "eur";
  const money = (cents: number) => formatBilledAmount(cents / 100, currency, language);
  const [recipient, setRecipient] = useState<Tip["recipient"] | null>(order.booster_id ? null : "team");
  const [amount, setAmount] = useState("");
  const cents = parseCents(amount);
  const [tip, setTip] = useState<Tip | null>();
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [checkoutError, setCheckoutError] = useState(false);
  const lock = useRef(false);
  const panel = useRef<HTMLElement>(null);

  useEffect(() => {
    if (hash === "#order-tip") panel.current?.scrollIntoView?.({block: "start"});
  }, [hash]);

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let attempts = 0;
    async function read() {
      try {
        const {data, error} = await boundedRead(signal => supabase.from("my_order_tips")
          .select("*").eq("order_id", order.id).abortSignal(signal).maybeSingle(), controller.signal);
        if (error) throw error;
        if (controller.signal.aborted) return;
        setTip(data);
        setFailed(false);
        if ((data?.state === "processing" || (data?.state === "open" && returned)) && attempts++ < 6)
          timer = setTimeout(read, 2500);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    void read();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [order.id, returned, revision]);

  function refresh() {
    setFailed(false);
    setTip(undefined);
    setRevision(value => value + 1);
  }

  async function checkout(action: "start" | "resume" | "cancel") {
    if (lock.current || (action === "start" ? !cents || !recipient || tip !== null : tip?.state !== "open")) return;
    lock.current = true;
    setBusy(true);
    setCheckoutError(false);
    try {
      const body = action === "start" ? {action, orderId: order.id, recipient, cents, currency}
        : {action, orderId: order.id, tipId: tip?.id};
      const {data, error} = await supabase.functions.invoke("stripe-tip-checkout", {body});
      if (error) throw error;
      if (data?.expired && tip) {
        setAmount((tip.amount_cents / 100).toFixed(2));
        setRecipient(tip.recipient);
        refresh();
        return;
      }
      const url = new URL(data.url);
      if (url.origin !== "https://checkout.stripe.com" || action === "cancel") throw Error();
      window.location.assign(url.href);
    } catch {
      setCheckoutError(true);
      refresh();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return <section ref={panel} id="order-tip" aria-labelledby="tip-heading"
    className="scroll-mt-24 space-y-3 rounded-2xl border border-border bg-card p-5 text-sm">
    <h2 id="tip-heading" className="flex items-center gap-2 text-base font-bold">
      <Heart className="h-5 w-5 shrink-0 text-accent" aria-hidden />{t("tips.title")}
    </h2>
    {failed ? <>
      <p role="alert">{t("experience.loadError")}</p>
      <Button className="min-h-11" variant="outline" onClick={refresh}>{t("common.tryAgain")}</Button>
    </> : tip === undefined ? <p role="status">{t("common.loading")}</p> : tip ? <>
      <p role="status" className="font-semibold">{t("tips." + tip.state)}</p>
      <p>{formatBilledAmount(tip.amount_cents / 100, tip.currency, language)} · {t("tips." + tip.recipient)}</p>
      {tip.state === "open" && <>
        <p className="text-muted-foreground">{t("tips.policy")}</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="hero" className="h-auto min-h-11 whitespace-normal" disabled={busy} onClick={() => checkout("resume")}>{t("tips.resume")}</Button>
          <Button variant="outline" className="h-auto min-h-11 whitespace-normal" disabled={busy} onClick={() => checkout("cancel")}>{t("tips.change")}</Button>
        </div>
      </>}
      {tip.state !== "paid" && <Button variant="ghost" className="min-h-11" disabled={busy} onClick={refresh}>{t("adminDesign.refresh")}</Button>}
    </> : <form className="space-y-3" aria-busy={busy} onSubmit={event => {event.preventDefault(); void checkout("start");}}>
      <fieldset disabled={busy} className="min-w-0">
        <legend className="mb-2 font-medium">{t("tips.preference")}</legend>
        <div className="flex flex-wrap gap-2">
          {(["booster", "team"] as const).map(choice => (choice === "team" || order.booster_id) &&
            <Button key={choice} type="button" className="h-auto min-h-11 flex-1 whitespace-normal px-3"
              variant={recipient === choice ? "ghostGlow" : "outline"} aria-pressed={recipient === choice}
              onClick={() => setRecipient(choice)}>{t("tips." + choice)}</Button>)}
        </div>
      </fieldset>
      <label className="grid gap-1.5 font-medium">
        {t("tips.amount", {currency: currency.toUpperCase()})}
        <Input required inputMode="decimal" autoComplete="off" disabled={busy} className="min-h-11 tabular-nums hover:border-accent/60"
          value={amount} aria-describedby="tip-range" aria-invalid={!!amount && !cents}
          onChange={event => setAmount(event.target.value)} />
      </label>
      <p id="tip-range" className={amount && !cents ? "text-destructive" : "text-muted-foreground"}>
        {t("tips.range", {min: money(tipLimits.min), max: money(tipLimits.max)})}
      </p>
      <p className="leading-relaxed text-muted-foreground">{t("tips.policy")}</p>
      <Button variant="hero" className="h-auto min-h-11 w-full whitespace-normal" disabled={busy || !recipient || !cents}>
        {busy ? t("common.loading") : t("tips.pay", {amount: cents ? money(cents) : ""})}
      </Button>
    </form>}
    {checkoutError && tip?.state !== "paid" && <p role="alert" className="text-destructive">{t("tips.error")}</p>}
  </section>;
}
