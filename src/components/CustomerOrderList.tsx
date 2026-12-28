import { OrderRoute } from "@/components/OrderRoute";
import { Link, useSearchParams } from "react-router-dom";
import { useEffect, useState } from "react";
import { Search, ChevronDown, ChevronRight, RotateCcw } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/i18n/LocaleContext";
import { formatOrderTotal, STATUS_STYLES, type OrderRow } from "@/lib/orderHelpers";
import { filterOrders, orderStatuses, readOrderFilters, savedOrderFilters, saveOrderFilters } from "@/lib/orderFilters";
import { cn } from "@/lib/utils";

export function CustomerOrderList({ orders, owner }: { orders: OrderRow[]; owner?: string }) {
  const { t, language } = useLocale();
  const [params, setParams] = useSearchParams();
  const [restored,setRestored]=useState(false);
  useEffect(()=>{
    if(owner&&!['q','game','status'].some(field=>params.has(field))){const saved=savedOrderFilters(owner);if(saved.size)setParams(previous=>{const next=new URLSearchParams(previous);saved.forEach((value,key)=>next.set(key,value));return next;},{replace:true});}
    setRestored(true);
    // Account changes remount this list; URL filters take precedence over preferences.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[owner]);
  useEffect(()=>{if(owner&&restored)saveOrderFilters(owner,params);},[owner,restored,params]);
  const filters = readOrderFilters(params);
  const visible = filterOrders(orders, filters);
  const active = Boolean(filters.query || filters.game !== "all" || filters.status !== "all");
  function change(field: string, value: string) {
    setParams(previous => { const next = new URLSearchParams(previous); if (!value || field !== "q" && value === "all") next.delete(field); else next.set(field, value); return next; }, { replace: true });
  }
  function clear() {
    setParams(previous => { const next = new URLSearchParams(previous); for (const field of ["q", "game", "status"]) next.delete(field); return next; }, { replace: true });
  }
  return <section aria-labelledby="customer-orders-title" className="cv-history" data-no-reveal>
    <div className="cv-history-heading">
      <h2 id="customer-orders-title" className="text-xl font-bold">{t("orderTools.history")}</h2>
      <p role="status" className="text-sm tabular-nums text-muted-foreground">{t("orderTools.count", { shown: visible.length, total: orders.length })}</p>
      <Button type="button" className="cv-clear-orders" variant="outline" disabled={!active} onClick={clear}><RotateCcw aria-hidden/>{t("orderTools.clear")}</Button>
    </div>
    <div className="cv-order-filters grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.5fr)_1fr_1fr]">
      <div className="sm:col-span-2 lg:col-span-1"><label htmlFor="order-search" className="mb-2 block text-sm font-medium">{t("orderTools.search")}</label><div className="relative"><Search aria-hidden className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input id="order-search" type="search" value={filters.query} maxLength={100} onChange={event => change("q", event.target.value)} placeholder={t("orderTools.searchHint")} className="h-11 pl-9" /></div></div>
      {[{ key: "game", label: t("orderTools.game"), value: filters.game, options: [["all", t("orderTools.allGames")], ["valorant", "Valorant"], ["cs2", "Counter-Strike 2"]] }, { key: "status", label: t("orderTools.status"), value: filters.status, options: [["all", t("orderTools.allStatuses")], ...orderStatuses.map(status => [status, t("orderFlow.status." + status)])] }].map(field => <div key={field.key}><label htmlFor={"order-" + field.key} className="mb-2 block text-sm font-medium">{field.label}</label><div className="relative"><select id={"order-" + field.key} value={field.value} onChange={event => change(field.key, event.target.value)} className="h-11 w-full appearance-none rounded-md border border-input bg-background pl-3 pr-9 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{field.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-muted-foreground" /></div></div>)}
    </div>
    {visible.length === 0 ? <div className="p-8 text-center">
      <h3 className="text-lg font-bold">{t("orderTools.noMatches")}</h3>
      <p className="mt-2 text-sm text-muted-foreground">{t("orderTools.noMatchesHint")}</p>
    </div> : <ul>
      {visible.map(order=><li key={order.id}>
        <Link to={"/orders/"+order.id} state={{dashboardSearch:params.toString()}} className="cv-order-row">
          <span className="cv-order-number">{order.order_number}
            {order.created_at && <time dateTime={order.created_at}>{new Date(order.created_at).toLocaleDateString(language,{dateStyle:"medium"})}</time>}
          </span>
          <OrderRoute order={order}/>
          <span key={order.status} className={cn("cv-order-state rounded-md border px-2 py-1 text-sm font-semibold",(STATUS_STYLES[order.status]??STATUS_STYLES.pending).className)}>{t("orderFlow.status."+order.status)}</span>
          <strong className="cv-order-total">{formatOrderTotal(order,language)}</strong>
          <ChevronRight className="cv-open-order" size={18} aria-hidden/>
        </Link>
      </li>)}
    </ul>}
  </section>;
}
