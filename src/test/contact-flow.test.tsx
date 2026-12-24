import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const api=vi.hoisted(()=>({rpc:vi.fn(),user:{id:"alice",is_anonymous:false} as {id:string;is_anonymous:boolean}|null}));
vi.mock("@/integrations/supabase/client",()=>({supabase:{rpc:api.rpc}}));
vi.mock("@/hooks/useAuth",()=>({useAuth:()=>({user:api.user})}));
vi.mock("@/components/sections/PageShell",()=>({PageShell:({children,title}:{children:React.ReactNode;title:string})=><main><h1>{title}</h1>{children}</main>}));
vi.mock("sonner",()=>({toast:{success:vi.fn(),error:vi.fn()}}));
import {LocaleProvider} from "@/i18n/LocaleContext";
import Contact from "@/pages/Contact";
const mount=(extra='')=>render(<LocaleProvider><MemoryRouter initialEntries={['/request?game=Valorant&topic=Online+coaching'+extra]}><Contact/></MemoryRouter></LocaleProvider>);
beforeEach(()=>{vi.clearAllMocks();sessionStorage.clear();localStorage.clear();api.user={id:"alice",is_anonymous:false};});
afterEach(cleanup);
function fill(){fireEvent.change(screen.getByLabelText("Your name"),{target:{value:"Alice"}});fireEvent.change(screen.getByLabelText("Email"),{target:{value:"alice@example.com"}});fireEvent.change(screen.getByLabelText("Message"),{target:{value:"Improve my first shot control"}});}
it("keeps the draft after reload and separates it from another account",()=>{
 const first=mount();fill();first.unmount();
 api.user={id:"bob",is_anonymous:false};const second=mount();expect(screen.getByLabelText("Message")).toHaveValue("");second.unmount();
 api.user={id:"alice",is_anonymous:false};mount();expect(screen.getByLabelText("Message")).toHaveValue("Improve my first shot control");
});
it('does not replace an edited or deliberately emptied assistant draft after reload',()=>{
 sessionStorage.setItem('cv-assistant-handoff','Original assistant conversation');const first=mount('&source=assistant');expect(screen.getByLabelText('Message')).toHaveValue('Original assistant conversation');fireEvent.change(screen.getByLabelText('Message'),{target:{value:'My edited request'}});first.unmount();const second=mount('&source=assistant');expect(screen.getByLabelText('Message')).toHaveValue('My edited request');fireEvent.change(screen.getByLabelText('Message'),{target:{value:''}});second.unmount();mount('&source=assistant');expect(screen.getByLabelText('Message')).toHaveValue('');
});
it("shows a persistent ticket receipt and links signed-in requests to the account",async()=>{
 const id=crypto.randomUUID();api.rpc.mockResolvedValue({data:id,error:null});
 const view=mount();fill();fireEvent.click(screen.getByRole("button",{name:"Request a personal quote"}));
 expect(await screen.findByRole("heading",{name:"Your request is saved"})).toBeInTheDocument();
 expect(screen.getByLabelText("Ticket reference")).toHaveValue(id);
 expect(screen.getByRole("link",{name:"View my tickets"})).toHaveAttribute("href","/dashboard#support-tickets");
 view.unmount();mount();expect(screen.getByLabelText("Ticket reference")).toHaveValue(id);
 fireEvent.click(screen.getByRole("button",{name:"Send another request"}));expect(screen.getByLabelText("Message")).toHaveValue("");
});
it("retains the request and releases the submit button after a network failure",async()=>{
 api.rpc.mockRejectedValue(Error("couldn’t confirm delivery"));mount();fill();fireEvent.click(screen.getByRole("button",{name:"Request a personal quote"}));
 expect(await screen.findByRole("alert")).toHaveTextContent("couldn’t confirm delivery");
 expect(screen.getByRole("button",{name:"Request a personal quote"})).toBeEnabled();expect(screen.getByLabelText("Message")).toHaveValue("Improve my first shot control");
});
it("blocks duplicate submissions while the first request is pending",async()=>{
 let finish:(value:unknown)=>void=()=>{};api.rpc.mockReturnValue(new Promise(resolve=>{finish=resolve}));mount();fill();const form=screen.getByRole("button",{name:"Request a personal quote"}).closest("form")!;
 fireEvent.submit(form);fireEvent.submit(form);expect(api.rpc).toHaveBeenCalledTimes(1);finish({data:crypto.randomUUID(),error:null});await waitFor(()=>expect(screen.getByRole("heading",{name:"Your request is saved"})).toBeInTheDocument());
});

it("prefills a leveling request without submitting or replacing a different goal draft",()=>{
 const open=(to:number)=>render(<LocaleProvider><MemoryRouter initialEntries={["/request?game=cs2&source=leveling&topic=Account+leveling&from=3&to="+to]}><Contact/></MemoryRouter></LocaleProvider>);
 open(12);
 const msg=screen.getByLabelText("Message") as HTMLTextAreaElement;
 expect(msg.value).toMatch(/Current level .*3\nTarget level .*12/);
 fireEvent.change(msg,{target:{value:"Private timing preference"}});
 cleanup();open(20);
 expect((screen.getByLabelText("Message") as HTMLTextAreaElement).value).toContain("20");
 cleanup();open(12);
 expect(screen.getByLabelText("Message")).toHaveValue("Private timing preference");
 expect(api.rpc).not.toHaveBeenCalled();
});
