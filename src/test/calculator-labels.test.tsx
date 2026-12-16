import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
vi.mock("@/components/BoostersOnline", () => ({ BoostersOnline: () => null }));
vi.mock("@/components/SavedQuotes", () => ({ SaveQuote: () => null, SavedQuotes: () => null }));
import { PriceCalculator } from "@/components/calculator/PriceCalculator";
import { LocaleProvider } from "@/i18n/LocaleContext";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
function mount(game: string, service: string) {
  return render(<LocaleProvider><MemoryRouter initialEntries={[`/configure?game=${game}&service=${service}`]}><PriceCalculator /></MemoryRouter></LocaleProvider>);
}
it.each([
  ["valorant", "rank", "Valorant · Rank Boost"],
  ["valorant", "placement", "Valorant · Placement Games"],
  ["valorant", "wins", "Valorant · Win Boost"],
  ["cs2", "rank", "Counter-Strike 2 · Premier Boost"],
  ["cs2", "placement", "Counter-Strike 2 · Premier Placements"],
  ["cs2", "wins", "Counter-Strike 2 · Win Boost"],
  ["cs2", "wingman", "Counter-Strike 2 · Wingman"],
  ["cs2", "map", "Counter-Strike 2 · Competitive"],
])("shows the correct game/service summary for %s/%s", (game, service, label) => {
  const {container} = mount(game, service);
  const summary = within(container.querySelector("aside")!);
  expect(summary.getByText(label)).toBeVisible();
  if (game === "cs2") expect(summary.queryByText(/Valorant/)).not.toBeInTheDocument();
  if (service === "placement") expect(summary.getByText(game === "cs2" ? "CS2 Premier placements · flat rate" : "Valorant placement games · flat rate")).toBeVisible();
});
it("explains why the current or lower desired rank cannot be selected", () => {
  mount("valorant", "rank");
  const disabled = screen.getByTitle("Select a higher rank than your current one");
  expect(disabled).toBeDisabled();
  const hint = document.getElementById(disabled.getAttribute("aria-describedby")!);
  expect(hint).toHaveTextContent("Select a higher rank than your current one");
});

function mobile() {
  vi.stubGlobal("matchMedia", vi.fn((media: string) => ({ matches:media === "(max-width:1023px)", media, addEventListener:vi.fn(), removeEventListener:vi.fn() })));
}
it("keeps the mobile total in sync and lets users inspect and dismiss details", () => {
  mobile(); mount("valorant", "rank");
  const bar=document.querySelector(".product-mobile-bar")!;
  const before=bar.querySelector("strong")!.textContent;
  expect(screen.queryByRole("region",{name:"Order summary"})).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button",{name:/Duo/}));
  const after=bar.querySelector("strong")!.textContent;
  expect(after).not.toBe(before);
  fireEvent.click(screen.getByRole("button",{name:"View details"}));
  const details=screen.getByRole("region",{name:"Order summary"});
  expect(within(details).getByText(after!,{exact:true})).toBeVisible();
  fireEvent.keyDown(details,{key:"Escape"});
  expect(details).not.toBeVisible();
  expect(screen.getByRole("button",{name:"View details"})).toHaveFocus();
});
it("uses the existing Premier minimum guard for the mobile checkout button", () => {
  mobile(); mount("cs2", "rank");
  fireEvent.change(screen.getByPlaceholderText("e.g. 8200"),{target:{value:"0"}});
  expect(screen.getByRole("button",{name:"Continue to checkout"})).toBeDisabled();
  expect(screen.getByRole("status")).toHaveTextContent("Premier Boost requires a current rating of at least 100");
});
