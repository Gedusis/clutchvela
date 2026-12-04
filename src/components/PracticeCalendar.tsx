import { useEffect, useState } from "react";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useLocale } from "@/i18n/LocaleContext";
import { Button } from "@/components/ui/button";
import {
  localDate,
  readPracticePlan,
  writePracticePlan,
  type PlannedPractice,
} from "@/lib/trainingPlan";

function Calendar() {
  const { user } = useAuth();
  const { t, language } = useLocale();
  const owner = user?.id || "guest";
  const [days, setDays] = useState<PlannedPractice[]>(() =>
    readPracticePlan(owner),
  );
  const [offset, setOffset] = useState(0);
  const [error, setError] = useState(false);
  useEffect(() => {
    const refresh = () => setDays(readPracticePlan(owner));
    window.addEventListener("cv-practice-plan", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("cv-practice-plan", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [owner]);
  const today = new Date();
  const dates = Array.from(
    { length: 7 },
    (_, i) =>
      new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate() + offset * 7 + i,
        12,
      ),
  );
  function toggle(day: PlannedPractice) {
    try {
      const next = days.map((item) =>
        item.date === day.date ? { ...item, done: !item.done } : item,
      );
      writePracticePlan(owner, next);
      setDays(next);
      setError(false);
    } catch {
      setError(true);
    }
  }
  return (
    <section
      id="practice-calendar"
      className="my-12 rounded-2xl border border-border bg-card/70 p-5 sm:p-8"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">{t("finish.practiceCalendar")}</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("finish.calendarIntro")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="icon"
            variant="outline"
            disabled={offset <= -4}
            aria-label={t("finish.previousWeek")}
            onClick={() => setOffset((v) => v - 1)}
          >
            <ChevronLeft size={18} />
          </Button>
          <Button variant="ghost" onClick={() => setOffset(0)}>
            {t("finish.thisWeek")}
          </Button>
          <Button
            size="icon"
            variant="outline"
            disabled={offset >= 4}
            aria-label={t("finish.nextWeek")}
            onClick={() => setOffset((v) => v + 1)}
          >
            <ChevronRight size={18} />
          </Button>
        </div>
      </div>
      <p className="mb-4 text-sm font-medium" aria-live="polite">
        {dates[0].toLocaleDateString(language)} –{" "}
        {dates[6].toLocaleDateString(language)}
      </p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
        {dates.map((date) => {
          const key = localDate(date),
            day = days.find((item) => item.date === key);
          return (
            <div
              key={key}
              className={
                "min-w-0 rounded-xl border p-4 " +
                (day?.done
                  ? "border-success/40 bg-success/5"
                  : key === localDate()
                    ? "border-accent/50 bg-accent/5"
                    : "border-border")
              }
            >
              <time dateTime={key} className="text-sm font-semibold">
                {date.toLocaleDateString(language, {
                  weekday: "short",
                  day: "numeric",
                })}
              </time>
              {day ? (
                <>
                  <p className="mt-4 text-sm font-bold">{day.game}</p>
                  <p className="my-2 text-sm text-muted-foreground">
                    {day.minutes} min · {t("training." + day.focus + "Focus")}
                  </p>
                  <Button
                    variant={day.done ? "secondary" : "outline"}
                    className="mt-2 h-auto min-h-11 w-full whitespace-normal px-2 py-2 text-sm"
                    disabled={key > localDate()}
                    aria-pressed={day.done}
                    onClick={() => toggle(day)}
                  >
                    {day.done && <Check size={16} className="mr-1 shrink-0" />}
                    {t(day.done ? "finish.completed" : "finish.markDone")}
                  </Button>
                </>
              ) : (
                <p className="mt-4 text-sm text-muted-foreground">
                  {t("finish.restDay")}
                </p>
              )}
            </div>
          );
        })}
      </div>
      {!days.length && (
        <a
          className="mt-5 inline-block text-sm font-semibold text-accent underline underline-offset-4"
          href="#routine-builder"
        >
          {t("finish.planWeek")}
        </a>
      )}
      {error && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {t("training.saveError")}
        </p>
      )}
      <p className="mt-4 text-sm text-muted-foreground">
        {t("training.localResults")}
      </p>
    </section>
  );
}
export function PracticeCalendar() {
  const { user } = useAuth();
  return <Calendar key={user?.id || "guest"} />;
}
