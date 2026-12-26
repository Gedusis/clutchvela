import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
vi.mock("@/components/BoostersOnline", () => ({ BoostersOnline: () => null,useBoostersOnline:()=>null }));
vi.mock("@/components/SavedQuotes", () => ({ SaveQuote: () => null, SavedQuotes: () => null }));
import { PriceCalculator } from "@/components/calculator/PriceCalculator";
import { LocaleProvider } from "@/i18n/LocaleContext";
import {calcBoostPrice,formatEUR} from "@/data/pricing";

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
  fireEvent.click(within(screen.getByRole("radiogroup",{name:"Current rank · Tier"})).getByRole("radio",{name:"Iron"}));
  fireEvent.click(within(screen.getByRole("radiogroup",{name:"Desired rank · Tier"})).getByRole("radio",{name:"Iron"}));
  const disabled = screen.getByTitle("Select a higher rank than your current one");
  expect(disabled).toBeDisabled();
  const hint = document.getElementById(disabled.getAttribute("aria-describedby")!);
  expect(hint).toHaveTextContent("Select a higher rank than your current one");
});
it("confirms rank choices made with the keyboard and keeps the selected quote active",()=>{
  const {container}=mount("valorant","rank");
  const tiers=within(screen.getByRole("radiogroup",{name:"Desired rank · Tier"}));
  fireEvent.keyDown(tiers.getByRole("radio",{name:"Silver"}),{key:"ArrowRight"});
  expect(tiers.getByRole("radio",{name:"Gold"})).toHaveAttribute("aria-checked","true");
  expect(screen.getByRole("button",{name:"Continue to checkout"})).toBeEnabled();
  expect(container.querySelector(".boost-summary-total")).toHaveTextContent("€13.20");
  expect(container.querySelector("#boost-step-goal")).toHaveAttribute("data-complete","true");
  expect(container.querySelector("#boost-step-options")).toHaveAttribute("data-complete","false");
});

it("applies a Valorant quick route using ordinary pricing and preserves Duo", () => {
  const {container}=mount("valorant","rank");
  fireEvent.click(within(screen.getByRole("group",{name:"Boost mode"})).getByRole("button",{name:/Duo/}));
  fireEvent.click(screen.getByRole("button",{name:"Silver I → Platinum I"}));
  const expected=calcBoostPrice({game:"valorant",service:"rank",fromIndex:6,toIndex:12,region:"EU",mode:"duo",addOns:[],priority:false}).total;
  const summary=within(container.querySelector("aside")!);
  expect(summary.getByText(formatEUR(expected),{exact:true})).toBeVisible();
  expect(summary.getByText("6 divisions to climb")).toBeVisible();
});
it("applies CS2 Competitive quick routes with existing rank indices", () => {
  const {container}=mount("cs2","map");
  fireEvent.click(screen.getByRole("button",{name:"Gold Nova I → Master Guardian I"}));
  const summary=within(container.querySelector("aside")!);
  const path=within(container.querySelector(".rank-summary-path")!);
  expect(path.getByText("Gold Nova I",{exact:true})).toBeVisible();
  expect(path.getByText("Master Guardian I",{exact:true})).toBeVisible();
  expect(summary.getByText("4 divisions to climb")).toBeVisible();
});
it("fills both existing Premier rating inputs with a quick route", () => {
  mount("cs2","rank");
  fireEvent.click(screen.getByRole("button",{name:"10,000 → 15,000"}));
  expect(screen.getByPlaceholderText("e.g. 8200")).toHaveValue("10000");
  expect(screen.getByPlaceholderText("e.g. 18500")).toHaveValue("15000");
  expect(screen.getByText("5,000 CS Rating to climb")).toBeVisible();
});
it.each(["valorant","cs2"])("does not let a priority fee make an invalid %s range purchasable",game=>{
  const {container}=mount(game,"rank");
  fireEvent.click(screen.getByRole("switch",{name:"Priority order"}));
  if(game==="valorant")fireEvent.click(within(screen.getByRole("radiogroup",{name:"Current rank · Tier"})).getByRole("radio",{name:"Radiant"}));
  else {const input=screen.getByPlaceholderText("e.g. 8200");fireEvent.change(input,{target:{value:"40000"}});fireEvent.blur(input);}
  expect(screen.getByRole("button",{name:"Continue to checkout"})).toBeDisabled();
  expect(within(container.querySelector("aside")!).getByText(game==="cs2"?"Enter a rating of 39,999 or less.":"Choose a higher target within the available rank or rating range.")).toBeVisible();
});

function mobile() {
  vi.stubGlobal("matchMedia", vi.fn((media: string) => ({ matches:media === "(max-width:1023px)", media, addEventListener:vi.fn(), removeEventListener:vi.fn() })));
}
it("keeps the mobile total in sync and lets users inspect and dismiss details", async () => {
  mobile(); mount("valorant", "rank");
  const bar=document.querySelector(".product-mobile-bar")!;
  const before=bar.querySelector("strong")!.textContent;
  expect(screen.queryByRole("dialog",{name:"Order summary"})).not.toBeInTheDocument();
  fireEvent.click(within(screen.getByRole("group",{name:"Boost mode"})).getByRole("button",{name:/Duo/}));
  const after=bar.querySelector("strong")!.textContent;
  expect(after).not.toBe(before);
  fireEvent.click(screen.getByRole("button",{name:"View details"}));
  const details=screen.getByRole("dialog",{name:"Order summary"});
  expect(within(details).getByText(after!,{exact:true})).toBeVisible();
  expect(within(details).getByRole("button",{name:"Close"})).toHaveFocus();
  fireEvent.keyDown(details,{key:"Escape"});
  await waitFor(()=>expect(screen.getByRole("button",{name:"View details"})).toHaveFocus());
});
it("keeps the compact total, bundle switch and checkout in sync when details open", async () => {
  mobile();
  render(<LocaleProvider><MemoryRouter initialEntries={["/configure?game=valorant&service=rank&from=0&to=6&region=EU&mode=solo"]}>
    <PriceCalculator />
  </MemoryRouter></LocaleProvider>);
  const bar = within(document.querySelector<HTMLElement>(".product-mobile-bar")!);
  const details = bar.getByRole("button", { name: "View details" });
  expect(details).toHaveTextContent(formatEUR(13.70));
  fireEvent.click(bar.getByRole("button", { name: /Use bundle.*11\.00.*Save.*2\.70/ }));
  expect(details).toHaveTextContent(formatEUR(11));
  expect(bar.getByRole("button", { name: /Checkout.*11\.00/ })).toBeEnabled();
  fireEvent.click(details);
  const summary = screen.getByRole("dialog", { name: "Order summary" });
  fireEvent.click(within(summary).getByRole("button", { name: /Use custom price.*13\.70/ }));
  expect(within(summary).getByRole("button",{name:"Continue to checkout"})).toBeEnabled();
  fireEvent.keyDown(summary, { key: "Escape" });
  await waitFor(()=>expect(details).toHaveFocus());
  expect(details).toHaveTextContent(formatEUR(13.70));
});
it("uses the existing Premier minimum guard for the mobile checkout button", () => {
  mobile(); mount("cs2", "rank");
  fireEvent.change(screen.getByPlaceholderText("e.g. 8200"),{target:{value:"0"}});
  expect(screen.getByRole("button",{name:"Continue to checkout"})).toBeDisabled();
  expect(screen.getByRole("status")).toHaveTextContent("Premier Boost requires a current rating of at least 100");
});
it('confirms explicit choices and clears later progress after a game change',()=>{
 const {container}=mount('valorant','rank');
 fireEvent.click(screen.getByRole("button",{name:/Change game or service/}));
 const state=(id:string)=>container.querySelector(`#boost-step-${id}`)?.getAttribute('data-complete');
 expect(state('game')).toBe('false');
 fireEvent.focus(screen.getByRole('button',{name:'Counter-Strike 2'}));
 expect(state('game')).toBe('false');
 fireEvent.click(screen.getByRole('button',{name:'Counter-Strike 2'}));
 expect(state('game')).toBe('true');
 fireEvent.click(screen.getByRole('button',{name:'Premier Boost'}));
 expect(state('service')).toBe('true');
 fireEvent.click(screen.getByRole('button',{name:'5,000 → 10,000'}));
 expect(state('goal')).toBe('true');
 fireEvent.click(screen.getByRole('button',{name:'Valorant'}));
 expect(state('game')).toBe('true');expect(state('service')).toBe('false');expect(state('goal')).toBe('false');
});

it('opens the rank journey with an accessible accordion trigger',()=>{mount('valorant','rank');const trigger=screen.getByRole('button',{name:'Your rank journey'});expect(trigger).toHaveAttribute('aria-expanded','false');fireEvent.click(trigger);expect(trigger).toHaveAttribute('aria-expanded','true');fireEvent.click(trigger);expect(trigger).toHaveAttribute('aria-expanded','false');});

it.each([["valorant","rank","€3.30"],["cs2","map","€3.60"],["cs2","wingman","€4.50"]])("matches the advertised single-step %s %s amount", (game,service,amount)=>{
  const {container}=mount(game,service);
  expect(container.querySelector(".boost-intro")).toHaveTextContent(amount);
  expect(container.querySelector(".boost-summary-total")).toHaveTextContent(amount);
  fireEvent.click(screen.getByRole("button",{name:"Use this goal"}));
  expect(screen.getByRole("button",{name:"Continue to checkout"})).toBeEnabled();
});

it("shows a real minimum Premier example and requires a goal before checkout",()=>{
  const {container}=mount("cs2","rank");
  const summary=within(container.querySelector("aside")!);
  expect(summary.getByText("€3.00")).toBeVisible();
  expect(summary.getByRole("button",{name:"Set ratings"})).toBeEnabled();
  expect(summary.queryByRole("button",{name:"Continue to checkout"})).toBeNull();
  fireEvent.click(screen.getByRole("button",{name:"Use this goal"}));
  expect(summary.getByRole("button",{name:"Continue to checkout"})).toBeEnabled();
});
it("never displays a calculated fallback price for an invalid Premier range",()=>{
  const {container}=mount("cs2","rank");
  fireEvent.change(screen.getByPlaceholderText("e.g. 8200"),{target:{value:"5000"}});
  fireEvent.change(screen.getByPlaceholderText("e.g. 18500"),{target:{value:"4900"}});
  const summary=container.querySelector("aside")!;
  expect(summary).not.toHaveTextContent("€");
  expect(within(summary).getByRole("button",{name:"Continue to checkout"})).toBeDisabled();
  fireEvent.change(screen.getByPlaceholderText("e.g. 18500"),{target:{value:"10000"}});
  expect(summary).toHaveTextContent("€");
  expect(within(summary).getByRole("button",{name:"Continue to checkout"})).toBeEnabled();
});

it("asks for confirmation of an automatic promotion and leaves options unreviewed",()=>{
  const {container}=mount("valorant","rank");
  fireEvent.click(within(screen.getByRole("radiogroup",{name:"Current rank · Tier"})).getByRole("radio",{name:"Gold"}));
  expect(screen.getByText(/adjusted to Gold II/)).toBeVisible();
  expect(container.querySelector("#boost-step-options")).toHaveAttribute("data-complete","false");
  expect(screen.queryByRole("button",{name:"Continue to checkout"})).toBeNull();
  fireEvent.click(within(container.querySelector("aside")!).getByRole("button",{name:"Use this goal"}));
  expect(screen.getByRole("button",{name:"Continue to checkout"})).toBeEnabled();
});

it("keeps keyboard focus on the review action when confirming the example",()=>{
  mobile();mount("cs2","rank");
  const button=screen.getByRole("button",{name:"Use this goal"});
  button.focus();
  fireEvent.click(button);
  expect(button).toHaveFocus();
  expect(button).toHaveAccessibleName("Order summary");
  fireEvent.click(button);
  expect(screen.getByRole("dialog",{name:"Order summary"})).toBeVisible();
});

it("puts the price guard at both Premier fields without rejecting the range itself",()=>{
  mount("cs2","rank");
  const start=screen.getByPlaceholderText("e.g. 8200"),goal=screen.getByPlaceholderText("e.g. 18500");
  fireEvent.change(start,{target:{value:"10000"}});
  fireEvent.change(goal,{target:{value:"10200"}});
  for(const field of [start,goal]){
    expect(field).toHaveAttribute("aria-invalid","false");
    expect(field).toHaveAccessibleDescription(/€3.00/);
  }
  expect(screen.getByRole("button",{name:"Continue to checkout"})).toBeDisabled();
});

it("explains the Premier ceiling without asking for an even higher rating",()=>{
  mount("cs2","rank");
  const goal=screen.getByPlaceholderText("e.g. 18500");
  fireEvent.change(goal,{target:{value:"41000"}});
  expect(goal).toHaveAttribute("aria-invalid","true");
  expect(document.getElementById("premier-validation")).toHaveTextContent("Enter a rating of 40,000 or less.");
  expect(screen.getByRole("button",{name:"Continue to checkout"})).toBeDisabled();
});
