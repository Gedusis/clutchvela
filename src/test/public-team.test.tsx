import {cleanup,fireEvent,render,screen,within} from "@testing-library/react";
import {MemoryRouter,Routes,Route} from "react-router-dom";
import {beforeEach,afterEach,expect,vi,it} from "vitest";
import Team from "@/pages/Team";
import BoosterProfile from "@/pages/BoosterProfile";
import {LocaleProvider} from "@/i18n/LocaleContext";

const api=vi.hoisted(()=>({members:vi.fn(),stats:vi.fn(),summary:vi.fn()}));
vi.mock("@/components/sections/PageShell",()=>({
  PageShell:({children,title,heroActions}:{children:React.ReactNode;title:string;heroActions?:React.ReactNode})=>
    <main><h1>{title}</h1>{heroActions}{children}</main>,
}));
vi.mock("@/integrations/supabase/client",()=>({supabase:{
  from:()=>({
    select(){return this;},eq(){return this;},order(){return this;},
    abortSignal:()=>api.members(),
    maybeSingle:async()=>({data:(await api.members()).data[0]}),
  }),
  rpc:(name:string,args:unknown)=>name==="published_booster_reviews"?Promise.resolve({data:[{id:"r",rating:5,comment:"Fast and clear",created_at:"2026-01-01"}]}):name==="public_team_cards"?
    {abortSignal:()=>api.stats(args)}:api.summary(),
}}));

const player={id:"793fceab-0fa3-49de-9ec3-d37a1924641b",user_id:"test",display_name:"dagestan aim f#splsh",
  languages:["EN"],main_games:["valorant"],peak_rank:"Old rank text",is_verified:true};
const record={profile_id:player.id,regions:["NA"],completed:3,rating:5,review_count:1};
function mount(){
  render(<LocaleProvider><MemoryRouter initialEntries={["/team"]}><Routes>
    <Route path="/team" element={<Team/>}/><Route path="/boosters/:id" element={<BoosterProfile/>}/>
  </Routes></MemoryRouter></LocaleProvider>);
}
beforeEach(()=>{
  localStorage.clear();vi.clearAllMocks();
  api.members.mockResolvedValue({data:[player]});
  api.stats.mockResolvedValue({data:[record]});
  api.summary.mockResolvedValue({data:[{completed:3,review_count:1,rating:5}]});
});
afterEach(cleanup);

it("shows distinct server flags for both approved regions on the roster and profile",async()=>{
  api.stats.mockResolvedValue({data:[{...record,regions:["EU","NA"]}]});
  mount();
  async function checkFlags(){
    const europe=await screen.findByText("Europe");
    const america=screen.getByText("North America");
    expect(europe.parentElement?.querySelector("svg[data-region='EU']")?.querySelectorAll("path")).toHaveLength(12);
    expect(america.parentElement?.querySelector("svg[data-region='NA']")?.querySelectorAll("g path")).toHaveLength(50);
    expect(screen.getByText("EU")).toBeVisible();
    expect(screen.getByText("NA")).toBeVisible();
  }
  await checkFlags();
  fireEvent.click(screen.getByRole("link",{name:"View profile"}));
  await screen.findByText(/Fast and clear/);
  await checkFlags();
});

it("distinguishes career boosts from completed website orders and links both staff and evidence",async()=>{
  mount();
  expect(await screen.findByText("North America")).toBeVisible();
  expect(screen.getByText("700+")).toBeVisible();
  expect(screen.getByText("3")).toBeVisible();
  expect(screen.getByText("1 verified review")).toBeVisible();
  expect(screen.getByText("Radiant")).toBeVisible();
  expect(screen.queryByText("Old rank text")).toBeNull();
  expect(screen.getByRole("link",{name:/Tracker.gg/})).toHaveAttribute("href",
    "https://tracker.gg/valorant/profile/riot/dagestan%20aim%20f%23splsh/overview?platform=pc&playlist=competitive&season=d816f426-48ea-f052-117f-9697a155b319");
  for (const name of ["Gedusis","Dobis"]) expect(screen.getByText(name)).toBeVisible();
  expect(screen.getByRole("link",{name:"Contact support"})).toHaveAttribute("href","/contact");
  fireEvent.click(screen.getByRole("button",{name:/Rank history/}));
  const dialog=await screen.findByRole("dialog");
  expect(within(dialog).getByRole("img")).toHaveAttribute("src",expect.stringContaining("rank-history"));
  fireEvent.keyDown(dialog,{key:"Escape"});
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("keeps the profile, server and reviews in sync when navigating from the roster",async()=>{
  mount();
  fireEvent.click(await screen.findByRole("link",{name:"View profile"}));
  expect(await screen.findByText(/Fast and clear/)).toBeVisible();
  expect(await screen.findByText("North America")).toBeVisible();
  expect(api.stats).toHaveBeenCalledWith({_profile:player.id});
  expect(screen.getByText("700+")).toBeVisible();
  expect(screen.getByRole("link",{name:"Back to team"})).toHaveAttribute("href","/team");
});

it("never assigns the featured record to a different profile with a matching name",async()=>{
  api.members.mockResolvedValue({data:[{...player,id:"other",peak_rank:"Immortal"}]});
  api.stats.mockResolvedValue({data:[{profile_id:"other",regions:["EU"],completed:0}]});
  mount();
  expect(await screen.findByText("Europe")).toBeVisible();
  expect(screen.getByText("0")).toBeVisible();
  expect(screen.getByText("No reviews yet.")).toBeVisible();
  expect(screen.getByText("Immortal")).toBeVisible();
  expect(screen.queryByText("700+")).toBeNull();
  expect(screen.queryByRole("link",{name:/Tracker.gg/})).toBeNull();
  expect(screen.queryByRole("button",{name:/Rank history/})).toBeNull();
});

it("keeps support visible and retries unavailable stats without inventing a region or zero orders",async()=>{
  api.stats.mockResolvedValueOnce({data:null,error:{message:"offline"}});
  mount();
  const panel=await screen.findByRole("alert");
  expect(screen.getByText("Gedusis")).toBeVisible();
  expect(screen.queryByText("0")).toBeNull();
  expect(screen.queryByText("North America")).toBeNull();
  expect(document.querySelector("svg[data-region]")).toBeNull();
  fireEvent.click(within(panel).getByRole("button"));
  expect(await screen.findByText("North America")).toBeVisible();
});
