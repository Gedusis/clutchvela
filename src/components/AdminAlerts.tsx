import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, Smartphone } from "lucide-react";
import { useLocale } from "@/i18n/LocaleContext";
import { supabase } from "@/integrations/supabase/client";
import { useAdminAlerts } from "@/hooks/useAdminAlerts";
import { Button } from "./ui/button";
import { Popover, PopoverTrigger, PopoverContent } from "./ui/popover";

export function PhoneAlerts({center=false,booster=false}: {center?:boolean;booster?:boolean}) {
  const { t } = useLocale();
  const key = import.meta.env.VITE_VAPID_PUBLIC_KEY;
  const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const [endpoint, setEndpoint] = useState("");
  const enabled = !!endpoint;
  const [busy, setBusy] = useState(supported);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!supported) return;
    let active = true;
    async function check() {
      const registration = await navigator.serviceWorker.getRegistration("/");
      const sub = await registration?.pushManager.getSubscription();
      if (!sub || Notification.permission==="denied") return;
      if (center && registration?.update) void registration.update().catch(()=>{});
      const { data, error } = await supabase.rpc(booster?"booster_push_enabled":"admin_push_enabled", { _endpoint: sub.endpoint });
      if (error) throw error;
      if (active) setEndpoint(data ? sub.endpoint : "");
    }
    void check().catch(() => { if (active) setStatus("experience.loadError"); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [center, supported, booster]);

  async function toggle() {
    setBusy(true);
    setStatus("");
    try {
      if (!enabled && await Notification.requestPermission() !== "granted") {
        setStatus("finish.browserDenied");
        return;
      }
      await navigator.serviceWorker.register("/notifications-sw.js");
      const { pushManager } = await navigator.serviceWorker.ready;
      let sub = await pushManager.getSubscription();
      if (enabled) {
        if (sub) {
          const { error } = await supabase.rpc(booster?"remove_booster_push":"remove_admin_push", { _endpoint: sub.endpoint });
          if (error) throw error;
          // A single browser subscription can serve both roles on the same account.
          const other=await supabase.rpc(booster?"admin_push_enabled":"booster_push_enabled",{_endpoint:sub.endpoint});
          if (!other.error && !other.data) await sub.unsubscribe();
        }
      } else {
        sub ??= await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
        const { keys } = sub.toJSON();
        if (!keys?.p256dh || !keys.auth) throw new Error();
        const { error } = await supabase.rpc(booster?"register_booster_push":"register_admin_push", {
          _endpoint: sub.endpoint, _p256dh: keys.p256dh, _auth: keys.auth,
        });
        if (error) throw error;
      }
      setEndpoint(enabled ? "" : sub!.endpoint);
      setStatus(enabled ? "studio.off" : "studio.on");
    } catch { setStatus("common.somethingWentWrong"); }
    finally { setBusy(false); }
  }

  return <div className={center ? "space-y-2 text-sm leading-relaxed" : "space-y-3 border-t border-border pt-3 text-sm leading-relaxed"}>
    {!center && <p>{t("alerts.channels")}</p>}
    {!key && !enabled ? <p>{t("studio.setup")}</p> : !supported ? <p>{t("studio.unsupported")}</p> :
      <Button variant={enabled ? "outline" : "default"} className="h-auto min-h-11 w-full whitespace-normal" disabled={busy} onClick={toggle}>
        <Smartphone aria-hidden/>{t(enabled ? "studio.disable" : "studio.enable")}
      </Button>}
    {center && enabled && <TestAlert endpoint={endpoint} booster={booster}/>}
    <p role="status" className="text-muted-foreground">{t(status || (enabled ? "studio.on" : "studio.ios"))}</p>
  </div>;
}

export function TestAlert({endpoint=null,booster=false}: {endpoint?:string | null;booster?:boolean}) {
  const {t}=useLocale();
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState("");
  async function send(){
    setBusy(true);
    setStatus("");
    try {
      const {error}=booster && endpoint ? await supabase.rpc("test_booster_alert",{_endpoint:endpoint})
        : await supabase.rpc("test_admin_alert",{_endpoint:endpoint});
      if (error) throw error;
      setStatus("alerts.queued");
    } catch (error) {
      setStatus((error as {message?:string})?.message==="Rate limited" ? "alerts.limited" : "common.somethingWentWrong");
    } finally {setBusy(false);}
  }
  return <div>
    <Button className="h-auto min-h-11 w-full whitespace-normal" disabled={busy} onClick={send} variant="outline">
      {t(busy?"common.loading":endpoint?"alerts.test":"alerts.testEmail")}
    </Button>
    {status && <p role="status" className="mt-2 text-sm">{t(status)}</p>}
  </div>;
}

export function AdminAlerts() {
  const [open,setOpen]=useState(false);
  const rows = useAdminAlerts();
  const {t, language} = useLocale();
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild>
      <Button variant="outline"><Bell aria-hidden/>{t("studio.alerts")}{rows.length>0 && <b className="text-accent">{rows.length}</b>}</Button>
    </PopoverTrigger>
    <PopoverContent align="end" className="max-h-[80dvh] w-96 max-w-[92vw] space-y-3 overflow-auto">
      <h2 className="font-bold">{t("studio.alerts")}</h2>
      <div className="max-h-60 space-y-1 overflow-auto text-sm">
        {!rows.length && <p className="text-muted-foreground">{t("studio.empty")}</p>}
        {rows.map(row=><Link className="block rounded-lg bg-secondary px-3 py-2 font-semibold hover:underline focus-visible:ring-2 focus-visible:ring-ring" key={row.id} to={row.path}>
          {t("finish."+row.kind)}
          <time className="block font-normal text-muted-foreground" dateTime={row.created_at}>{new Date(row.created_at).toLocaleString(language)}</time>
        </Link>)}
      </div>
      <PhoneAlerts/>
      <Button asChild variant="outline" className="min-h-11 w-full"><Link to="/admin#notifications" onClick={()=>setOpen(false)}>{t("alerts.title")}</Link></Button>
    </PopoverContent>
  </Popover>;
}
