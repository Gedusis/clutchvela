import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, Smartphone } from "lucide-react";
import { useLocale } from "@/i18n/LocaleContext";
import { supabase } from "@/integrations/supabase/client";
import { useAdminAlerts } from "@/hooks/useAdminAlerts";
import { Button } from "./ui/button";
import { Popover, PopoverTrigger, PopoverContent } from "./ui/popover";

function PhoneAlerts() {
  const { t } = useLocale();
  const key = import.meta.env.VITE_VAPID_PUBLIC_KEY;
  const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(supported);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!supported) return;
    let active = true;
    async function check() {
      const registration = await navigator.serviceWorker.getRegistration("/");
      const sub = await registration?.pushManager.getSubscription();
      if (!sub) return;
      const { data, error } = await supabase.rpc("admin_push_enabled", { _endpoint: sub.endpoint });
      if (error) throw error;
      if (active) setEnabled(!!data);
    }
    void check().catch(() => { if (active) setStatus("experience.loadError"); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [supported]);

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
          const { error } = await supabase.rpc("remove_admin_push", { _endpoint: sub.endpoint });
          if (error) throw error;
          await sub.unsubscribe();
        }
      } else {
        sub ??= await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
        const { keys } = sub.toJSON();
        if (!keys?.p256dh || !keys.auth) throw new Error();
        const { error } = await supabase.rpc("register_admin_push", {
          _endpoint: sub.endpoint, _p256dh: keys.p256dh, _auth: keys.auth,
        });
        if (error) throw error;
      }
      setEnabled(!enabled);
      setStatus(enabled ? "studio.off" : "studio.on");
    } catch { setStatus("common.somethingWentWrong"); }
    finally { setBusy(false); }
  }

  return <div className="space-y-3 border-t border-border pt-3 text-sm leading-relaxed">
    <p>{t("studio.delivery")}</p>
    {!key && !enabled ? <p>{t("studio.setup")}</p> : !supported ? <p>{t("studio.unsupported")}</p> :
      <Button variant={enabled ? "outline" : "default"} className="min-h-11 w-full whitespace-normal" disabled={busy} onClick={toggle}>
        <Smartphone aria-hidden/>{t(enabled ? "studio.disable" : "studio.enable")}
      </Button>}
    <p role="status" className="text-muted-foreground">{t(status || "studio.ios")}</p>
  </div>;
}

export function AdminAlerts() {
  const rows = useAdminAlerts();
  const {t, language} = useLocale();
  return <Popover>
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
    </PopoverContent>
  </Popover>;
}
