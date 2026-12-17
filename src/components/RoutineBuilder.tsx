import {Select,SelectContent,SelectItem,SelectTrigger,SelectValue} from "@/components/ui/select";
import {ArrowRight} from "@/components/icons/ClutchIcon";
import { useState, type CSSProperties } from "react";
import { useNavigate } from "react-router-dom";
import { useLocale } from "@/i18n/LocaleContext";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { planWeek } from "@/lib/trainingPlan";

function Builder() {
  const { t } = useLocale();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [planRevision,setPlanRevision]=useState(0);
  const [scheduled, setScheduled] = useState(false);
  const copy = (key: string) => t("training." + key);
  const [saved] = useState(() => {
    try {
      const item = JSON.parse(
        localStorage.getItem("cv-personal-routine:" + (user?.id || "guest")) || "null",
      );
      return item &&
        ["Valorant", "CS2"].includes(item.game) &&
        typeof item.text === "string" &&
        [10, 20, 30, 45].includes(item.minutes) &&
        ["precision", "tracking", "movement"].includes(item.focus)
        ? item
        : null;
    } catch {
      return null;
    }
  });
  const [game, setGame] = useState(saved?.game || "Valorant");
  const [minutes, setMinutes] = useState(saved?.minutes || 20);
  const [focus, setFocus] = useState(saved?.focus || "precision");
  const [plan, setPlan] = useState(saved?.text || "");
  const [error, setError] = useState(false);
  function create() {
    setScheduled(false);
    const aim = Math.round(minutes * 0.35),
      ingame = Math.round(minutes * 0.45),
      review = minutes - aim - ingame;
    const task =
      focus === "tracking"
        ? "aim2"
        : focus === "movement"
          ? game === "CS2"
            ? "cs2"
            : "val2"
          : "aim1";
    const text = [
      game + " · " + minutes + " min · " + copy(focus + "Focus"),
      aim + " min · " + copy(task),
      ingame + " min · " + copy(game === "CS2" ? "cs1" : "val1"),
      review + " min · " + copy("val3"),
      copy("weekBody"),
      copy("measure"),
    ].join("\n\n");
    setPlan(text);
    setPlanRevision(value=>value+1);
    try {
      localStorage.setItem(
        "cv-personal-routine:" + (user?.id || "guest"),
        JSON.stringify({
          game,
          minutes,
          focus,
          text,
          created: new Date().toISOString(),
        }),
      );
      setError(false);
    } catch {
      setError(true);
    }
  }
  function send() {
    try {
      sessionStorage.setItem("cv-training-request", plan);
    } catch {
      setError(true);
      return;
    }
    navigate(
      "/request?" +
        new URLSearchParams({
          game: game === "CS2" ? "Counter-Strike 2" : "Valorant",
          topic: "Online coaching",
          source: "training-plan",
        }),
    );
  }
  return (
    <section
      id="routine-builder"
      data-routine-game={game.toLowerCase()}
      className="routine-panel"
    >
      <h3 className="text-lg font-bold">{copy("builder")}</h3>
      <div className="my-6 grid gap-5 sm:grid-cols-3">
        <div>
          <Label htmlFor="routine-game">{copy("yourGame")}</Label>
          <Select value={game} onValueChange={value=>{setGame(value);setPlan("")}}><SelectTrigger id="routine-game" className="routine-select"><SelectValue/></SelectTrigger><SelectContent className="routine-select-content">{["Valorant","CS2"].map(value=><SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent></Select>
        </div>
        <div>
          <Label htmlFor="routine-time">{copy("availableTime")}</Label>
          <Select value={String(minutes)} onValueChange={value=>{setMinutes(Number(value));setPlan("")}}><SelectTrigger id="routine-time" className="routine-select"><SelectValue/></SelectTrigger><SelectContent className="routine-select-content">{[10,20,30,45].map(value=><SelectItem key={value} value={String(value)}>{value} min</SelectItem>)}</SelectContent></Select>
        </div>
        <div>
          <Label htmlFor="routine-focus">{copy("mainFocus")}</Label>
          <Select value={focus} onValueChange={value=>{setFocus(value);setPlan("")}}><SelectTrigger id="routine-focus" className="routine-select"><SelectValue/></SelectTrigger><SelectContent className="routine-select-content">{["precision","tracking","movement"].map(value=><SelectItem key={value} value={value}>{copy(value+"Focus")}</SelectItem>)}</SelectContent></Select>
        </div>
      </div>
      <Button variant="hero" size="lg" onClick={create}>{copy("createRoutine")}</Button>
      {plan && (
        <div className="mt-6 border-t border-border pt-6">
          <div className="routine-generated" key={planRevision}>{plan.split(/\n\s*\n/).map((part,index)=>index>=1&&index<=3?<article className="routine-step-card" key={index} style={{animationDelay:((index-1)*60)+"ms"} as CSSProperties}><span>{String(index).padStart(2,"0")}</span><p>{part}</p></article>:<p className="routine-plan-copy" key={index}>{part}</p>)}</div>
          <p className="my-4 text-xs text-muted-foreground">
            {copy(error ? "saveError" : "localPlan")}
          </p>
          <Button variant="outline" onClick={send}>
            {copy("sendPlan")} <ArrowRight size={16}/>
          </Button>
          <Button variant="outline" className="ml-0 mt-3 sm:ml-3" onClick={() => {
            try { planWeek(user?.id || "guest", { game, minutes, focus }); setScheduled(true); setError(false); }
            catch { setError(true); }
          }}>{t("finish.planWeek")}</Button>
          {scheduled && <p role="status" className="mt-3 text-sm text-success">{t("finish.weekScheduled")}</p>}
        </div>
      )}
    </section>
  );
}
export function RoutineBuilder() { const { user } = useAuth(); return <Builder key={user?.id || "guest"}/>; }
