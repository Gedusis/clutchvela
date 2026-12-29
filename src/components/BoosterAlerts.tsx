import { useContext, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Bell, BellOff, ChevronDown, MessageSquare, Smartphone } from "lucide-react";
import { Inbox, isBoosterNotice, safePath } from "@/hooks/useAdminAlerts";
import { useLocale } from "@/i18n/LocaleContext";
import { supabase } from "@/integrations/supabase/client";
import { completeDiscord, discordAuthorization, discordConfig } from "@/lib/boosterDiscord";
import { Button } from "./ui/button";
import { Switch } from "./ui/switch";
import { PhoneAlerts } from "./AdminAlerts";
import { DiscordTest } from "./DiscordTest";

type Preference="web"|"quiet"|"offers"|"messages"|"deadlines"|"discord";
type Settings=Record<Preference|"linked",boolean>;
type Config=Awaited<ReturnType<typeof discordConfig>>;

export function BoosterAlerts({userId}:{userId:string}) {
  const {t,language}=useLocale();
  const {rows,markRead,error}=useContext(Inbox);
  const recent=rows.filter(row=>isBoosterNotice(row.kind));
  const unread=recent.filter(row=>!row.read_at).length;
  const {hash,search}=useLocation();
  const navigate=useNavigate();
  const callback=new URLSearchParams(search).has("state");
  const [open,setOpen]=useState(callback || hash==="#notifications");
  const [settings,setSettings]=useState<Settings>();
  const [config,setConfig]=useState<Config>();
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState("");
  const [retry,setRetry]=useState(0);
  const exchange=useRef<Promise<void>>();
  useEffect(()=>{
    if (hash==="#notifications" || callback) {
      setOpen(true);
      document.getElementById("notifications")?.scrollIntoView?.({block:"start"});
    }
  },[hash,callback]);
  useEffect(()=>{
    if (!open) return;
    let active=true;
    async function load() {
      if (callback) {
        exchange.current??=completeDiscord(new URLSearchParams(search),userId);
        try { await exchange.current; }
        catch { if(active) setStatus("boosterAlerts.failed"); }
        if(active) {
          exchange.current=undefined;
          navigate("/boosters#notifications",{replace:true});
        }
        return;
      }
      void discordConfig().then(data=>{if(active)setConfig(data);})
        .catch(()=>{if(active)setConfig({configured:false});});
      const {data,error}=await supabase.rpc("booster_alert_settings");
      if (error || !data) throw Error();
      if(active) setSettings(data as Settings);
    }
    void load().catch(()=>{if(active)setStatus("experience.loadError");});
    return ()=>{active=false;};
  },[open,userId,retry,callback,navigate,search]);
  async function save(key:Preference|"unlink",enabled:boolean) {
    setBusy(true);
    setStatus("");
    try {
      const {data,error}=await supabase.rpc("set_booster_alert",{_key:key,_enabled:enabled});
      if (error || !data) throw Error();
      setSettings(data as Settings);
    } catch { setStatus("common.somethingWentWrong"); }
    finally { setBusy(false); }
  }
  async function connect() {
    if (!config) return;
    setBusy(true);
    try { window.location.assign(await discordAuthorization(config,userId)); }
    catch { setBusy(false); setStatus("boosterAlerts.failed"); }
  }
  const toggle=(key:Preference)=>settings && (
    <label key={key} className="flex min-h-12 cursor-pointer items-center justify-between gap-4 border-b border-border/60 py-2 text-sm font-medium hover:text-accent">
      {t("boosterAlerts."+key)}
      <Switch aria-label={t("boosterAlerts."+key)} checked={settings[key]} disabled={busy}
        className="min-h-0 motion-reduce:transition-none motion-reduce:[&>span]:transition-none"
        onCheckedChange={value=>void save(key,value)}/>
    </label>
  );
  return <section id="notifications" className="mb-6 scroll-mt-24 rounded-xl border border-border bg-card">
    <Button variant="ghost" aria-expanded={open} aria-controls="booster-alert-panel" disabled={callback}
      className="h-auto min-h-12 w-full justify-start whitespace-normal px-4 py-3 text-left" onClick={()=>setOpen(!open)}>
      {settings?.quiet?<BellOff aria-hidden className="text-accent"/>:<Bell aria-hidden className="text-accent"/>}
      {t("boosterAlerts.title")}
      {unread>0 && <span className="rounded-full bg-accent px-2 text-xs leading-5 text-accent-foreground">{unread}</span>}
      <ChevronDown aria-hidden className={"ml-auto "+(open?"rotate-180":"")}/>
    </Button>
    <div id="booster-alert-panel" hidden={!open} className="px-4 pb-5 sm:px-5">
      {status && <p role="alert" className="py-2 text-sm">{t(status)}</p>}
      {open && !settings && (status && !callback ?
        <Button variant="outline" onClick={()=>{setStatus("");setRetry(retry+1);}}>{t("common.tryAgain")}</Button>
        :<p role="status">{t("common.loading")}</p>)}
      {open && settings && <div className="grid gap-6 md:grid-cols-2">
        <div className="min-w-0">
          {toggle("quiet")}
          <p className="my-3 text-sm leading-relaxed text-muted-foreground">{t(settings.quiet?"boosterAlerts.paused":"boosterAlerts.rules")}</p>
          {(["web","offers","messages","deadlines"] as const).map(toggle)}
        </div>
        <div className="min-w-0 space-y-3">
          <h3 className="flex items-center gap-2 pt-3 font-semibold"><Smartphone aria-hidden size={17} className="text-accent"/>{t("alerts.device")}</h3>
          <PhoneAlerts center booster/>
          <div className="border-t border-border pt-3">
            {!settings.linked && <h3 className="flex items-center gap-2 font-semibold"><MessageSquare aria-hidden size={17} className="text-accent"/>{t("boosterAlerts.discord")}</h3>}
            {settings.linked ? <>
              {toggle("discord")}
              <DiscordTest disabled={busy}/>
              <Button variant="ghost" disabled={busy} className="mt-1 whitespace-normal" onClick={()=>void save("unlink",false)}>{t("boosterAlerts.disconnect")}</Button>
            </> : config?.configured ? <>
              <p className="my-2 text-sm text-muted-foreground">{t("boosterAlerts.consent")}</p>
              <Button variant="outline" className="h-auto min-h-11 w-full whitespace-normal" disabled={busy} onClick={()=>void connect()}>{t("boosterAlerts.connect")}</Button>
            </> : <p className="mt-2 text-sm text-muted-foreground">{t(config?"boosterAlerts.setup":"common.loading")}</p>}
          </div>
        </div>
      </div>}
      <h3 className="mb-2 mt-5 border-t border-border pt-4 font-semibold">{t("boosterAlerts.latest")}</h3>
      {error || !recent.length ? <p className="text-sm text-muted-foreground">{t(error?"experience.loadError":"finish.noNotifications")}</p> :
        <ul className="max-h-72 overflow-y-auto">{recent.map(row=><li key={row.id}>
          <Link className="flex min-h-12 flex-wrap items-center justify-between gap-2 rounded-md p-2 text-sm hover:bg-secondary"
            to={safePath(row.path)} onClick={()=>{void markRead(undefined,row.id);setOpen(false);}}>
            <span className={row.read_at?"text-muted-foreground":"font-semibold text-accent"}>{t("finish."+row.kind,row.details)}</span>
            <time className="text-xs text-muted-foreground" dateTime={row.created_at}>{new Date(row.created_at).toLocaleString(language,{dateStyle:"short",timeStyle:"short"})}</time>
          </Link>
        </li>)}</ul>}
    </div>
  </section>;
}
