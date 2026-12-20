import "./gamePaint.css";

function game(value: string | null) {
  if (value === "val" || value === "valorant") return "valorant";
  if (value === "cs" || value === "cs2") return "cs2";
}

export function mountGamePaint() {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let layer: HTMLDivElement | undefined;
  let timeout: number | undefined;
  function clear() {
    window.clearTimeout(timeout);
    layer?.remove();
    layer = undefined;
  }

  // The product header, calculator and bundles may update in separate renders.
  const observer = new MutationObserver(records => {
    for (const {target, attributeName, oldValue} of records) {
      if (!(target instanceof HTMLElement) || !target.isConnected || !attributeName) continue;
      if (attributeName === "data-theme" && target !== document.body) continue;
      const before = game(oldValue);
      const next = game(target.getAttribute(attributeName));
      if (!before || !next || before === next || layer?.dataset.ink === next) continue;
      clear();
      if (reduced.matches || document.hidden) return;
      layer = document.createElement("div");
      layer.className = "cv-game-paint";
      layer.dataset.ink = next;
      layer.setAttribute("aria-hidden", "true");
      layer.addEventListener("animationend", clear, {once:true});
      document.body.append(layer);
      timeout = window.setTimeout(clear, 800);
      return;
    }
  });
  observer.observe(document.body, {
    subtree: true, attributeOldValue: true, attributeFilter: ["data-boost-game", "data-theme"],
  });
  reduced.addEventListener("change", clear);
  return () => {
    observer.disconnect();
    reduced.removeEventListener("change", clear);
    clear();
  };
}
