import { useEffect, useRef } from "react";
import { drawAimScene } from "@/lib/aimScene";

export function AimDrillPreview({ mode }: { mode: "flick" | "tracking" }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current;
    const ctx = element?.getContext("2d");
    if (!element || !ctx) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = true, elapsed = 0, last = 0, frame = 0;
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; last = 0; });
    observer.observe(element);
    function tick(now: number) {
      if (visible && !document.hidden && !motion.matches) {
        if (last) elapsed += Math.min((now - last) / 1000, .1);
        drawAimScene(ctx!, 0, 0, 960, 540, elapsed, mode);
        last = now;
      } else last = 0;
      frame = requestAnimationFrame(tick);
    }
    drawAimScene(ctx, 0, 0, 960, 540, .12, mode);
    frame = requestAnimationFrame(tick);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [mode]);
  return <canvas ref={canvas} width={960} height={540} className="training-arena" aria-hidden="true" />;
}
