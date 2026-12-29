import { execFileSync } from "node:child_process";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { AdminPayouts } from "@/components/AdminPayouts";
import { BoosterEarnings } from "@/components/BoosterEarnings";
import { LocaleProvider } from "@/i18n/LocaleContext";

const api=vi.hoisted(()=>({admin:true,read:vi.fn(),save:vi.fn(),sign:vi.fn()}));
vi.mock("@/hooks/useAuth",()=>({useAuth:()=>({user:{id:"actor"},isAdmin:api.admin})}));
vi.mock("@/integrations/supabase/client",()=>{
  const read=()=>({order(){return this;},select(){return this;},eq(){return this;},
    range(){return this;},abortSignal:api.read});
  return {supabase:{from:read,rpc:(name:string,args:unknown)=>name==="admin_booster_payouts"?read():api.save(name,args),
    storage:{from:()=>({createSignedUrl:api.sign})}}};
});
const mount=(admin=true)=>render(<LocaleProvider><MemoryRouter>
  {admin?<AdminPayouts/>:<BoosterEarnings/>}
</MemoryRouter></LocaleProvider>);
const row={id:"a",booster_id:"one",booster_name:"Player",order_id:"id",order_number:"CV-123",state:"pending",
  created_at:"2026-12-29T12:00:00Z",gross_amount:27,net_amount:16.2,proof:"private/shot.png"};
const group=[row,{...row,id:"b",order_number:"CV-456",net_amount:3.9,proof:null}];
beforeEach(()=>{
  // Radix measures the confirmation checkbox when mounted inside a form.
  vi.stubGlobal("ResizeObserver",class {observe(){} unobserve(){} disconnect(){}});
  localStorage.clear();
  localStorage.setItem("ekb.currency","USD");
  api.admin=true;
  api.read.mockResolvedValue({data:group});
  api.save.mockResolvedValue({data:"recorded"});
});
afterEach(()=>{cleanup();vi.unstubAllGlobals();vi.resetAllMocks();});

async function selectGroup(){
  fireEvent.click(await screen.findByRole("button",{name:"Select all shown"}));
  fireEvent.click(screen.getByRole("button",{name:/Record payout.*20.10/}));
  return within(screen.getByRole("dialog"));
}

it("records only selected EUR earnings with confirmation, a trimmed reference and one write",async()=>{
  mount();
  const dialog=await selectGroup();
  const submit=dialog.getByRole("button",{name:"Mark as paid"});
  expect(submit).toBeDisabled();
  fireEvent.click(dialog.getByRole("checkbox"));
  expect(submit).toBeDisabled();
  fireEvent.change(dialog.getByRole("textbox"),{target:{value:"  ref-1  "}});
  api.read.mockResolvedValue({data:[]});
  fireEvent.submit(submit.closest("form")!);
  fireEvent.submit(submit.closest("form")!);
  expect(await screen.findByText(/Recorded €20.10/)).toBeVisible();
  expect(api.save).toHaveBeenCalledExactlyOnceWith("record_booster_payout",{
    _booster:"one",_earnings:["a","b"],_expected_cents:2010,_reference:"ref-1",
  });
  expect(api.read).toHaveBeenCalledTimes(2);
});

it("keeps booster groups separate and excludes filtered and held orders",async()=>{
  api.read.mockResolvedValue({data:[...group,{...row,id:"c",booster_id:"two",order_number:"CV-789"},
    {...row,id:"d",state:"held",order_number:"CV-999"}]});
  mount();
  expect(await screen.findAllByRole("article")).toHaveLength(2);
  expect(screen.getAllByRole("button",{name:/View career screenshot/})).toHaveLength(2);
  expect(api.sign).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("checkbox",{name:"CV-123"}));
  expect(screen.getByRole("button",{name:/Record payout.*16.20/})).toBeEnabled();
  fireEvent.change(screen.getByRole("searchbox"),{target:{value:"CV-456"}});
  expect(screen.getByRole("button",{name:"Record payout"})).toBeDisabled();
  expect(screen.getByText("No completion screenshot")).toBeVisible();
  fireEvent.change(screen.getByRole("searchbox"),{target:{value:""}});
  fireEvent.click(screen.getByRole("button",{name:/On hold/}));
  expect(screen.getByText("CV-999")).toBeVisible();
  expect(screen.queryByRole("checkbox")).toBeNull();
  expect(api.save).not.toHaveBeenCalled();
});

it.each(["duplicate","changed","unknown"])("preserves the draft and blocks resubmission on %s",async error=>{
  api.save.mockResolvedValue({data:error});
  mount();
  const dialog=await selectGroup();
  fireEvent.change(dialog.getByRole("textbox"),{target:{value:"ref-1"}});
  fireEvent.click(dialog.getByRole("checkbox"));
  fireEvent.click(dialog.getByRole("button",{name:"Mark as paid"}));
  expect(await dialog.findByRole("alert")).toBeVisible();
  expect(dialog.getByRole("textbox")).toHaveValue("ref-1");
  expect(dialog.getByRole("button",{name:"Mark as paid"})).toBeDisabled();
  expect(screen.queryByText(/Recorded €/)).toBeNull();
});

it("shows one paid receipt for a batch and no payment actions",async()=>{
  api.read.mockResolvedValue({data:group.map(r=>({...r,state:"paid",reference:"bank-XYZ",payout_id:"shared",payout_amount:20.1,paid_at:r.created_at}))});
  mount();
  fireEvent.click(await screen.findByRole("button",{name:/Paid 2/}));
  expect(screen.getByText("bank-XYZ")).toBeVisible();
  expect(screen.getAllByRole("article")).toHaveLength(1);
  expect(screen.queryByRole("checkbox")).toBeNull();
});

it("never displays partial balances when the next ledger page fails",async()=>{
  api.read.mockResolvedValueOnce({data:Array.from({length:250},(_,i)=>({...row,id:String(i)}))})
    .mockResolvedValueOnce({error:true});
  mount();
  expect(await screen.findByRole("alert")).toBeVisible();
  expect(screen.queryByText(/€/)).toBeNull();
  expect(screen.queryByRole("article")).toBeNull();
});

it("keeps admin tools private and displays paid dates and actual order codes to boosters in EUR",async()=>{
  api.admin=false;
  mount();
  expect(api.read).not.toHaveBeenCalled();
  cleanup();
  api.read.mockResolvedValue({data:[{...row,status:"paid",paid_at:"2027-01-03T11:00:00Z",platform_fee:10.8,reference:"secret"}]});
  mount(false);
  expect(await screen.findByRole("link",{name:"CV-123"})).toHaveAttribute("href","/orders/id");
  expect(screen.getByText(/2027/)).toBeVisible();
  expect(screen.getAllByText("€16.20").length).toBeGreaterThan(1);
  expect(screen.queryByText("secret")).toBeNull();
});

it("enforces payout permissions and atomic updates in the migrated database",()=>{
  execFileSync(process.execPath,["supabase/tests/booster-payouts.mjs"]);
},25000);
