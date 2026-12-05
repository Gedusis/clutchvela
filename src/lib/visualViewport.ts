/** Keep fixed chat controls above a keyboard that only resizes the visual viewport. */
export function mountVisualViewport() {
  const viewport = window.visualViewport;
  const root = document.documentElement;
  const update = () => {
    // Let the browser handle pinch zoom without making the panel jump or shrink.
    const zoomed = viewport && Math.abs(viewport.scale - 1) > 0.05;
    const height = zoomed ? window.innerHeight : viewport?.height ?? window.innerHeight;
    const bottomInset = zoomed ? 0 : Math.max(0, window.innerHeight - height - (viewport?.offsetTop ?? 0));
    root.style.setProperty("--cv-viewport-height", `${height}px`);
    root.style.setProperty("--cv-viewport-inset", `${bottomInset}px`);
    root.dataset.viewportCompact = String(height < 500);
  };
  update();
  viewport?.addEventListener("resize", update);
  viewport?.addEventListener("scroll", update);
  window.addEventListener("resize", update);
  return () => {
    viewport?.removeEventListener("resize", update);
    viewport?.removeEventListener("scroll", update);
    window.removeEventListener("resize", update);
    root.style.removeProperty("--cv-viewport-height");
    root.style.removeProperty("--cv-viewport-inset");
    delete root.dataset.viewportCompact;
  };
}
