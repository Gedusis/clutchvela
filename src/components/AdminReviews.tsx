import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Check, EyeOff, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ReviewStars } from "@/components/ReviewStars";
import { useAuth } from "@/hooks/useAuth";
import { useLocale } from "@/i18n/LocaleContext";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { boundedRead } from "@/lib/boundedRead";

type Row=Database["public"]["Functions"]["admin_order_reviews"]["Returns"][number];
const states=["pending","published","hidden"] as const;
type State=typeof states[number];
const action="h-auto min-h-11 whitespace-normal";
const size=20;

export function AdminReviews() {
  const {isAdmin}=useAuth();
  const {t,language}=useLocale();
  const [state,setState]=useState<State>("pending");
  const [page,setPage]=useState(0);
  const [version,refresh]=useState(0);
  const [rows,setRows]=useState<Row[]>();
  const [failed,setFailed]=useState(false);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [confirm,setConfirm]=useState<string>();
  const lock=useRef(false);

  useEffect(()=>{
    if (!isAdmin) return;
    const controller=new AbortController();
    setRows(undefined);
    setFailed(false);
    setConfirm(undefined);
    boundedRead(signal=>supabase.rpc("admin_order_reviews",{_state:state,_offset:page*size})
      .abortSignal(signal),controller.signal)
      .then(({data,error})=>{
        if (!data || error) throw new Error();
        if (controller.signal.aborted) return;
        if (page && !data.length) setPage(n=>n-1);
        else setRows(data);
      }).catch(()=>{if (!controller.signal.aborted) setFailed(true);});
    return ()=>controller.abort();
  },[isAdmin,state,page,version]);

  async function moderate(row:Row,decision:"published"|"hidden") {
    if (lock.current || row.state!==state || !isAdmin) return;
    lock.current=true;
    setBusy(true);
    setNotice("");
    try {
      const {data,error}=await supabase.rpc("moderate_order_review",{
        _review:row.id,_expected:row.state,_decision:decision,
      });
      if (error || data!==true) throw new Error();
      setNotice("ratings.done_"+decision);
    } catch {setNotice("ratings.changed");}
    finally {
      lock.current=false;
      setBusy(false);
      refresh(n=>n+1);
    }
  }

  if (!isAdmin) return null;
  return <section aria-labelledby="review-queue" className="min-w-0 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 id="review-queue" className="text-xl font-bold">{t("boosterProfile.reviewsHeading")}</h2>
      <Button className={action} disabled={busy || (!rows && !failed)} variant="outline"
        onClick={()=>{setNotice("");refresh(n=>n+1);}}><RefreshCw aria-hidden/>{t("adminDesign.refresh")}</Button>
    </div>
    <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">{t("ratings.admin")}</p>
    <div role="group" aria-label={t("ratings.queue")} className="flex flex-wrap gap-2">
      {states.map(key=><Button key={key} variant={key===state?"default":"outline"} aria-pressed={key===state}
        className={action} disabled={busy} onClick={()=>{setPage(0);setState(key);setNotice("");setConfirm(undefined);}}>
        {t("ratings."+key)}
      </Button>)}
    </div>
    {notice && <p className="border-l-2 border-accent pl-3 text-sm" role={notice==="ratings.changed"?"alert":"status"}>{t(notice)}</p>}
    {failed ? <p role="alert">{t("experience.loadError")}</p> : !rows ? <p role="status">{t("common.loading")}</p> :
      rows.length===0 ? <p role="status" className="py-5 text-muted-foreground">{t("ratings.empty")}</p> :
      rows.slice(0,size).map(row=><article key={row.id} className="space-y-3 rounded-xl border border-border bg-card/60 p-4 text-sm sm:p-5">
        <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <ReviewStars rating={row.rating}/>
          <time className="text-muted-foreground" dateTime={row.created_at}>{new Date(row.created_at).toLocaleString(language)}</time>
        </header>
        <blockquote className="whitespace-pre-wrap text-base leading-relaxed [overflow-wrap:anywhere]">{row.comment}</blockquote>
        <div className="flex flex-wrap items-center gap-x-3 border-t border-border pt-1">
          <Link className="context-link inline-flex min-h-11 items-center font-mono" to={"/orders/"+row.order_id}>{row.order_number}</Link>
          {row.booster_name && <strong>{row.booster_name}</strong>}
        </div>
        {confirm===row.id && <p role="status">{t("ratings.confirm")}</p>}
        <div className="flex flex-wrap gap-2">
          {state!=="published" && <Button disabled={busy} className={action}
            onClick={()=>confirm===row.id?void moderate(row,"published"):setConfirm(row.id)}>
            <Check aria-hidden/>{t(confirm===row.id?"ratings.publish":"ratings.approve")}
          </Button>}
          {confirm===row.id ? <Button disabled={busy} variant="outline" className={action} onClick={()=>setConfirm(undefined)}>
            {t("common.cancel")}
          </Button> : state!=="hidden" && <Button disabled={busy} variant="outline" className={action}
            onClick={()=>void moderate(row,"hidden")}><EyeOff aria-hidden/>{t("ratings.hide")}</Button>}
        </div>
      </article>)}
    {rows && (page>0 || rows.length>size) && <div className="flex flex-wrap gap-2">
      <Button variant="outline" className={action} disabled={busy || !page} onClick={()=>setPage(n=>n-1)}>{t("ratings.prev")}</Button>
      <Button variant="outline" className={action} disabled={busy || rows.length<=size} onClick={()=>setPage(n=>n+1)}>{t("ratings.next")}</Button>
    </div>}
  </section>;
}
