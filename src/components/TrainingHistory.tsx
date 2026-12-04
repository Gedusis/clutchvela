import { lazy, Suspense, useEffect, useState } from "react";
const TrainingChart = lazy(() => import("./TrainingChart"));
import {
  readTrainingResults,
  type TrainingResult,
} from "@/lib/trainingResults";
import { useAuth } from "@/hooks/useAuth";
import { useLocale } from "@/i18n/LocaleContext";

function HistoryResults({ revision }: { revision: number }) {
  const { user } = useAuth();
  const { t, language } = useLocale();
  const copy = (key: string) => t("training." + key);
  const [results, setResults] = useState<TrainingResult[]>([]);
  const [mode, setMode] = useState("flick");
  const [device, setDevice] = useState("pointer");
  const owner = user?.id || "guest";
  useEffect(() => {
    setResults(readTrainingResults(owner));
  }, [owner, revision]);
  const dates = Array.from({ length: 7 }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - 6 + i);
    return date;
  });
  const key = (date: Date) =>
    date.getFullYear() + "-" + date.getMonth() + "-" + date.getDate();
  const selected = results.filter(
    (item) => item.mode === mode && item.device === device,
  );
  const data = selected
    .slice(-20)
    .map((item, i) => ({ session: i + 1, accuracy: item.accuracy }));
  return (
    <section
      id="training-history"
      className="my-12 rounded-2xl border border-border bg-card/70 p-6 sm:p-8"
    >
      <h2 className="text-2xl font-bold">{copy("history")}</h2>
      <p className="mt-2 text-xs text-muted-foreground">
        {copy("localResults")}
      </p>
      <h3 className="mb-3 mt-6 text-sm font-semibold">{copy("calendar")}</h3>
      <div className="grid grid-cols-7 gap-2">
        {dates.map((date) => {
          const count = results.filter(
            (item) => key(new Date(item.at)) === key(date),
          ).length;
          return (
            <div
              key={date.toISOString()}
              className={
                "rounded-lg border p-2 text-center text-xs " +
                (count ? "border-accent/40 bg-accent/10" : "border-border")
              }
              title={date.toLocaleDateString(language)}
            >
              <span className="block text-muted-foreground">
                {date.toLocaleDateString(language, { weekday: "short" })}
              </span>
              <b className="my-2 block">{date.getDate()}</b>
              <span>{count || "—"}</span>
            </div>
          );
        })}
      </div>
      <div className="my-5 flex flex-wrap gap-3">
        <select
          aria-label={copy("mainFocus")}
          value={mode}
          onChange={(e) => setMode(e.target.value)}
          className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
        >
          <option value="flick">{copy("flick")}</option>
          <option value="tracking">{copy("tracking")}</option>
        </select>
        <select
          aria-label={copy("inputDevice")}
          value={device}
          onChange={(e) => setDevice(e.target.value)}
          className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
        >
          <option value="pointer">{copy("pointer")}</option>
          <option value="touch">{copy("touch")}</option>
        </select>
      </div>
      {data.length ? (
        <div className="h-52 w-full">
          <Suspense fallback={<p role="status">{t("common.loading")}</p>}>
            <TrainingChart data={data} />
          </Suspense>
        </div>
      ) : (
        <p className="py-6 text-sm text-muted-foreground">
          {copy("noResults")}
        </p>
      )}
      <div className="mt-4 max-h-52 overflow-auto">
        {selected
          .slice(-10)
          .reverse()
          .map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap justify-between gap-3 border-t border-border py-3 text-xs"
            >
              <time>{new Date(item.at).toLocaleString(language)}</time>
              <span>
                {item.mode === "flick" ? item.hits + " " + copy("hits") : ""} ·{" "}
                {item.accuracy}%
              </span>
            </div>
          ))}
      </div>
    </section>
  );
}

export default function TrainingHistory({ revision }: { revision: number }) {
  const { user } = useAuth();
  return <HistoryResults key={user?.id || "guest"} revision={revision} />;
}
