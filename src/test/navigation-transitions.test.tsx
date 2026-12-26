import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Link, MemoryRouter, useNavigate } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { ScrollManager } from "@/App";
import { PageReveals } from "@/components/PageReveals";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function Navigation() {
  const navigate = useNavigate();
  return <>
    <ScrollManager />
    <Link to="?region=EU">Filter</Link>
    <Link to="/accounts/listing">Open listing</Link>
    <button onClick={() => navigate(-1)}>Back</button>
    <Link to="/privacy#credentials">Privacy</Link>
    <main><h1>Catalog</h1><section id="credentials">Credentials</section></main>
  </>;
}

it("leaves filters in place, opens details at the top and restores the catalog on Back", () => {
  const scroll = vi.fn();
  vi.stubGlobal("scrollTo", scroll);
  render(<MemoryRouter initialEntries={["/accounts"]}><Navigation /></MemoryRouter>);
  scroll.mockClear();
  vi.stubGlobal("scrollY", 310);
  fireEvent.click(screen.getByText("Filter"));
  expect(scroll).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Open listing"));
  expect(scroll).toHaveBeenLastCalledWith({ top: 0, behavior: "instant" });
  vi.stubGlobal("scrollY", 0);
  fireEvent.click(screen.getByText("Back"));
  expect(scroll).toHaveBeenLastCalledWith({ top: 310, behavior: "instant" });
});

it("keeps the order filters in view on the customer dashboard", () => {
  const scroll = vi.fn();
  vi.stubGlobal("scrollTo", scroll);
  render(<MemoryRouter initialEntries={["/dashboard"]}><ScrollManager/><Link to="?game=cs2" replace>CS2</Link></MemoryRouter>);
  scroll.mockClear();
  fireEvent.click(screen.getByText("CS2"));
  expect(scroll).not.toHaveBeenCalled();
});

it("positions a new route directly at the destination anchor", () => {
  const scroll = vi.fn();
  vi.stubGlobal("scrollTo", scroll);
  render(<MemoryRouter initialEntries={["/accounts"]}><Navigation /></MemoryRouter>);
  scroll.mockClear();
  vi.spyOn(screen.getByText("Credentials"), "getBoundingClientRect").mockReturnValue({ top: 420 } as DOMRect);
  fireEvent.click(screen.getByText("Privacy"));
  expect(scroll).toHaveBeenCalledTimes(1);
  expect(scroll).toHaveBeenCalledWith({ top: 320, behavior: "instant" });
});

it.each(["/accounts", "/configure"])("starts visible blocks on %s before the observer's first callback", path => {
  const observe = vi.fn();
  vi.stubGlobal("IntersectionObserver", class {
    observe = observe;
    unobserve() {}
    disconnect() {}
  });
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ top: 100, bottom: 260, width: 400, height: 160 } as DOMRect);
  const animate = vi.fn(() => ({ cancel: vi.fn() }));
  const original = Object.getOwnPropertyDescriptor(Element.prototype, "animate");
  Object.defineProperty(Element.prototype, "animate", { configurable: true, value: animate });
  try {
    const view = render(<MemoryRouter initialEntries={[path]}>
      <div id="root" className="app">
        <PageReveals />
        <div className="product-page"><main><section className="boost-step"><h1>Heading</h1></section></main></div>
      </div>
    </MemoryRouter>);
    expect(animate).toHaveBeenCalledTimes(1);
    expect(observe).not.toHaveBeenCalled();
    const animation = animate.mock.results[0].value;
    view.unmount();
    expect(animation.cancel).toHaveBeenCalledTimes(1);
  } finally {
    if (original) Object.defineProperty(Element.prototype, "animate", original);
    else Reflect.deleteProperty(Element.prototype, "animate");
  }
});
