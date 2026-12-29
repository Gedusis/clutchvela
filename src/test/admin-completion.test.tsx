import { execFileSync } from "node:child_process";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/i18n/LocaleContext";
import { OrderCompletion } from "@/components/OrderCompletion";
import { OrderProgress } from "@/components/OrderProgress";
import { OrderFileButton } from "@/components/OrderAttachments";

const api=vi.hoisted(()=>({admin:true,rpc:vi.fn(),upload:vi.fn(),remove:vi.fn(),sign:vi.fn(),done:vi.fn(),cancel:vi.fn(),toast:vi.fn()}));
vi.mock("@/hooks/use-toast",()=>({useToast:()=>({toast:api.toast})}));
vi.mock("@/hooks/useAuth",()=>({useAuth:()=>({user:{id:"admin"},isAdmin:api.admin,isBooster:!api.admin})}));
vi.mock("@/integrations/supabase/client",()=>({supabase:{
  rpc:api.rpc,storage:{from:()=>({upload:api.upload,remove:api.remove,createSignedUrl:api.sign})},
}}));
const mount=(booster_id:string|null=null)=>render(<LocaleProvider>
  <OrderCompletion order={{id:"order",game:"valorant",region:"NA",order_number:"CV-42",booster_id,from_rank:"Diamond II",to_rank:"Diamond III"}}
    onCancel={api.cancel} onComplete={api.done}/>
</LocaleProvider>);
const submit=()=>screen.getByRole("button",{name:"Send and complete"});
const select=async(name:string)=>{
  fireEvent.keyDown(screen.getByRole("combobox"),{key:"ArrowDown"});
  fireEvent.click(await screen.findByRole("option",{name}));
};
const attach=(type="image/png")=>fireEvent.change(screen.getByLabelText("Career screenshot"),{
  target:{files:[new File(["pixels"],"personal-name.png",{type})]},
});
beforeEach(()=>{
  api.admin=true;
  localStorage.clear();
  HTMLElement.prototype.scrollIntoView=()=>{};
  URL.createObjectURL=vi.fn(()=>"blob:preview");
  URL.revokeObjectURL=vi.fn();
  api.rpc.mockImplementation(async name=>({data:name==="admin_completion_boosters"?[{user_id:"booster",display_name:"Player"}]:"completed",error:null}));
  api.upload.mockResolvedValue({error:null});
});
afterEach(()=>{cleanup(); vi.resetAllMocks(); vi.restoreAllMocks();});

it("allows an admin to start completion from the order page without a linked booster",()=>{
  render(<LocaleProvider><OrderProgress canEdit={false} orderId="order" boosterId={null} progressPct={40}
    etaAt={null} status="in_progress" onUpdated={vi.fn()} onComplete={api.done}/></LocaleProvider>);
  fireEvent.click(screen.getByRole("button",{name:"Mark complete"}));
  expect(api.done).toHaveBeenCalledOnce();
  expect(api.rpc).not.toHaveBeenCalled();
});

it("requires a conscious manual choice and sends the private career screenshot with the edited message",async()=>{
  mount();
  expect(submit()).toBeDisabled();
  await select("Complete manually");
  expect(screen.getByText(/No booster earnings/)).toBeVisible();
  fireEvent.change(screen.getByRole("textbox"),{target:{value:"  Your boost is done! "}});
  attach();
  expect(await screen.findByRole("img")).toHaveAttribute("src","blob:preview");
  fireEvent.click(submit());
  await waitFor(()=>expect(api.done).toHaveBeenCalledOnce());
  const path=api.upload.mock.calls[0][0];
  expect(path).toMatch(/^order\/admin\/[a-f0-9-]+\.png$/);
  expect(api.rpc).toHaveBeenCalledWith("admin_complete_order",{_order_id:"order",_expected_booster:null,
    _booster_id:null,_manual:true,_message:"Your boost is done!",_image_path:path});
  expect(api.remove).not.toHaveBeenCalled();
});

it("sends the selected booster for revalidation and does not assume an assignment",async()=>{
  mount();
  await select("Player");
  fireEvent.click(submit());
  await waitFor(()=>expect(api.done).toHaveBeenCalledOnce());
  expect(api.rpc).toHaveBeenCalledWith("admin_complete_order",expect.objectContaining({_expected_booster:null,_booster_id:"booster",_manual:false}));
});

it("keeps the existing assignment and draft if the proof upload fails or a hold arrives",async()=>{
  mount("assigned");
  expect(screen.queryByRole("combobox")).toBeNull();
  attach("application/pdf");
  expect(submit()).toBeDisabled();
  attach();
  api.upload.mockResolvedValueOnce({error:{}});
  fireEvent.click(submit());
  expect(await screen.findByRole("alert")).toHaveTextContent("Upload failed");
  expect(api.rpc).not.toHaveBeenCalled();
  api.rpc.mockResolvedValueOnce({data:"held",error:null});
  fireEvent.click(submit());
  await waitFor(()=>expect(screen.getByRole("alert")).toHaveTextContent("Payment is on hold"));
  expect(api.rpc).toHaveBeenCalledWith("admin_complete_order",expect.objectContaining({_expected_booster:"assigned",_booster_id:"assigned"}));
  expect(api.remove).toHaveBeenCalledOnce();
  expect(api.done).not.toHaveBeenCalled();
  expect(screen.getByRole("textbox")).toHaveValue("Your order is complete. Thank you for choosing ClutchVela!");
});

it("keeps a private upload intact on a lost response and suppresses duplicate submissions",async()=>{
  mount("assigned");
  attach();
  api.rpc.mockRejectedValueOnce(new Error("offline"));
  const form=submit().closest("form")!;
  fireEvent.submit(form);
  fireEvent.submit(form);
  expect(await screen.findByRole("alert")).toHaveTextContent("Check the order and chat");
  expect(api.upload).toHaveBeenCalledOnce();
  expect(api.rpc).toHaveBeenCalledOnce();
  expect(api.remove).not.toHaveBeenCalled();
  expect(api.done).not.toHaveBeenCalled();
});

it("requires a decoded screenshot from the assigned booster and sends it with a private chat message",async()=>{
  api.admin=false;
  mount("admin");
  expect(screen.queryByRole("combobox")).toBeNull();
  expect(submit()).toBeDisabled();
  attach("application/pdf");
  expect(submit()).toBeDisabled();
  attach();
  fireEvent.error(await screen.findByRole("img"));
  expect(submit()).toBeDisabled();
  attach("image/jpeg");
  const preview=await screen.findByRole("img");
  expect(submit()).toBeDisabled();
  fireEvent.load(preview);
  fireEvent.click(screen.getByRole("button",{name:"Remove screenshot"}));
  expect(submit()).toBeDisabled();
  attach();
  fireEvent.load(await screen.findByRole("img"));
  fireEvent.click(submit());
  await waitFor(()=>expect(api.done).toHaveBeenCalledOnce());
  expect(api.rpc).toHaveBeenCalledExactlyOnceWith("booster_complete_order",{
    _order_id:"order",_message:"Your order is complete. Thank you for choosing ClutchVela!",_image_path:api.upload.mock.calls[0][0],
  });
});

it("hides completion from other boosters",()=>{
  api.admin=false;
  mount("other");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(api.rpc).not.toHaveBeenCalled();
});

it("opens the evidence only after requesting a short-lived URL",async()=>{
  const replace=vi.fn();
  vi.spyOn(window,"open").mockReturnValue({location:{replace}} as unknown as Window);
  api.sign.mockResolvedValue({data:{signedUrl:"https://example.invalid/signed"},error:null});
  render(<LocaleProvider><OrderFileButton path="private" label="Screenshot"/></LocaleProvider>);
  expect(api.sign).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button"));
  await waitFor(()=>expect(replace).toHaveBeenCalledWith("https://example.invalid/signed"));
  expect(api.sign).toHaveBeenCalledWith("private",60);
});

it("enforces settlement and access rules in an isolated migrated database",()=>{
  execFileSync(process.execPath,["supabase/tests/admin-completion.mjs"]);
},20000);
