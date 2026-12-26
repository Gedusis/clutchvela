import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, CalendarClock, Clock3, UserRound } from "lucide-react";
import { useLocale } from "@/i18n/LocaleContext";
import { supabase } from "@/integrations/supabase/client";
import { boundedRead } from "@/lib/boundedRead";
import { formatOrderTotal, type OrderRow } from "@/lib/orderHelpers";
import { isOverdue } from "@/lib/orderWorkflow";
import { OrderRoute } from "./OrderRoute";
import { WorkspaceAvatar } from "./WorkspaceAvatar";
import { Button } from "./ui/button";
import { Progress } from "./ui/progress";

type PublicBooster = { id:string; display_name:string; avatar_url:string|null };

function AssignedBooster({id}:{id:string|null}) {
  const {t} = useLocale();
  const [profile,setProfile] = useState<PublicBooster|null>(null);
  useEffect(()=>{
    if(!id) return;
    const controller = new AbortController();
    void boundedRead(signal=>supabase.from("booster_profiles")
      .select("id,display_name,avatar_url").eq("user_id",id).eq("is_active",true)
      .abortSignal(signal).maybeSingle(),controller.signal)
      .then(({data,error})=>{if(!controller.signal.aborted && !error) setProfile(data);})
      .catch(()=>{ /* The order remains usable when a public profile isn't visible. */ });
    return ()=>controller.abort();
  },[id]);
  return <div className="cv-booster-person">
    {profile?<WorkspaceAvatar name={profile.display_name} url={profile.avatar_url}/>:
      <UserRound aria-hidden size={20}/>}
    <div><span>{t("workspace.booster")}</span>
      {profile?<Link className="underline underline-offset-4" to={"/boosters/"+profile.id}>{profile.display_name}</Link>:
        <strong>{t(id?"workspace.assigned":"workflow.waiting")}</strong>}
    </div>
  </div>;
}

export function OrderTracker({orders,search}:{orders:OrderRow[];search:string}) {
  const {t,language}=useLocale();
  const [id,select]=useState("");
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    const timer=window.setInterval(()=>setNow(Date.now()),60000);
    return ()=>window.clearInterval(timer);
  },[]);
  const order=orders.find(item=>item.id===id) ?? orders[0];
  if(!order) return null;
  const progress=Math.max(0,Math.min(100,order.progress_pct ?? 0));
  const overdue=isOverdue(order,now);
  const eta=order.eta_at && Number.isFinite(Date.parse(order.eta_at)) ? order.eta_at : null;
  return <section data-boost-game={order.game} className="cv-active-order" aria-labelledby="active-order-title">
    <div>
      <h2 id="active-order-title">
        {orders.length===1 ? <>{t("access.active")} <span>{order.order_number}</span></> :
          <label>{t("workspace.activeOrders")} ({orders.length})
            <select value={order.id} onChange={event=>select(event.target.value)}>
              {orders.map(item=><option key={item.id} value={item.id}>{item.order_number}</option>)}
            </select>
          </label>}
      </h2>
      <OrderRoute order={order}/>
    </div>
    <div className="cv-active-summary">
      <div aria-live="polite">
        <strong className="cv-order-state" key={order.status}>{t("orderFlow.status."+order.status)}</strong>
        <span className="tabular-nums">{formatOrderTotal(order,language)}</span>
      </div>
      <Button asChild><Link to={"/orders/"+order.id} state={{dashboardSearch:search.slice(1)}}>
        {t("checkoutSuccess.openOrder")}<ArrowUpRight aria-hidden/>
      </Link></Button>
    </div>
    <div className="cv-tracker">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span>{t("workspace.progress")}</span><strong className="tabular-nums">{progress}%</strong>
        </div>
        <Progress key={order.id} value={progress} aria-label={t("workspace.progress")} className="mt-2 h-2"/>
      </div>
      <AssignedBooster key={order.booster_id ?? "waiting"} id={order.booster_id}/>
      <div className="cv-order-eta" data-overdue={overdue}>
        {overdue?<Clock3 size={20} aria-hidden/>:<CalendarClock size={20} aria-hidden/>}
        <div>
          <span>{t(overdue?"workflow.overdue":"workspace.eta")}</span>
          {eta?<time dateTime={eta}>{new Date(eta).toLocaleString(language,{dateStyle:"medium",timeStyle:"short"})}</time>:
            <strong>{t("workspace.noEta")}</strong>}
        </div>
      </div>
    </div>
  </section>;
}
