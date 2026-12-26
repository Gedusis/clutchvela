import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {MemoryRouter} from "react-router-dom";
import {afterEach,beforeEach,expect,it,vi} from "vitest";
import {AccountAdmin} from "@/components/AccountAdmin";
import {LocaleProvider} from "@/i18n/LocaleContext";
import {blank,type Listing} from "@/lib/catalog";

const api=vi.hoisted(()=>({read:vi.fn(),write:vi.fn()}));
vi.mock("@/integrations/supabase/client",()=>({
 supabase:{from:()=>({select:()=>({order:()=>({abortSignal:api.read})})}),rpc:api.write}
}));

const listing:Listing={...blank(),id:"first",title:"EU Gold",slug:"eu-gold",rank:"Gold",region:"EU",level:42,
 price_cents:30000,updated_at:"2026-01-01T10:00:00Z"};
const updated={...listing,price_cents:15000,updated_at:"2026-01-02T10:00:00Z"};
const result=(row:Listing)=>({data:[row],error:null});
beforeEach(()=>{
 localStorage.clear();
 api.read.mockReset();
 api.write.mockReset().mockResolvedValue({error:null});
});
afterEach(cleanup);

async function edit(row=listing){
 api.read.mockResolvedValueOnce(result(row));
 render(<LocaleProvider><MemoryRouter><AccountAdmin/></MemoryRouter></LocaleProvider>);
 const button=await screen.findByRole("button",{name:"Edit EU Gold"});
 expect(screen.getByText("€300.00")).toBeVisible();
 fireEvent.click(button);
 const price=screen.getByRole("spinbutton",{name:"Price (EUR)"});
 expect(screen.getByRole("button",{name:"Save listing"})).toBeDisabled();
 fireEvent.change(price,{target:{value:"150"}});
 expect(screen.getByRole("status")).toHaveTextContent("Unsaved changes");
 return screen.getByRole("button",{name:"Save listing"});
}

it("shows the price change, locks the form during the write and confirms only after a fresh read",async()=>{
 const submit=await edit();
 let written!:(value:unknown)=>void,checked!:(value:unknown)=>void;
 api.write.mockImplementationOnce(()=>new Promise(resolve=>{written=resolve}));
 api.read.mockImplementationOnce(()=>new Promise(resolve=>{checked=resolve}));
 fireEvent.click(submit);
 expect(screen.getByRole("status")).toHaveTextContent("Saving listing");
 expect(screen.getByRole("spinbutton",{name:"Price (EUR)"})).toBeDisabled();
 fireEvent.click(submit);
 expect(api.write).toHaveBeenCalledTimes(1);
 expect(api.write).toHaveBeenCalledWith("save_account_listing",{payload:expect.objectContaining({price_cents:15000,currency:"eur",updated_at:listing.updated_at})});
 written({error:null});
 await waitFor(()=>expect(screen.getByRole("status")).toHaveTextContent("Checking listing"));
 expect(screen.queryByText("Listing saved")).toBeNull();
 checked(result(updated));
 await screen.findByText("Listing saved");
 const status=screen.getByRole("status");
 expect(status).toHaveTextContent("€300.00");
 expect(status).toHaveTextContent("€150.00");
 fireEvent.click(screen.getByRole("button",{name:"Done"}));
 expect(screen.getByText("€150.00")).toBeVisible();
 expect(screen.queryByText("€300.00")).toBeNull();
});

it("checks again without submitting twice after a read failure and uses the refreshed version on the next save",async()=>{
 const submit=await edit();
 api.read.mockRejectedValueOnce(Error("offline")).mockResolvedValueOnce(result(updated));
 fireEvent.click(submit);
 fireEvent.click(await screen.findByRole("button",{name:"Check again"}));
 await screen.findByText("Listing saved");
 expect(api.write).toHaveBeenCalledTimes(1);
 fireEvent.change(screen.getByRole("spinbutton",{name:"Price (EUR)"}),{target:{value:"120.25"}});
 expect(screen.queryByText("Listing saved")).toBeNull();
 api.write.mockResolvedValueOnce({error:{message:"offline"}});
 fireEvent.click(screen.getByRole("button",{name:"Save listing"}));
 await screen.findByText(/Save failed/);
 expect(api.write).toHaveBeenLastCalledWith("save_account_listing",{payload:expect.objectContaining({price_cents:12025,updated_at:updated.updated_at})});
 expect(screen.getByRole("spinbutton",{name:"Price (EUR)"})).toHaveValue(120.25);
 expect(screen.getByRole("button",{name:"Retry"})).toBeEnabled();
});

it("does not claim success when another price is read back",async()=>{
 const submit=await edit();
 const other={...updated,price_cents:20000};
 api.read.mockResolvedValue(result(other));
 fireEvent.click(submit);
 const reload=await screen.findByRole("button",{name:"Reload listing"});
 expect(screen.queryByText("Listing saved")).toBeNull();
 fireEvent.click(reload);
 await screen.findByText("Current listing");
 expect(screen.getByRole("spinbutton",{name:"Price (EUR)"})).toHaveValue(200);
 expect(api.write).toHaveBeenCalledTimes(1);
});

it("keeps a changed price when the editor close is cancelled",async()=>{
 await edit();
 const prompt=vi.spyOn(window,"confirm").mockReturnValue(false);
 try {
  fireEvent.click(screen.getByRole("button",{name:/^Close/}));
  expect(prompt).toHaveBeenCalledOnce();
  expect(screen.getByRole("spinbutton",{name:"Price (EUR)"})).toHaveValue(150);
  expect(api.write).not.toHaveBeenCalled();
 } finally {prompt.mockRestore();}
});

it("points to the first outstanding photo check and keeps publishing safeguards intact",async()=>{
 const submit=await edit({...listing,status:"available",images:[{storage_path:"one.webp",alt:"Cover image",sort_order:0,is_cover:true}]});
 expect(submit).toBeDisabled();
 fireEvent.click(screen.getByRole("button",{name:"Review photos (1 left)"}));
 const check=screen.getByRole("checkbox",{name:/I blurred/});
 expect(check).toHaveFocus();
 fireEvent.click(check);
 expect(submit).toBeEnabled();
 fireEvent.change(screen.getByRole("textbox",{name:"Region"}),{target:{value:""}});
 expect(submit).toBeDisabled();
 fireEvent.click(screen.getByRole("button",{name:"Complete Region"}));
 expect(screen.getByRole("textbox",{name:"Region"})).toHaveFocus();
 expect(api.write).not.toHaveBeenCalled();
});
