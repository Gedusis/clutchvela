import {cleanup,fireEvent,render,screen,act,within} from "@testing-library/react";
import {MemoryRouter} from "react-router-dom";
import {Catalog} from "@/pages/Accounts";
import {afterEach,expect,it,vi} from "vitest";
import {Card,Collection,FinalOffer,Stats} from "@/components/AccountListing";
import {blank,isDemo,packMedia,unpackMedia,type Listing} from "@/lib/catalog";
import {publishable} from "@/lib/accountFacts";

vi.mock("@/components/sections/Header",()=>({Header:()=>null}));
vi.mock("@/components/sections/Footer",()=>({Footer:()=>null}));
vi.mock("@/integrations/supabase/client",()=>({supabase:{}}));
vi.mock("@/i18n/LocaleContext",()=>({useLocale:()=>({t:(k:string,v?:{skin?:string})=>v?.skin??k,formatPrice:String})}));
afterEach(()=>{cleanup();vi.unstubAllGlobals()});
const photo={alt:"Oni",storage_path:"cover",is_cover:true,sort_order:0,local:"local"};
const item:Listing={...blank(),slug:"regular",rank:"Gold",region:"EU",price_cents:1000,level:42,status:"available",
 images:[photo],skins:Array.from({length:13},(_,i)=>({name:i?"Skin "+i:"Oni",weapon:"Phantom",tier:i===12?"ultra":i?"select":"exclusive",collection:"",is_featured:false}))};
it("sorts, limits and searches the grid, with a fallback and a focus crop",()=>{
 const show=vi.fn();
 const {container}=render(<Collection show={show} item={{...item,skins:item.skins.map((s,i)=>i?s:{...s,focus:{path:"cover",x:60,y:40}})}}/>);
 const cards=()=>container.querySelectorAll(".mk-skin");
 expect(cards()).toHaveLength(12);
 expect(cards()[0]).toHaveAccessibleName("Oni");
 expect(cards()[0].querySelector(".mk-art")).toHaveStyle("--crop: 60% 40%; --focus-x: 60%");
 expect(cards()[1]).toHaveAttribute("data-tier","ultra");
 expect(cards()[1].querySelector(".mk-art")).toHaveTextContent("Phantom");
 fireEvent.click(cards()[0]);expect(show).toHaveBeenCalledWith(0);
 fireEvent.click(screen.getByText("market.moreSkins"));expect(cards()).toHaveLength(13);
 fireEvent.change(screen.getByRole("searchbox"),{target:{value:"oni"}});
 expect(cards()).toHaveLength(1);
 expect(container.querySelector("mark")).toHaveTextContent("Oni");
});
it("uses the linked photo when no custom crop or upload exists",()=>{
 const sheriff={...item.skins[0],name:"Singularity Sheriff",weapon:"Sheriff"};
 const {container}=render(<Collection item={{...item,skins:[sheriff],images:[{...photo,alt:sheriff.name}]}} show={vi.fn()}/>);
 expect(container.querySelector(".mk-art img")).toHaveAttribute("alt",sheriff.name);
 expect(container.querySelector(".mk-art")).toHaveAttribute("data-crop","false");
});
it("round-trips optional media without adding thumbnails to the gallery",()=>{
 const thumbnail={...photo,is_cover:false,storage_path:"thumb"};
 const data=packMedia({...item,skins:[{...item.skins[0],thumbnail,focus:{path:"cover",x:0,y:90}}]});
 const result=unpackMedia({...item,...data});
 expect(result.images).toEqual([photo]);
 expect(result.skins[0]).toMatchObject({thumbnail,focus:{x:0,y:90}});
 const {container}=render(<Collection item={result} show={vi.fn()}/>);
 expect(container.querySelector(".mk-art img")).toBeTruthy();
 expect(screen.queryByText("market.weapon")).toBeNull();
});
it("keeps the catalog heading in place while replacing the skeleton with listings",()=>{
 vi.stubGlobal("ResizeObserver",class{observe(){} unobserve(){} disconnect(){}});
 const catalog=(loading:boolean)=><MemoryRouter><Catalog loading={loading} items={loading?undefined:[item]}/></MemoryRouter>;
 const view=render(catalog(true));
 const title=screen.getByRole("heading",{level:1});
 expect(view.container.querySelector(".mk-browse")).toHaveAttribute("aria-busy","true");
 expect(screen.queryByText("market.empty")).toBeNull();
 view.rerender(catalog(false));
 expect(screen.getByRole("heading",{level:1})).toBe(title);
 expect(view.container.querySelector(".mk-card")).toBeInTheDocument();
 expect(view.container.querySelector(".mk-skeleton")).toBeNull();
});
it("filters by region, supports keyboard price changes and keeps the selected sort on reset",()=>{
 vi.stubGlobal("ResizeObserver",class{observe(){} unobserve(){} disconnect(){}});
 const second={...item,region:"NA",slug:"second",price_cents:2000};
 const {container}=render(<MemoryRouter initialEntries={["/accounts?sort=high"]}><Catalog items={[item,second]}/></MemoryRouter>);
 const first=()=>container.querySelector(".mk-card>a")?.getAttribute("href");
 expect(first()).toBe("/accounts/second");
 fireEvent.click(screen.getByRole("radio",{name:"EU"}));
 expect(first()).toBe("/accounts/regular");
 const max=screen.getByRole("slider",{name:"market.price · market.max"});
 fireEvent.focus(max);
 fireEvent.keyDown(max,{key:"ArrowLeft"});
 expect(max).toHaveAttribute("aria-valuenow","1999");
 expect(screen.getByRole("slider",{name:"market.price · market.min"})).toHaveAttribute("aria-valuenow","0");
 fireEvent.click(within(screen.getByRole("complementary")).getByRole("button",{name:"market.reset"}));
 expect(max).toHaveAttribute("aria-valuenow","2000");
 expect(first()).toBe("/accounts/second");
});
it("shows rank and known facts once, without an arbitrary featured skin list",()=>{
 const listing={...item,vp_balance:130,rp_balance:830,skins:item.skins.map(s=>({...s,is_featured:true}))};
 const {container}=render(<MemoryRouter><Card item={listing}/></MemoryRouter>);
 const link=screen.getByRole("link");
 expect(link).toHaveAttribute("href","/accounts/regular");
 expect(link).toHaveTextContent("market.viewAccount");
 expect(screen.getAllByText("Gold")).toHaveLength(1);
 expect(screen.getByRole("heading",{name:"Gold – market.level 42 – EU"})).toBeInTheDocument();
 expect(screen.getByText("42")).toBeVisible();
 expect(screen.getByText("EU")).toBeVisible();
 expect(screen.getByText("830")).toBeVisible();
 expect(screen.queryByText("market.skins_count")).toBeNull();
 expect(screen.queryByText("Oni")).toBeNull();
 expect(container.querySelector(".mk-tags")).toBeNull();
 expect(screen.getByRole("button",{name:"market.preview"})).toHaveTextContent("1");
});
it("names the two currencies on the detail page and preserves real inventory totals",()=>{
 const {container}=render(<Stats full item={{...item,vp_balance:0,rp_balance:830,skins_count:61}}/>);
 expect(container.querySelector('[data-fact="vp_balance"]')).toHaveTextContent("market.valorantPoints0");
 expect(container.querySelector('[data-fact="rp_balance"]')).toHaveTextContent("market.radianite830");
 expect(container.querySelector('[data-fact="skins_count"]')).toHaveTextContent("61");
});
it("omits missing tiles and keeps RR in the same grid cell",()=>{
 const {container}=render(<Stats full item={{...item,last_act_rank:"Immortal 1 (9 RR)",peak_rank:"Immortal 2",peak_rr:110}}/>);
 expect(container.querySelectorAll(".mk-tiles>div")).toHaveLength(5);
 expect(screen.getByText("9 RR").parentElement).toHaveTextContent("Immortal 1");
 expect(container.querySelector(".mk-tiles>div:last-child")).toHaveTextContent("110 RR");
});
it("hides the final offer only while the buy box intersects",()=>{
 let notify:(entries:{isIntersecting:boolean}[])=>void;
 vi.stubGlobal("IntersectionObserver",class {
  constructor(cb:typeof notify){notify=cb}
  observe(){} disconnect(){}
 });
 const {container}=render(<MemoryRouter><main><div className="mk-layout"><aside className="mk-box"/></div><FinalOffer item={item}/></main></MemoryRouter>);
 for(const visible of [true,false]){
  act(()=>notify([{isIntersecting:visible}]));
  expect(container.querySelector(".mk-end")?.hasAttribute("hidden")).toBe(visible);
 }
});
it("blocks flagged or prefixed demos and labels admin previews",()=>{
 expect(publishable(item,["cover"])).toBe(true);
 for(const demo of [{...item,demo:true},{...item,slug:"demo-test"}]){
  expect(isDemo(demo)).toBe(true);
  expect(publishable(demo,["cover"])).toBe(false);
 }
 render(<Card item={{...item,demo:true}} preview/>);
 expect(screen.getByText("market.demo")).toHaveClass("mk-ribbon");
});
