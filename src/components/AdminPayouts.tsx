import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Clock, LockKeyhole, RefreshCw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { OrderFileButton } from "@/components/OrderAttachments";
import { useAuth } from "@/hooks/useAuth";
import { usePayouts, totalCents, type PayoutRow } from "@/hooks/usePayouts";
import { useLocale } from "@/i18n/LocaleContext";
import { supabase } from "@/integrations/supabase/client";
import { formatBilledAmount } from "@/lib/orderHelpers";

const action = "h-auto min-h-11 whitespace-normal";
const filters = [["pending", Clock],["held", LockKeyhole],["paid", CheckCircle2]] as const;
const orderLabel = (row:PayoutRow) => row.order_number || row.order_id;

export function AdminPayouts() {
  const {user,isAdmin} = useAuth();
  const {t,language} = useLocale();
  const {rows,loading,failed,refresh} = usePayouts(true,isAdmin ? user?.id : undefined);
  const [filter,setFilter] = useState<PayoutRow["state"]>("pending");
  const [search,setSearch] = useState("");
  const [saved,setSaved] = useState("");
  const title = useRef<HTMLHeadingElement>(null);
  if (!isAdmin) return null;
  const query = search.trim().toLowerCase();
  const matches = rows.filter(row=>[row.booster_name,row.booster_id,orderLabel(row),row.reference]
    .some(field=>field?.toLowerCase().includes(query)));
  const visible = matches.filter(row=>row.state===filter);
  const groups = new Map<string,PayoutRow[]>();
  for (const row of visible) {
    const key = filter==="paid" ? row.payout_id ?? row.id : row.booster_id;
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key,[row]);
  }
  const eur = (amount:number)=>formatBilledAmount(amount,"EUR",language);
  return <section aria-labelledby="payouts-heading" className="min-w-0 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 id="payouts-heading" ref={title} tabIndex={-1} className="text-xl font-bold">{t("payouts.title")}</h2>
      <Button variant="outline" className={action} disabled={loading} onClick={()=>{setSaved("");refresh();}}>
        <RefreshCw aria-hidden/>{t("adminDesign.refresh")}
      </Button>
    </div>
    <p className="max-w-2xl text-sm text-muted-foreground">{t("payouts.about")}</p>
    {saved && <p role="status" className="flex items-center gap-2 font-semibold text-success"><CheckCircle2 size={18} aria-hidden/>{saved}</p>}
    {loading ? <p role="status">{t("common.loading")}</p> : failed ? <p role="alert">{t("experience.loadError")}</p> : <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label={t("earnings.colStatus")} className="flex flex-wrap gap-1">
          {filters.map(([state,Icon])=><Button key={state} variant={filter===state?"secondary":"ghost"}
            className={action+" px-3 aria-pressed:text-accent"} aria-pressed={filter===state}
            onClick={()=>setFilter(state)}><Icon aria-hidden/>{t("payouts."+state)}
            <span className="tabular-nums">{matches.filter(row=>row.state===state).length}</span>
          </Button>)}
        </div>
        <label className="relative min-w-0 flex-1 basis-56">
          <Search className="absolute left-3 top-3.5 text-muted-foreground" size={16} aria-hidden/>
          <Input type="search" className="h-11 pl-9 text-base" value={search} onChange={event=>setSearch(event.target.value)}
            aria-label={t("payouts.search")} placeholder={t("payouts.search")}/>
        </label>
      </div>
      {filter==="held" && <p className="border-l-2 border-accent pl-3 text-sm">{t("payouts.reason")}</p>}
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-t border-border pt-4">
        <span className="font-semibold">{t("payouts."+filter)} · {t("payouts.orders",{count:visible.length})}</span>
        <strong className="text-2xl tabular-nums">{eur(totalCents(visible)/100)}</strong>
      </div>
      {!visible.length && <p role="status" className="py-5 text-sm text-muted-foreground">{t("payouts.empty")}</p>}
      {[...groups].map(([key,group])=><PayoutGroup key={filter+key+query} rows={group} onSaved={amount=>{
        setSaved(t("payouts.saved",{amount}));refresh();title.current?.focus();
      }}/>)}
    </>}
  </section>;
}

function PayoutGroup({rows,onSaved}:{rows:PayoutRow[];onSaved:(amount:string)=>void}) {
  const {t,language} = useLocale();
  const [selected,setSelected] = useState<string[]>([]);
  const first = rows[0];
  const pending = first.state==="pending";
  const name = first.booster_name || first.booster_id;
  const eur = (amount:number)=>formatBilledAmount(amount,"EUR",language);
  const chosen = rows.filter(row=>selected.includes(row.id));
  const when = (date:string)=>new Date(date).toLocaleString(language,{dateStyle:"medium",timeStyle:"short"});
  return <article className="min-w-0 overflow-hidden rounded-xl border border-border bg-card/60">
    <header className="flex flex-wrap items-start justify-between gap-3 bg-muted/40 p-4">
      <div className="min-w-0">
        <h3 className="text-lg font-bold">{name}</h3>
        {first.booster_name && <p className="font-mono text-xs text-muted-foreground">{first.booster_id}</p>}
      </div>
      <strong className="text-lg tabular-nums">{eur(totalCents(rows)/100)}</strong>
      {first.state==="paid" && <div className="basis-full text-sm">
        {first.paid_at && <time dateTime={first.paid_at}>{when(first.paid_at)}</time>}
        {first.reference && <p className="mt-1">{t("payouts.reference")} · <b className="font-mono">{first.reference}</b>
          {first.payout_amount!=null && <> · {eur(first.payout_amount)}</>}</p>}
        {first.recorded_by && <p className="mt-1 text-xs text-muted-foreground">{t("payouts.by")} · {first.recorded_by}</p>}
      </div>}
    </header>
    <ul className="divide-y divide-border">
      {rows.map(row=><li key={row.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-sm">
        <div className="min-w-0 flex-1 basis-44">
          <div className="flex items-center">
            {pending && <label className="flex size-11 shrink-0 cursor-pointer items-center">
              <Checkbox checked={selected.includes(row.id)} aria-label={orderLabel(row)}
                onCheckedChange={value=>setSelected(prev=>value?[...prev,row.id]:prev.filter(id=>id!==row.id))}/>
            </label>}
            <Link to={"/orders/"+row.order_id} className="context-link inline-flex min-h-11 items-center font-mono font-semibold">{orderLabel(row)}</Link>
          </div>
          <time className="text-xs text-muted-foreground" dateTime={row.created_at}>{when(row.created_at)}</time>
        </div>
        <div className="text-right tabular-nums">
          <strong className="text-base">{eur(row.net_amount)}</strong>
          <p className="text-xs text-muted-foreground">{t("earnings.colGross")} · {eur(row.gross_amount)}</p>
        </div>
        {row.proof ? <OrderFileButton path={row.proof} label={t("completion.view")}/> :
          <span className="text-sm text-muted-foreground">{t("payouts.noProof")}</span>}
      </li>)}
    </ul>
    {pending && <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3">
      <Button className={action} variant="ghost" onClick={()=>setSelected(chosen.length===rows.length?[]:rows.map(row=>row.id))}>
        {t(chosen.length===rows.length?"payouts.clear":"payouts.all")}
      </Button>
      <RecordPayout rows={chosen} name={name} onSaved={onSaved}/>
    </footer>}
  </article>;
}

function RecordPayout({rows,name,onSaved}:{rows:PayoutRow[];name:string;onSaved:(amount:string)=>void}) {
  const {t,language}=useLocale();
  const [open,setOpen]=useState(false);
  const [reference,setReference]=useState("");
  const [confirmed,setConfirmed]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const lock=useRef(false);
  const cents=totalCents(rows);
  const amount=formatBilledAmount(cents/100,"EUR",language);
  const ready=!!rows.length && !!reference.trim() && confirmed && !busy && !error;
  async function save(event:React.FormEvent) {
    event.preventDefault();
    if (!ready || lock.current) return;
    lock.current=true;
    setBusy(true);
    try {
      const result=await supabase.rpc("record_booster_payout",{
        _booster:rows[0].booster_id,_earnings:rows.map(row=>row.id),_expected_cents:cents,_reference:reference.trim(),
      });
      if (result.error) throw result.error;
      if (result.data==="recorded") {onSaved(amount);return;}
      setError(["duplicate","invalid","changed"].includes(result.data)?result.data:"unknown");
    } catch {setError("unknown");}
    finally {lock.current=false;setBusy(false);}
  }
  return <Dialog open={open} onOpenChange={value=>{
    if (lock.current) return;
    if (!value) {setReference("");setConfirmed(false);setError("");}
    setOpen(value);
  }}>
    <DialogTrigger asChild>
      <Button className={action} disabled={!rows.length}>{t("tips.record")}{rows.length>0 && " · "+amount}</Button>
    </DialogTrigger>
    <DialogContent className="max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-md overflow-y-auto rounded-xl p-5 [overflow-wrap:anywhere] [&>button]:right-1 [&>button]:top-1 [&>button]:grid [&>button]:size-11 [&>button]:place-items-center">
      <DialogHeader className="pr-7 text-left">
        <DialogTitle>{t("tips.record")}</DialogTitle>
        <DialogDescription>{t("payouts.manual")}</DialogDescription>
      </DialogHeader>
      <form className="grid min-w-0 grid-cols-1 gap-4" onSubmit={save} aria-busy={busy}>
        <div className="rounded-lg bg-muted/50 p-3">
          <p className="font-semibold">{name}</p>
          <p className="text-xs text-muted-foreground">{rows[0]?.booster_id}</p>
          <p className="mt-2 text-2xl font-bold tabular-nums">{amount}</p>
          <p className="mt-1 font-mono text-sm">{rows.map(orderLabel).join(" · ")}</p>
        </div>
        <label className="space-y-2 text-sm font-medium">{t("payouts.reference")}
          <Input className="h-11 text-base" required maxLength={120} autoComplete="off" disabled={busy}
            value={reference} onChange={event=>{
              setReference(event.target.value);
              if (error==="duplicate" || error==="invalid") setError("");
            }}/>
        </label>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
          <Checkbox checked={confirmed} disabled={busy} onCheckedChange={v=>setConfirmed(v===true)}/>
          {t("payouts.confirm",{amount,name})}
        </label>
        {error && <p role="alert" className="border-l-2 border-destructive pl-3 text-sm">{t("payouts."+error)}</p>}
        <div className="flex flex-wrap-reverse gap-2">
          <Button type="button" className={action+" grow"} disabled={busy} variant="outline" onClick={()=>{setOpen(false);setConfirmed(false);setReference("");setError("");}}>{t("common.cancel")}</Button>
          <Button type="submit" className={action+" grow"} disabled={!ready}>{busy?t("common.loading"):t("payouts.mark")}</Button>
        </div>
      </form>
    </DialogContent>
  </Dialog>;
}
