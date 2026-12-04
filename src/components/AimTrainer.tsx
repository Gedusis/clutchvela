import { useEffect, useRef, useState } from "react";
import { drawInteractiveDrill, hitTrainingTarget } from "@/lib/aimScene";
import {
  replaceTarget,
  saveTrainingResult,
  type TrainingResult,
} from "@/lib/trainingResults";
import { useAuth } from "@/hooks/useAuth";
import { useLocale } from "@/i18n/LocaleContext";
import { Button } from "@/components/ui/button";

type RunState = "ready" | "running" | "paused" | "finished";
function TrainerSession({
  onResult,
}: {
  onResult: (result: TrainingResult) => void;
}) {
  const { user } = useAuth();
  const { t } = useLocale();
  const copy = (key: string) => t("training." + key);
  const [mode, setMode] = useState<"flick" | "tracking">("flick");
  const [status, setStatus] = useState<RunState>("ready");
  const [stats, setStats] = useState({ seconds: 30, hits: 0, accuracy: 0 });
  const [storageError, setStorageError] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const game = useRef({
    elapsed: 0,
    hits: 0,
    shots: 0,
    onTarget: 0,
    cells: [5, 14, 2],
    pointer: null as { x: number; y: number } | null,
    held: false,
    device: "pointer" as "pointer" | "touch",
    burst: null as { cell: number; at: number } | null,
  });
  const callback = useRef(onResult);
  callback.current = onResult;
  const owner = user?.id || "guest";

  useEffect(() => {
    const element = canvas.current,
      ctx = element?.getContext("2d");
    if (!element || !ctx) return;
    let last = 0,
      frame = 0,
      lastPaint = 0;
    const accuracy = () =>
      mode === "flick"
        ? game.current.shots
          ? (game.current.hits / game.current.shots) * 100
          : 0
        : game.current.elapsed
          ? (game.current.onTarget / game.current.elapsed) * 100
          : 0;
    function paint() {
      const state = game.current;
      drawInteractiveDrill(
        ctx!,
        960,
        540,
        state.elapsed,
        mode,
        state.cells,
        state.pointer,
        state.burst
          ? { cell: state.burst.cell, age: state.elapsed - state.burst.at }
          : undefined,
      );
    }
    function finish() {
      const state = game.current;
      const result: TrainingResult = {
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        mode,
        seconds: 30,
        hits: state.hits,
        shots: state.shots,
        accuracy: Math.round(accuracy() * 10) / 10,
        device: state.device,
      };
      try {
        saveTrainingResult(result, owner);
        setStorageError(false);
      } catch {
        setStorageError(true);
      }
      setStats({
        seconds: 0,
        hits: state.hits,
        accuracy: Math.round(accuracy()),
      });
      callback.current(result);
      setStatus("finished");
    }
    function tick(now: number) {
      if (status === "running") {
        const dt = last
          ? Math.min((now - last) / 1000, 30 - game.current.elapsed)
          : 0;
        last = now;
        game.current.elapsed += dt;
        if (
          mode === "tracking" &&
          game.current.held &&
          game.current.pointer &&
          hitTrainingTarget(
            game.current.pointer,
            960,
            540,
            undefined,
            game.current.elapsed,
          )
        )
          game.current.onTarget += dt;
        if (now - lastPaint > 80) {
          setStats({
            seconds: Math.max(0, 30 - game.current.elapsed),
            hits: game.current.hits,
            accuracy: Math.round(accuracy()),
          });
          lastPaint = now;
        }
      }
      paint();
      if (status === "running" && game.current.elapsed >= 30) {
        finish();
        return;
      }
      if (status === "running") frame = requestAnimationFrame(tick);
    }
    function visibility() {
      if (document.hidden && status === "running") {
        game.current.held = false;
        setStatus("paused");
      }
    }
    document.addEventListener("visibilitychange", visibility);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [mode, status, owner]);

  function start() {
    game.current = {
      elapsed: 0,
      hits: 0,
      shots: 0,
      onTarget: 0,
      cells: [5, 14, 2],
      pointer: null,
      held: false,
      device: "pointer",
      burst: null,
    };
    setStats({ seconds: 30, hits: 0, accuracy: 0 });
    setStatus("running");
  }
  function pointer(event: React.PointerEvent<HTMLCanvasElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const position = {
      x: (event.clientX - bounds.left) / bounds.width,
      y: (event.clientY - bounds.top) / bounds.height,
    };
    game.current.pointer = position;
    game.current.device = event.pointerType === "touch" ? "touch" : "pointer";
    return position;
  }
  function shoot(event: React.PointerEvent<HTMLCanvasElement>) {
    if (status !== "running") return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const position = pointer(event);
    game.current.held = true;
    if (mode === "flick") {
      game.current.shots++;
      const hit = game.current.cells.find((cell) =>
        hitTrainingTarget(position, 960, 540, cell),
      );
      if (hit !== undefined) {
        game.current.hits++;
        game.current.burst = { cell: hit, at: game.current.elapsed };
        game.current.cells = replaceTarget(game.current.cells, hit);
      }
    }
  }
  return (
    <section
      id="practice"
      className="my-12 overflow-hidden rounded-2xl border border-border bg-card/70"
      aria-label={copy("tryDrill")}
    >
      <div className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <h2 className="text-xl font-bold">{copy("tryDrill")}</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {copy("sessionLength")}
          </p>
        </div>
        <div className="flex gap-2">
          {(["flick", "tracking"] as const).map((value) => (
            <button
              type="button"
              key={value}
              disabled={status === "running" || status === "paused"}
              aria-pressed={mode === value}
              className="rounded-full border border-border px-4 py-2 text-sm aria-pressed:border-accent aria-pressed:text-accent disabled:opacity-50"
              onClick={() => {
                setMode(value);
                setStatus("ready");
              }}
            >
              {copy(value)}
            </button>
          ))}
        </div>
      </div>
      <canvas
        ref={canvas}
        width={960}
        height={540}
        className="block aspect-video w-full touch-none cursor-crosshair"
        onPointerDown={shoot}
        onPointerMove={pointer}
        onPointerUp={() => {
          game.current.held = false;
        }}
        onPointerCancel={() => {
          game.current.held = false;
        }}
        onLostPointerCapture={() => {
          game.current.held = false;
        }}
        aria-label={copy("instructions")}
      />
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border p-5">
        <div className="flex flex-wrap gap-6 text-sm">
          <span>
            {copy("timeLeft")}{" "}
            <b className="ml-1 tabular-nums">{Math.ceil(stats.seconds)}s</b>
          </span>
          {mode === "flick" && (
            <span>
              {copy("hits")} <b className="ml-1 tabular-nums">{stats.hits}</b>
            </span>
          )}
          <span>
            {copy("accuracy")}{" "}
            <b className="ml-1 tabular-nums">{stats.accuracy}%</b>
          </span>
        </div>
        {status === "running" ? (
          <Button variant="outline" onClick={() => setStatus("paused")}>
            {copy("pause")}
          </Button>
        ) : status === "paused" ? (
          <Button onClick={() => setStatus("running")}>{copy("resume")}</Button>
        ) : (
          <Button onClick={start}>
            {copy(status === "finished" ? "retry" : "start")}
          </Button>
        )}
      </div>
      <p className="px-5 pb-3 text-xs leading-relaxed text-muted-foreground">
        {copy("instructions")}
      </p>
      {status === "finished" && (
        <p role="status" className="px-5 pb-5 text-sm text-accent">
          {copy("finished")} ·{" "}
          {copy(storageError ? "saveError" : "localResults")}
        </p>
      )}
    </section>
  );
}

export function AimTrainer({
  onResult,
}: {
  onResult: (result: TrainingResult) => void;
}) {
  const { user } = useAuth();
  return <TrainerSession key={user?.id || "guest"} onResult={onResult} />;
}
