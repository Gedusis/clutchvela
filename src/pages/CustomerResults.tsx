import { useEffect, useState } from "react";
import { PageShell } from "@/components/sections/PageShell";
import { useLocale } from "@/i18n/LocaleContext";
import { supabase } from "@/integrations/supabase/client";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {StatePanel} from '@/components/StatePanel';
type Review = {
  id: string;
  rating: number;
  comment: string;
  display_name: string;
  created_at: string;
  game: string;
  service: string;
};
export default function CustomerResults() {
  const { t, language } = useLocale();
  const [params,setParams]=useSearchParams();
  const game=["valorant","cs2"].includes(params.get("game")||"")?params.get("game")!:"";
  const services = game==="valorant" ? ["rank","placement","wins"] : ["rank","placement","wins","map","wingman"];
  const requested = params.get("service");
  const service = requested && services.includes(requested) ? requested : "";
  useEffect(()=>{
    if(requested && !service) {
      const next = new URLSearchParams(params);
      next.delete("service");
      setParams(next,{replace:true});
    }
  },[params,requested,service,setParams]);
  const filter=(key:string,value:string)=>{const next=new URLSearchParams(params);if(value)next.set(key,value);else next.delete(key);if(key==="game" && value==="valorant" && ["wingman","map"].includes(service))next.delete("service");setParams(next,{replace:true});};
  const [rows, setRows] = useState<Review[]>([]),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),[retry,setRetry]=useState(0);
  useEffect(() => {
    let active = true;
    const request=new AbortController(),timeout=setTimeout(()=>request.abort(),12000);
    setLoading(true);
    setError("");
    setRows([]);
    (supabase as SupabaseClient).rpc("published_order_reviews", {
      _game: game || null,
      _service: service || null,
    }).abortSignal(request.signal).then(({ data, error }) => {
      clearTimeout(timeout);
      if (!active) return;
      setLoading(false);
      if (error) setError(error.message||"unavailable");
      else setRows((data || []) as Review[]);
    },()=>{
      clearTimeout(timeout);
      if(active){setLoading(false);setError("unavailable");}
    });
    return () => {
      active = false;
      clearTimeout(timeout);request.abort();
    };
  }, [game, service,retry]);
  useEffect(()=>{
    if(!error)return;
    const reconnect=()=>setRetry(value=>value+1);
    window.addEventListener("online",reconnect);
    return ()=>window.removeEventListener("online",reconnect);
  },[error]);
  return (
    <PageShell
      title={t("experience.resultsTitle")}
      subtitle={t("experience.resultsIntro")}
    >
      <p className="mb-4 text-sm text-muted-foreground">{t("proof.reviews")}</p>
      <div className="mb-7 flex flex-wrap gap-3">
        <select
          aria-label={t("training.yourGame")}
          value={game}
          onChange={(event) => filter("game",event.target.value)}
          className="min-h-11 max-w-full rounded-xl border border-border bg-card px-4 py-3"
        >
          <option value="">{t("experience.allGames")}</option>
          <option value="valorant">Valorant</option>
          <option value="cs2">CS2</option>
        </select>
        <select
          aria-label={t("experience.serviceFilter")}
          value={service}
          onChange={(event) => filter("service",event.target.value)}
          className="min-h-11 max-w-full rounded-xl border border-border bg-card px-4 py-3"
        >
          <option value="">{t("experience.allServices")}</option>
          {services.map((value) => (
            <option key={value} value={value}>
              {t("experience.service" + value)}
            </option>
          ))}
        </select>
      </div>
      {error && (
        <StatePanel error body={t('detail.reviews')}><Button type="button" variant="outline" onClick={()=>setRetry(value=>value+1)}>{t("common.tryAgain")}</Button><a className="context-link py-2" href="https://discord.gg/N4J4NG8EW" rel="noopener noreferrer" target="_blank">{t("proof.feedback")} · #feedback</a></StatePanel>
      )}
      {loading ? (
        <p role="status">{t("common.loading")}</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((row) => (
            <article
              key={row.id}
              className="flex min-w-0 flex-col rounded-2xl border border-border bg-card/70 p-5 [overflow-wrap:anywhere]"
            >
              <div className="text-amber-400" aria-label={row.rating + "/5"}>
                {"★".repeat(row.rating)}
                {"☆".repeat(5 - row.rating)}
              </div>
              <p className="my-4 whitespace-pre-wrap text-sm leading-relaxed">
                {row.comment}
              </p>
              <div className="mt-auto border-t border-border pt-4 text-sm text-muted-foreground">
                <b className="text-foreground">{row.display_name}</b>
                <br />
                {row.game.toUpperCase()} ·{" "}
                {t("experience.service" + row.service)}
                <br />
                <time>
                  {new Date(row.created_at).toLocaleDateString(language)}
                </time>
              </div>
            </article>
          ))}
        </div>
      )}
      {!loading && !rows.length && !error && (
        <StatePanel body={t('experience.noReviews')}/>
      )}
    </PageShell>
  );
}
