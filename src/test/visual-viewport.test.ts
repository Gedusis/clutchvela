import { afterEach, expect, it, vi } from "vitest";
import { mountVisualViewport } from "@/lib/visualViewport";

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose=undefined; vi.unstubAllGlobals(); });
const root = document.documentElement;
function viewport() {
  const view = Object.assign(new EventTarget(), { height:844, offsetTop:0, scale:1 });
  vi.stubGlobal("innerHeight",844);
  vi.stubGlobal("visualViewport",view);
  dispose=mountVisualViewport();
  return view;
}
it("keeps controls above a keyboard even when the layout viewport stays full height", () => {
  const view=viewport();
  view.height=420;view.dispatchEvent(new Event("resize"));
  expect(root.style.getPropertyValue("--cv-viewport-height")).toBe("420px");
  expect(root.style.getPropertyValue("--cv-viewport-inset")).toBe("424px");
  expect(root.dataset.viewportCompact).toBe("true");
  view.offsetTop=60;view.dispatchEvent(new Event("scroll"));
  expect(root.style.getPropertyValue("--cv-viewport-inset")).toBe("364px");
  view.height=844;view.offsetTop=0;view.dispatchEvent(new Event("resize"));
  expect(root.style.getPropertyValue("--cv-viewport-inset")).toBe("0px");
  expect(root.dataset.viewportCompact).toBe("false");
});
it("does not mistake pinch zoom for a keyboard", () => {
  const view=viewport();view.height=422;view.scale=2;view.dispatchEvent(new Event("resize"));
  expect(root.style.getPropertyValue("--cv-viewport-height")).toBe("844px");
  expect(root.style.getPropertyValue("--cv-viewport-inset")).toBe("0px");
});
it("uses window resizing when VisualViewport is unavailable and removes listeners on disposal", () => {
  vi.stubGlobal("visualViewport",undefined);vi.stubGlobal("innerHeight",360);
  dispose=mountVisualViewport();
  expect(root.dataset.viewportCompact).toBe("true");
  vi.stubGlobal("innerHeight",800);window.dispatchEvent(new Event("resize"));
  expect(root.style.getPropertyValue("--cv-viewport-height")).toBe("800px");
  dispose();window.dispatchEvent(new Event("resize"));
  expect(root.style.getPropertyValue("--cv-viewport-height")).toBe("");
  expect(root.dataset.viewportCompact).toBeUndefined();
});
