import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
vi.mock("@/components/BoostersOnline", () => ({ BoostersOnline: () => null }));
vi.mock("@/components/SavedQuotes", () => ({ SaveQuote: () => null, SavedQuotes: () => null }));
import { PriceCalculator } from "@/components/calculator/PriceCalculator";
import { LocaleProvider } from "@/i18n/LocaleContext";

afterEach(cleanup);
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
