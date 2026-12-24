import { useEffect, useRef } from "react";

/** Reserve the visible viewport for the summary, including its initial position
 * below the intro. Only its details scroll; total and checkout stay in view. */
export function useStickySummary(enabled: boolean) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!enabled || !node) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const available = Math.max(550, innerHeight - Math.max(96, node.getBoundingClientRect().top) - 16);
      node.toggleAttribute("data-compact",available<625);
      node.style.setProperty("--summary-available", `${Math.floor(available)}px`);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
    measure();
    const settled = setTimeout(schedule, 1500);
    addEventListener("scroll", schedule, { passive: true });
    addEventListener("resize", schedule);
    return () => { clearTimeout(settled); cancelAnimationFrame(frame); removeEventListener("scroll", schedule); removeEventListener("resize", schedule); };
  }, [enabled]);
  return ref;
}
