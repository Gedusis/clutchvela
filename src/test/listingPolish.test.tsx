import {render,screen,fireEvent,cleanup} from "@testing-library/react";
import {it,expect,vi,afterEach} from "vitest";
import {StepTimeline} from "@/components/StepTimeline";
import {Card,Collection,Gallery} from "@/components/AccountListing";
import {blank,parseSkins} from "@/lib/catalog";
vi.mock("@/integrations/supabase/client",()=>({supabase:{}}));
vi.mock("@/i18n/LocaleContext",()=>({useLocale:()=>({t:(k:string)=>k,formatPrice:String})}));
afterEach(cleanup);

it.each([3,4])("sets timeline columns from %i steps",n=>{
 render(<StepTimeline steps={Array.from({length:n},(_,i)=>({title:String(i),body:""}))}/>);
 const list=screen.getByRole("list");
 expect(list.style.getPropertyValue("--step-count")).toBe(String(n));
 expect(list.dataset.steps).toBe(String(n));
 expect(screen.getAllByRole("listitem")).toHaveLength(n);
});
it("omits unavailable facts and does not print dangling separators",()=>{
 const {container}=render(<Card preview item={{...blank(),rank:"Gold 2",level:24}}/>);
 expect(container.textContent).toContain("Gold 2 – market.level 24");
 expect(container.textContent).not.toMatch(/undefined|null|market.region|market.agents_owned|–\s*–/);
});
it("opens the matched skin image and supports keyboard zoom",()=>{
 const images=["Oni Phantom","Gaia"].map((alt,i)=>({alt,storage_path:String(i),sort_order:i,is_cover:!i,local:"local"}));
 const a={...blank(),images,skins:parseSkins("Oni Phantom\nGaia")};
 render(<Gallery images={images}>{show=><Collection item={a} show={show}/>}</Gallery>);
 const preview=screen.getByRole("button",{name:"market.preview"});
 fireEvent.load(preview.querySelector("img")!);
 expect(preview.querySelectorAll("img")).toHaveLength(1);
 const search=screen.getByRole("searchbox");
 fireEvent.change(search,{target:{value:"nothing"}});
 expect(screen.getByText("market.noSkins")).toBeVisible();
 fireEvent.change(search,{target:{value:"gai"}});
 expect(screen.getByText("Gai").tagName).toBe("MARK");
 fireEvent.click(screen.getByText("Gai"));
 expect(screen.getByRole("dialog")).toHaveAccessibleName("Gaia");
 const zoom=screen.getByRole("button",{name:"market.zoom"});
 fireEvent.keyDown(zoom,{key:"+"});
 expect(zoom).toHaveAttribute("aria-pressed","true");
});