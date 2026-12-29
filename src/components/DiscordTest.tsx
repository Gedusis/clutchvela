import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { MessageSquare } from "lucide-react";
import { useLocale } from "@/i18n/LocaleContext";
import { discordAuthorization, discordConfig, runDiscordTest, testResult, type TestResult } from "@/lib/boosterDiscord";
import { Button } from "./ui/button";

export function DiscordTest({admin=false,disabled=false}:{admin?:boolean; disabled?:boolean}) {
  const {t}=useLocale();
  const {state}=useLocation();
  const [busy,setBusy]=useState(false);
  const [result,setResult]=useState<TestResult | null>(()=>
    admin && state?.discordTest ? testResult(state.discordTest) : null);

  async function send() {
    setBusy(true);
    setResult(null);
    try {
      if (admin) {
        const config=await discordConfig(true);
        if (!config.configured || !config.uid) setResult("invalid");
        else {
          window.location.assign(await discordAuthorization(config,config.uid,true));
          return;
        }
      } else setResult(await runDiscordTest());
    } catch { setResult("retry"); }
    setBusy(false);
  }

  return <div className="space-y-2 text-sm leading-relaxed">
    {admin && <h3 className="mb-3 flex items-center gap-2 text-base font-semibold">
      <MessageSquare aria-hidden size={17} className="shrink-0 text-accent"/>{t("boosterAlerts.discord")}
    </h3>}
    <Button className="h-auto min-h-11 w-full whitespace-normal" disabled={disabled||busy} variant="outline"
      onClick={()=>void send()}>{t(busy?"common.loading":"discordTest.send")}</Button>
    <p className="text-muted-foreground">{t(admin?"discordTest.admin":"discordTest.booster")}</p>
    {result && <p role={result==="sent"?"status":"alert"} className={result==="sent"?"text-success":"text-foreground"}>
      {t(result==="limited"?"alerts.limited":"discordTest."+result)}
    </p>}
  </div>;
}

// Use the registered /boosters redirect, then replace it so the OAuth code leaves browser history.
export function AdminDiscordCallback({userId,search}:{userId:string;search:string}) {
  const {t}=useLocale();
  const navigate=useNavigate();
  const exchange=useRef<Promise<TestResult>>();
  useEffect(()=>{
    let active=true;
    exchange.current??=runDiscordTest(new URLSearchParams(search),userId).catch(()=>"retry" as const);
    void exchange.current.then(result=>{
      if(active) navigate("/admin#notifications",{replace:true,state:{discordTest:result}});
    });
    return ()=>{active=false;};
  },[navigate,search,userId]);
  return <main className="container py-12"><p role="status">{t("common.loading")}</p></main>;
}
