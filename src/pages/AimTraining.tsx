import { lazy, Suspense, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Crosshair, Download, Activity } from "lucide-react";
import { PageShell } from "@/components/sections/PageShell";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/i18n/LocaleContext";
import "./aim-training.css";
import { AimTrainer } from "@/components/AimTrainer";
import { RoutineBuilder } from "@/components/RoutineBuilder";
import { PracticeCalendar } from "@/components/PracticeCalendar";
const TrainingHistory=lazy(()=>import("@/components/TrainingHistory"));
import { AimDrillPreview } from "@/components/AimDrillPreview";
import { CoachingPreview } from "@/components/CoachingPreview";

const resources = [
  ["sourceAim", "https://aimlabs.com/articles/aimlabs/train-your-core-fundamentals-with-the-aimlabs-aim-basics-routine/"],
  ["sourceCS", "https://steamcommunity.com/sharedfiles/filedetails/?id=3070244462"],
  ["sourceVal", "https://playvalorant.com/en-gb/news/game-updates/valorant-patch-notes-902/"],
] as const;

export default function AimTraining() {
  const { t } = useLocale();
  const [params] = useSearchParams();
  const [environment, setEnvironment] = useState(params.get("game") === "cs2" ? "cs2" : "valorant");
  const [game, setGame] = useState(params.get("game") === "cs2" ? "Counter-Strike 2" : "Valorant");
  const [focus, setFocus] = useState<"flick" | "tracking">("flick");
  const [revision,setRevision]=useState(0);
  const prefix = environment === "aimlabs" ? "aim" : environment === "cs2" ? "cs" : "val";
  const copy = (key: string) => t("training." + key);
  const request = "/request?" + new URLSearchParams({ game, topic: "Online coaching" });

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
    <PageShell eyebrow={copy("eyebrow")} title={copy("title")} subtitle={copy("intro")}>
      <div data-boost-game={environment === "cs2" ? "cs2" : "valorant"} className="training-showcase">
        <CoachingPreview request={request}/>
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

        <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
          <div className="training-preview">
            <div className="flex flex-wrap items-center justify-between gap-3 p-5">
              <span className="text-xs font-semibold text-muted-foreground">{copy("preview")}</span>
              <div className="flex gap-2">
                {(["flick", "tracking"] as const).map(value => <button key={value} aria-pressed={focus === value} onClick={() => setFocus(value)} type="button" className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground aria-pressed:border-accent/50 aria-pressed:text-accent">{copy(value)}</button>)}
              </div>
            </div>
            <AimDrillPreview mode={focus} />
            <p className="border-t border-border/50 p-5 text-sm leading-relaxed text-muted-foreground">{copy("previewNote")}</p>
          </div>

          <div className="rounded-2xl border border-border bg-card/80 p-6 sm:p-8">
            <h2 className="mb-6 text-xl font-bold">{copy("planTitle")}</h2>
            <ol className="space-y-5">
              {[1, 2, 3].map(step => <li key={environment + step} className="border-l-2 border-accent/30 pl-5">
                <h3 className="font-semibold">{copy(prefix + step)}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{copy(prefix + step + "body")}</p>
              </li>)}
            </ol>
            <Button variant="outline" className="mt-7 gap-2" onClick={downloadPlan}><Download size={15} />{copy("download")}</Button>
          </div>
        </div>

        <AimTrainer onResult={()=>setRevision(value=>value+1)} />
        <RoutineBuilder />
        <PracticeCalendar />
        <Button asChild variant="outline"><Link to="/coaching-studio">{copy("studio")} →</Link></Button>
        <Suspense fallback={null}><TrainingHistory revision={revision}/></Suspense>

        <div className="my-7 rounded-2xl border border-border bg-card/60 p-6 sm:p-8">
          <h2 className="flex items-center gap-3 text-xl font-bold"><Activity className="text-accent" size={20} />{copy("weekTitle")}</h2>
          <p className="mt-3 max-w-4xl text-sm leading-relaxed text-muted-foreground">{copy("weekBody")}</p>
          <p className="mt-3 max-w-4xl text-sm leading-relaxed text-muted-foreground">{copy("measure")}</p>
        </div>


        <nav className="mt-9 flex flex-wrap gap-x-6 gap-y-3 border-t border-border pt-6 text-xs text-muted-foreground" aria-label={copy("resource")}>
          {resources.map(([key, url]) => <a key={key} href={url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-foreground">{copy(key)} ↗</a>)}
        </nav>
      </div>
    </PageShell>
  );
}
