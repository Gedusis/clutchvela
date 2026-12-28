import {render,screen,fireEvent,waitFor,cleanup} from "@testing-library/react";
import {afterEach,beforeEach,expect,it,vi} from "vitest";
const api=vi.hoisted(()=>({load:vi.fn(),sign:vi.fn(),close:vi.fn(),replace:vi.fn()}));
vi.mock("@/hooks/useAuth",()=>({useAuth:()=>({user:{id:'alice'}})}));
vi.mock("@/lib/realtimeSnapshot",()=>({subscribeWithSnapshot:()=>{}}));
vi.mock("@/integrations/supabase/client",()=>({supabase:{from:()=>({select:()=>({eq:()=>({order:api.load})})}),storage:{from:()=>({createSignedUrl:api.sign})},channel:()=>({on(){return this;}}),removeChannel:vi.fn()}}));
import {OrderAttachments} from "@/components/OrderAttachments";
import {LocaleProvider} from "@/i18n/LocaleContext";
beforeEach(()=>{localStorage.clear();vi.clearAllMocks();api.load.mockResolvedValue({data:[{id:'one',filename:'proof.png',storage_path:'private.png'}],error:null});vi.spyOn(window,'open').mockReturnValue({opener:window,close:api.close,location:{replace:api.replace}} as unknown as Window);});
afterEach(()=>{cleanup();vi.restoreAllMocks();});
const mount=()=>render(<LocaleProvider><OrderAttachments orderId="order"/></LocaleProvider>);
it("supports cancelling a selected file before uploading",async()=>{
 const {container}=mount();
 await screen.findByRole("button",{name:/proof.png/});
 const input=container.querySelector("input[type=file]")!;
 fireEvent.change(input,{target:{files:[new File([""],"new-file.pdf",{type:"application/pdf"})]}});
 expect(screen.getByText("new-file.pdf")).toBeVisible();
 fireEvent.click(screen.getByRole("button",{name:"Cancel"}));
 expect(screen.queryByText("new-file.pdf")).toBeNull();
});
it("recovers an unavailable attachment list using the retry control",async()=>{
 api.load.mockRejectedValueOnce(Error('Offline'));mount();
 expect(await screen.findByRole('alert')).toHaveTextContent('Could not load attachments');
 fireEvent.click(screen.getByRole('button',{name:'Try again'}));
 expect(await screen.findByRole('button',{name:/proof.png/})).toBeInTheDocument();expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
it("closes a blank popup on signing failure and opens the file after retry",async()=>{
 api.sign.mockRejectedValueOnce(Error('Offline')).mockResolvedValue({data:{signedUrl:'https://example.invalid/signed-proof'},error:null});mount();
 fireEvent.click(await screen.findByRole('button',{name:/proof.png/}));
 expect(await screen.findByRole('alert')).toHaveTextContent('Could not open this file');expect(api.close).toHaveBeenCalledOnce();
 fireEvent.click(screen.getByRole('button',{name:/proof.png/}));await waitFor(()=>expect(api.replace).toHaveBeenCalledWith('https://example.invalid/signed-proof'));expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
