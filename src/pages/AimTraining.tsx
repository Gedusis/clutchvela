import "./coaching-page.css";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Crosshair, ArrowRight, Map as MapIcon, Target } from "@/components/icons/ClutchIcon";
import { Download } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { bestTrainingResult } from "@/lib/trainingResults";
import { PageShell } from "@/components/sections/PageShell";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/i18n/LocaleContext";
import "./aim-training.css";
import { AimTrainer } from "@/components/AimTrainer";
import {MyRoutine} from "@/components/MyRoutine";
import { AimDrillPreview } from "@/components/AimDrillPreview";
import { CoachingPreview, CoachingSteps } from "@/components/CoachingPreview";

const resources = [
  ["sourceAim", "https://aimlabs.com/articles/aimlabs/train-your-core-fundamentals-with-the-aimlabs-aim-basics-routine/"],
  ["sourceCS", "https://steamcommunity.com/sharedfiles/filedetails/?id=3070244462"],
  ["sourceVal", "https://playvalorant.com/en-gb/news/game-updates/valorant-patch-notes-902/"],
] as const;

export default function AimTraining() {
  const { t,language } = useLocale();
  const [params] = useSearchParams();
  const [environment, setEnvironment] = useState(params.get("game") === "cs2" ? "cs2" : "valorant");
  const [game, setGame] = useState(params.get("game") === "cs2" ? "Counter-Strike 2" : "Valorant");
  const [revision,setRevision]=useState(0);
  const {user}=useAuth();
  const best=bestTrainingResult("flick",user?.id||"guest")||bestTrainingResult("tracking",user?.id||"guest");
  const prefix = environment === "aimlabs" ? "aim" : environment === "cs2" ? "cs" : "val";
  const copy = (key: string) => t("training." + key);
  const request = "/coaching?" + new URLSearchParams({ game: game==="Valorant"?"valorant":"cs2", service:"coaching", focus:"aim" }) + "#coaching-packages";

  function downloadPlan() {
    const text = [
      copy("downloadTitle"), copy(environment === "cs2" ? "gameCs2" : environment), copy("minutes"),
      ...[1, 2, 3].map(step => copy(prefix + step) + "\n" + copy(prefix + step + "body")),
      copy("day"), copy("weekBody"), copy("measure"),
      ...resources.map(([key, url]) => copy(key) + "\n" + url),
    ].join("\n\n");
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "ClutchVela-" + environment + "-sample-routine.txt";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <PageShell className="coaching-page aim-coaching-page" eyebrow={copy("eyebrow")} title={copy("title")} subtitle={copy("intro")} heroAside={<aside className="training-hero-card"><span className="training-hero-target" aria-hidden="true"><Crosshair size={48}/><i/></span><div className="training-chips"><span>{copy("free")}</span><span>{copy("sessionLength")}</span><span>{copy("noSignup")}</span></div><Button asChild variant="hero" size="lg"><a href="#practice" onClick={event=>{event.preventDefault();document.getElementById("practice")?.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"})}}>{copy("playDrill")}<ArrowRight size={18}/></a></Button>{best&&<p className="training-best-chip">{copy("best")} · {copy(best.mode)} · {best.mode==='flick'?best.hits+' '+copy('hits'):best.accuracy+'%'}</p>}</aside>}>
      <div data-boost-game={environment === "cs2" ? "cs2" : "valorant"} className="training-showcase">
        <AimTrainer onResult={()=>setRevision(value=>value+1)} />
        <CoachingSteps request={request}/>
        <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground"><Crosshair size={16} className="text-accent" />{copy("sample")} · {copy("minutes")}</div>
          <div className="flex gap-1 rounded-xl border border-border bg-card/70 p-1" role="group" aria-label={copy("choose")}>
            {["valorant", "cs2", "aimlabs"].map(value => (
              <button key={value} type="button" aria-pressed={environment === value} onClick={() => {
                setEnvironment(value);
                if (value !== "aimlabs") setGame(value === "cs2" ? "Counter-Strike 2" : "Valorant");
              }}
                className="rounded-lg px-4 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-secondary aria-pressed:text-foreground">
                {copy(value === "cs2" ? "gameCs2" : value)}
              </button>
            ))}
          </div>
        </div>

        <div className="training-session-timeline training-time-plan" key={environment}>
          <div className="rounded-2xl border border-border bg-card/80 p-6 sm:p-8">
            <h2 className="mb-6 text-xl font-bold">{copy("planTitle")}</h2>
            <div className="training-timebar" aria-hidden="true">{(environment==='valorant'?[5,10,5]:[5,5,10]).map((minutes,index)=><span key={index} style={{flex:minutes}}/>)}</div><ol className="training-time-labels">{(environment==='valorant'?[5,10,5]:[5,5,10]).map((minutes,index)=><li key={index}><span>{new Intl.NumberFormat(language,{style:'unit',unit:'minute',unitDisplay:'short'}).format(minutes)}</span><h3>{copy(prefix+(index+1))}</h3><p>{copy(prefix+(index+1)+'body')}</p></li>)}</ol>
            <Button variant="outline" className="mt-7 gap-2" onClick={downloadPlan}><Download size={15} />{copy("download")}</Button>
          </div>
        </div>

        <CoachingPreview/>
        <MyRoutine revision={revision}/>
        <section className="training-studio-cta"><div><span className="coaching-eyebrow">{copy("eyebrow")}</span><h2>{copy("studioHero")}</h2><p>{copy("studioIntro")}</p></div><Button asChild variant="hero" size="lg"><Link to="/coaching-studio">{copy("studio")}<ArrowRight size={18}/></Link></Button></section>

        <nav className="training-resources" aria-label={copy("resource")}>
          <span>{copy("resource")}</span>{resources.map(([key, url],index) => <a key={key} href={url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-foreground">{index===1?<MapIcon size={15}/>:<Target size={15}/>} {copy(key)}</a>)}
        </nav>
      </div>
    </PageShell>
  );
}
