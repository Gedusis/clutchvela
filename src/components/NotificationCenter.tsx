import { useContext, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Activity, BellRing, ChevronRight, CircleAlert, Mail, RefreshCw, ShieldAlert, Smartphone } from "lucide-react";
import { useLocale } from "@/i18n/LocaleContext";
import { supabase } from "@/integrations/supabase/client";
import { Inbox, isBoosterNotice, safePath } from "@/hooks/useAdminAlerts";
import { PhoneAlerts, TestAlert } from "./AdminAlerts";
import { DiscordTest } from "./DiscordTest";
import { Button } from "./ui/button";
import { Switch } from "./ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";

type Channel = "phone" | "email";
type Settings = {
  topics: Record<string, Record<Channel,boolean>>;
  emailReady: boolean;
  checks: Record<string, {checked:string;since:string|null;failures:number}>;
};
const groups = [
  { title:"critical", Icon:ShieldAlert, topics:["site","backend","delivery","checkout","webhook","failed"] },
  { title:"action", Icon:BellRing, topics:["support","contact","request","moderation","payments","applications","overdue"] },
  { title:"activity", Icon:Activity, topics:["paid","claimed","completed","tips","reviews"] },
];
const channels:Channel[]=["phone","email"];
const monitors=["site","backend","delivery","checkout","webhook"];
const customer=["orderStatus","orderProgress","sessionUpdate","supportReply","buyerPaused","boosterPaused"];

export function NotificationCenter(){
  const {t,language}=useLocale();
  const {rows,markRead,error}=useContext(Inbox);
  const recent=rows.filter(row=>!customer.includes(row.kind)&&!isBoosterNotice(row.kind));
  const [config,setConfig]=useState<Settings>();
  const [status,setStatus]=useState("");
  const [saving,setSaving]=useState("");
  const [refresh,setRefresh]=useState(0);
  const [loading,setLoading]=useState(true);
  const date=(iso:string)=>new Date(iso).toLocaleString(language,{dateStyle:"medium",timeStyle:"short"});

  useEffect(()=>{
    let active=true;
    async function load(){
      setLoading(true);
      setStatus("");
      try {
        const {data,error}=await supabase.rpc("admin_alert_settings");
        if(error || !data) throw error;
        const settings=data as unknown as Settings;
        if(!settings.checks || groups.some(g=>g.topics.some(key=>!settings.topics?.[key]))) throw Error();
        if(active) setConfig(settings);
      } catch { if(active) setStatus("experience.loadError"); }
      finally { if(active) setLoading(false); }
    }
    void load();
    return ()=>{active=false;};
  },[refresh]);

  async function change(topic:string,channel:Channel,enabled:boolean){
    if(saving || loading) return;
    setSaving(topic+channel);
    setStatus("");
    try {
      const {error}=await supabase.rpc("set_admin_alert",{_topic:topic,_channel:channel,_enabled:enabled});
      if(error) throw error;
      setConfig(prev=>prev && {...prev,topics:{...prev.topics,[topic]:{...prev.topics[topic],[channel]:enabled}}});
      setStatus("alerts.saved");
    } catch { setStatus("room.failed"); }
    finally { setSaving(""); }
  }

  return <section aria-labelledby="center-title" className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0 flex-1 basis-64">
        <h2 id="center-title" className="text-2xl font-bold tracking-tight">{t("alerts.title")}</h2>
        <p className="mt-1 max-w-prose text-sm leading-relaxed text-muted-foreground">{t("alerts.intro")}</p>
      </div>
      <Button variant="outline" className="min-h-11" disabled={loading||!!saving} onClick={()=>setRefresh(count=>count+1)}>
        <RefreshCw aria-hidden className={loading?"motion-safe:animate-spin":""}/>{t("room.refresh")}
      </Button>
    </div>
    <div className="grid gap-5 rounded-xl border border-border bg-card p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-3">
      <div className="min-w-0">
        <h3 className="mb-3 flex items-center gap-2 font-semibold"><Smartphone size={17} aria-hidden className="text-accent"/>{t("alerts.device")}</h3>
        <PhoneAlerts center/>
      </div>
      <div className="min-w-0 border-t border-border pt-4 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
        <h3 className="mb-3 flex items-center gap-2 font-semibold"><Mail size={17} aria-hidden className="text-accent"/>{t("alerts.email")}</h3>
        {config?.emailReady && <TestAlert/>}
        {config && <p className="mt-2 text-sm text-muted-foreground">{t(config.emailReady?"alerts.emailReady":"alerts.verify")}</p>}
      </div>
      <div className="min-w-0 border-t border-border pt-4 sm:col-span-2 xl:col-span-1 xl:border-l xl:border-t-0 xl:pl-5 xl:pt-0">
        <DiscordTest admin/>
      </div>
    </div>
    <div role={status && status!=="alerts.saved"?"alert":"status"} className="min-h-5 text-sm font-medium">{status && t(status)}</div>
    <Tabs defaultValue="settings">
      <TabsList className="h-auto max-w-full flex-wrap justify-start gap-1">
        {["settings","recent","checks"].map(tab=><TabsTrigger className="min-h-11 whitespace-normal" key={tab} value={tab}>{t("alerts."+tab)}</TabsTrigger>)}
      </TabsList>
      <TabsContent value="settings">
        {config && groups.map(({title,Icon,topics})=><section key={title} className="mt-6">
          <div className="grid grid-cols-[minmax(0,1fr)_4.25rem_4.25rem] items-center gap-1 border-b border-border pb-2 sm:grid-cols-[minmax(0,1fr)_6rem_6rem]">
            <h3 className="flex items-center gap-2 font-semibold"><Icon aria-hidden size={18} className="shrink-0 text-accent"/>{t("alerts."+title)}</h3>
            {channels.map(channel=><span key={channel} className="text-center text-xs font-medium text-muted-foreground">{t("alerts."+channel)}</span>)}
          </div>
          {topics.map(topic=><div key={topic} className="grid grid-cols-[minmax(0,1fr)_4.25rem_4.25rem] items-center gap-1 border-b border-border/60 py-1 text-sm sm:grid-cols-[minmax(0,1fr)_6rem_6rem]">
            <span>{t("alerts."+topic)}</span>
            {channels.map(channel=><label key={channel} className="grid min-h-11 cursor-pointer place-items-center rounded-lg hover:bg-secondary">
              <Switch aria-label={t("alerts."+topic)+" · "+t("alerts."+channel)} aria-busy={saving===topic+channel}
                className="motion-reduce:transition-none motion-reduce:[&>span]:transition-none"
                checked={config.topics[topic][channel]} disabled={loading || !!saving}
                onCheckedChange={next=>void change(topic,channel,next)}/>
            </label>)}
          </div>)}
        </section>)}
        {loading && !config && <p role="status">{t("common.loading")}</p>}
      </TabsContent>
      <TabsContent value="recent" className="divide-y divide-border">
        {error ? <p role="alert">{t("experience.loadError")}</p> : !recent.length && <p className="py-5 text-muted-foreground">{t("alerts.empty")}</p>}
        {recent.map(row=><Link className="flex min-h-11 items-center gap-3 rounded px-2 py-4 hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
          key={row.id} to={safePath(row.path)} onClick={()=>void markRead(row.path,row.id)}>
          <span className={row.read_at?"size-2 shrink-0 rounded-full bg-muted":"size-2 shrink-0 rounded-full bg-accent"}/>
          <div className="min-w-0 flex-1 text-sm">
            <p className={row.read_at?"":"font-semibold"}>{t("finish."+row.kind,row.details)}</p>
            <time className="mt-1 block text-xs text-muted-foreground" dateTime={row.created_at}>{date(row.created_at)}</time>
          </div><ChevronRight aria-hidden size={16}/>
        </Link>)}
      </TabsContent>
      <TabsContent value="checks" className="divide-y divide-border">
        {config && monitors.map(key=>{
          const check=config.checks[key];
          const overdue=check && !["checkout","webhook"].includes(key) && Date.now()-Date.parse(check.checked)>6*60*1000;
          const warning=overdue||!!check?.failures;
          return <div key={key} className="flex items-start gap-3 py-4 text-sm">
            {warning ? <CircleAlert aria-hidden className="shrink-0 text-accent"/> : <Activity aria-hidden className="shrink-0 text-muted-foreground"/>}
            <div><h3 className="font-semibold">{t("alerts."+key)}</h3>
              <p className="mt-1 text-muted-foreground">{check ? t("alerts.checked")+" · "+date(check.checked) : t("alerts.waiting")}</p>
              {warning && <p className="mt-1 font-medium">{check.since ? t("alerts.incident")+" · "+date(check.since) : t(overdue?"alerts.delayed":"alerts.checking")}</p>}
            </div>
          </div>;
        })}
      </TabsContent>
    </Tabs>
  </section>;
}
