import {afterEach, expect, it, vi} from "vitest";
import {mountGamePaint} from "@/lib/gamePaint";

let dispose: () => void;
function setup(matches = false) {
  vi.stubGlobal("matchMedia", () => ({matches, addEventListener: vi.fn(), removeEventListener: vi.fn()}));
  dispose = mountGamePaint();
}
afterEach(() => {
  dispose();
  document.body.replaceChildren();
  delete document.body.dataset.theme;
  vi.unstubAllGlobals();
});

it("skips initialization and paints once per change, even with multiple theme markers", async () => {
  setup();
  const markers = [document.createElement("header"), document.createElement("section")];
  document.body.append(...markers);
  const switchTo = async (value: string) => {
    for (const node of markers) {
      node.dataset.boostGame = value;
      await Promise.resolve();
    }
  };
  await switchTo("valorant");
  expect(document.querySelector(".cv-game-paint")).toBeNull();
  await switchTo("cs2");
  expect(document.querySelectorAll(".cv-game-paint")).toHaveLength(1);
  expect(document.querySelector(".cv-game-paint")).toHaveAttribute("data-ink","cs2");
  await switchTo("valorant");
  const layer = document.querySelector(".cv-game-paint")!;
  expect(layer).toHaveAttribute("data-ink","valorant");
  layer.dispatchEvent(new Event("animationend"));
  expect(document.querySelector(".cv-game-paint")).toBeNull();
});

it.each([true,false])("honors reduced motion on the landing page (%s)", async reduced => {
  setup(reduced);
  document.body.dataset.theme = "val";
  await Promise.resolve();
  document.body.dataset.theme = "cs";
  await Promise.resolve();
  expect(document.querySelectorAll(".cv-game-paint")).toHaveLength(reduced ? 0 : 1);
});
