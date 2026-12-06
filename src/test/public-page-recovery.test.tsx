import {act,cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {MemoryRouter,useLocation} from "react-router-dom";
import {afterEach,beforeEach,expect,it,vi} from "vitest";
const api=vi.hoisted(()=>({team:vi.fn(),reviews:vi.fn()}));
vi.mock("@/integrations/supabase/client",()=>({supabase:{from:()=>({select(){return this;},eq(){return this;},abortSignal:(signal:AbortSignal)=>api.team(signal)}),rpc:(_name:string,args:unknown)=>({abortSignal:(signal:AbortSignal)=>api.reviews(args,signal)})}}));
vi.mock("@/components/sections/PageShell",()=>({PageShell:({children}:{children:React.ReactNode})=><main>{children}</main>}));
import Team from "@/pages/Team";
import CustomerResults from "@/pages/CustomerResults";
import {LocaleProvider} from "@/i18n/LocaleContext";
const member={id:"coach",display_name:"QA Coach",avatar_url:null,bio:"Precision training",languages:["English"],main_games:["valorant"],peak_rank:"Immortal"};
const review={id:"review",rating:5,comment:"QA customer feedback",display_name:"QA player",created_at:"2026-12-01T12:00:00Z",game:"cs2",service:"map"};
function Location(){return <div data-testid="location">{useLocation().search}</div>;}
function mount(kind:"team"|"reviews",path="/results"){return render(<LocaleProvider><MemoryRouter initialEntries={[path]}>{kind==="team"?<Team/>:<CustomerResults/>}<Location/></MemoryRouter></LocaleProvider>);}
beforeEach(()=>{localStorage.clear();vi.clearAllMocks();api.team.mockResolvedValue({data:[member],error:null});api.reviews.mockResolvedValue({data:[review],error:null});});
afterEach(()=>{cleanup();vi.useRealTimers();});
it("keeps the team loading state distinct from a genuinely empty team",async()=>{
 let finish!:(value:unknown)=>void;api.team.mockReturnValue(new Promise(resolve=>{finish=resolve;}));mount("team");
 expect(screen.getByRole("status")).toHaveTextContent("Loading");expect(screen.queryByText(/Team profiles will appear/)).not.toBeInTheDocument();
 await act(async()=>finish({data:[],error:null}));expect(screen.queryByRole("status")).not.toBeInTheDocument();expect(screen.getByText(/Team profiles will appear/)).toBeInTheDocument();
});
it("retries a failed team request without reloading the page",async()=>{
 api.team.mockResolvedValueOnce({data:null,error:{message:"Unavailable"}});mount("team");expect(await screen.findByRole("alert")).toBeInTheDocument();
 fireEvent.click(screen.getByRole("button",{name:"Try again"}));expect(await screen.findByText("QA Coach")).toBeInTheDocument();expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
it("recovers rejected requests when connectivity returns",async()=>{
 api.team.mockRejectedValueOnce(Error("Offline"));mount("team");await screen.findByRole("alert");fireEvent(window,new Event("online"));expect(await screen.findByText("QA Coach")).toBeInTheDocument();
});
it("restores review filters from the URL and keeps them when retrying",async()=>{
 api.reviews.mockResolvedValueOnce({data:null,error:{message:"Unavailable"}});mount("reviews","/results?game=cs2&service=map&chat=open");await screen.findByRole("alert");
 expect(screen.getByRole("combobox",{name:"Your game"})).toHaveValue("cs2");expect(screen.getByRole("combobox",{name:"Service"})).toHaveValue("map");
 fireEvent.click(screen.getByRole("button",{name:"Try again"}));expect(await screen.findByText("QA customer feedback")).toBeInTheDocument();
 expect(api.reviews.mock.calls.every(([args])=>args._game==="cs2"&&args._service==="map")).toBe(true);
 fireEvent.change(screen.getByRole("combobox",{name:"Your game"}),{target:{value:"valorant"}});await waitFor(()=>expect(screen.getByTestId("location")).toHaveTextContent("game=valorant&service=map&chat=open"));
});
it("does not render a late response from a previous review filter",async()=>{
 let finish!:(value:unknown)=>void;api.reviews.mockReturnValueOnce(new Promise(resolve=>{finish=resolve;}));mount("reviews");
 fireEvent.change(screen.getByRole("combobox",{name:"Your game"}),{target:{value:"cs2"}});expect(await screen.findByText("QA customer feedback")).toBeInTheDocument();
 await act(async()=>finish({data:[{...review,id:"old",comment:"Stale filter response"}],error:null}));expect(screen.queryByText("Stale filter response")).not.toBeInTheDocument();
});
it("aborts a stalled request and releases the page for retry",async()=>{
 vi.useFakeTimers();api.team.mockImplementation((signal:AbortSignal)=>new Promise((_resolve,reject)=>signal.addEventListener("abort",()=>reject(Error("Aborted")))));mount("team");
 await act(async()=>{await vi.advanceTimersByTimeAsync(12001);});expect(screen.getByRole("alert")).toBeInTheDocument();expect(screen.queryByRole("status")).not.toBeInTheDocument();
});
