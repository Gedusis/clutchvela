import {cleanup,fireEvent,render,screen} from "@testing-library/react";
import {MemoryRouter} from "react-router-dom";
import {afterEach,expect,it,vi} from "vitest";
import {LocaleProvider} from "@/i18n/LocaleContext";
import Leveling from "@/pages/Leveling";

vi.mock("@/components/sections/Header",()=>({Header:()=>null}));
vi.mock("@/components/sections/Footer",()=>({Footer:()=>null}));
afterEach(()=>{
 cleanup();
 vi.unstubAllGlobals();
});

function renderLeveling(query:string){
 // The level slider measures its thumbs, but jsdom has no layout observer.
 vi.stubGlobal("ResizeObserver",class {observe=vi.fn();unobserve=vi.fn();disconnect=vi.fn()});
 render(<LocaleProvider><MemoryRouter initialEntries={["/account-leveling?"+query]}><Leveling/></MemoryRouter></LocaleProvider>);
 const checkout=screen.getByRole("link",{name:"Continue to checkout"});
 return ()=>new URL((checkout as HTMLAnchorElement).href).searchParams;
}

it("keeps each leveling extra independently selectable through native checkboxes",()=>{
 const order=renderLeveling("game=valorant");
 const priority=screen.getByRole("checkbox",{name:/Priority/});
 expect(screen.getAllByRole("checkbox")).toHaveLength(3);
 fireEvent.click(screen.getByText("Specific agent"));
 fireEvent.click(screen.getByText("Live stream"));
 priority.focus();
 expect(priority).toHaveFocus();
 fireEvent.click(priority);
 expect(priority).toBeChecked();
 expect(order().get("priority")).toBe("1");
 expect(order().get("addons")).toBe("specific-agent,stream");
 fireEvent.click(screen.getByRole("checkbox",{name:/Specific agent/}));
 expect(order().get("addons")).toBe("stream");
 expect(priority).toBeChecked();
});

it("restores CS2 extras without offering or charging for a Valorant agent",()=>{
 const order=renderLeveling("game=cs2&addons=specific-agent,stream&priority=1");
 expect(screen.queryByRole("checkbox",{name:/Specific agent/})).not.toBeInTheDocument();
 expect(screen.getByRole("checkbox",{name:/Live stream/})).toBeChecked();
 expect(screen.getByRole("checkbox",{name:/Priority/})).toBeChecked();
 expect(order().get("addons")).toBe("stream");
});

it("changes only the chosen level, even when the endpoints are adjacent",()=>{
 const order=renderLeveling("game=valorant&from=1&to=2");
 const [start,end]=screen.getAllByRole("slider");
 expect(start.closest(".lv-slider")).not.toContainElement(end);
 fireEvent.keyDown(start,{key:"ArrowRight"});
 expect(order().get("to")).toBe("2");
 fireEvent.keyDown(end,{key:"ArrowRight"});
 expect(order().get("from")).toBe("1");
 expect(order().get("to")).toBe("3");
});

it("restores the selected levels, access method and extras from the last valid address",()=>{
 const initial=location.href;
 history.replaceState(null,"","/account-leveling?game=cs2&from=1&to=2");
 try {
  const checkout=renderLeveling(location.search.slice(1));
  fireEvent.click(screen.getByText("+20"));
  fireEvent.click(screen.getByText(/Self-play/));
  fireEvent.click(screen.getByText("Priority"));
  fireEvent.click(screen.getByText("Live stream"));
  const valid=checkout().toString();
  expect(location.search).toBe("?"+valid);
  fireEvent.change(screen.getAllByRole("spinbutton")[1],{target:{value:""}});
  expect(location.search).toBe("?"+valid);
  cleanup();
  const restored=renderLeveling(location.search.slice(1));
  expect(restored().toString()).toBe(valid);
  expect(restored().get("mode")).toBe("duo");
  expect(restored().get("to")).toBe("21");
 } finally {history.replaceState(null,"",initial)}
});
