import { execFileSync } from "node:child_process";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { ReviewForm } from "@/components/ReviewForm";
import { AdminReviews } from "@/components/AdminReviews";
import { LocaleProvider } from "@/i18n/LocaleContext";

const api=vi.hoisted(()=>({admin:false,read:vi.fn(),write:vi.fn(),queue:vi.fn()}));
vi.mock("@/hooks/useAuth",()=>({useAuth:()=>({user:{id:"buyer",email:"private@example.invalid"},isAdmin:api.admin})}));
vi.mock("@/integrations/supabase/client",()=>({supabase:{
  rpc:(name:string,args:unknown)=>name==="my_order_review"?{abortSignal:api.read}:
    name==="admin_order_reviews"?{abortSignal:api.queue}:api.write(name,args),
}}));
const form=(orderId="order")=><LocaleProvider><ReviewForm orderId={orderId} assigned/></LocaleProvider>;
beforeEach(()=>{
  localStorage.clear();
  api.admin=false;
  api.read.mockResolvedValue({data:[]});
});
afterEach(()=>{cleanup();vi.resetAllMocks();});

it("requires a deliberate rating and sends only the order, rating and optional comment",async()=>{
  api.write.mockResolvedValue({data:[{rating:2,comment:"Slow start",state:"pending"}]});
  render(form());
  const submit=await screen.findByRole("button",{name:"Submit review"});
  expect(submit).toBeDisabled();
  expect(screen.getAllByRole("radio")).toHaveLength(5);
  fireEvent.click(screen.getAllByRole("radio")[1]);
  fireEvent.change(screen.getByRole("textbox"),{target:{value:"  Slow start  "}});
  fireEvent.submit(submit.closest("form")!);
  fireEvent.submit(submit.closest("form")!);
  expect(await screen.findByText("Slow start",{selector:"p"})).toBeVisible();
  expect(api.write).toHaveBeenCalledExactlyOnceWith("submit_order_review",{_order_id:"order",_rating:2,_comment:"Slow start"});
  expect(screen.queryByRole("radio")).toBeNull();
  expect(screen.queryByText(/private/)).toBeNull();
});

it("does not offer another review on a failed read and clears state on order changes",async()=>{
  api.read.mockResolvedValueOnce({error:true}).mockResolvedValueOnce({data:[{rating:1,comment:"Previous order",state:"hidden"}]});
  const view=render(form());
  await screen.findByRole("alert");
  expect(screen.queryByRole("radio")).toBeNull();
  fireEvent.click(screen.getByRole("button",{name:"Try again"}));
  expect(await screen.findByText("Previous order")).toBeVisible();
  view.rerender(form("other"));
  await screen.findByRole("textbox");
  expect(screen.queryByText("Previous order")).toBeNull();
  expect(screen.getByRole("button",{name:"Submit review"})).toBeDisabled();
});

it("retains the original draft and never prints internal errors",async()=>{
  api.write.mockRejectedValue(new Error("secret"));
  render(form());
  fireEvent.click((await screen.findAllByRole("radio"))[4]);
  fireEvent.change(screen.getByRole("textbox"),{target:{value:"Original draft"}});
  fireEvent.click(screen.getByRole("button",{name:"Submit review"}));
  expect(await screen.findByRole("alert")).not.toHaveTextContent("secret");
  expect(screen.getByRole("textbox")).toHaveValue("Original draft");
});

function admin(){
  return render(<LocaleProvider><MemoryRouter><AdminReviews/></MemoryRouter></LocaleProvider>);
}
const pending={id:"r",rating:1,comment:"Slow start",order_number:"CV-123",order_id:"id",created_at:"2026-12-29",state:"pending"};

it("keeps the admin queue private and requires a separate public confirmation",async()=>{
  admin();
  expect(api.queue).not.toHaveBeenCalled();
  cleanup();
  api.admin=true;
  api.queue.mockResolvedValueOnce({data:[pending]}).mockResolvedValue({data:[]});
  api.write.mockResolvedValue({data:true});
  admin();
  expect(await screen.findByText("Slow start")).toBeVisible();
  expect(screen.getByRole("link",{name:"CV-123"})).toHaveAttribute("href","/orders/id");
  fireEvent.click(screen.getByRole("button",{name:"Approve comment"}));
  expect(api.write).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button",{name:"Publish now"}));
  expect(await screen.findByText("Comment published.")).toBeVisible();
  await waitFor(()=>expect(screen.queryByText("Slow start")).toBeNull());
  expect(api.write).toHaveBeenCalledExactlyOnceWith("moderate_order_review",{_review:"r",_expected:"pending",_decision:"published"});
});

it("reloads the queue when a second moderator has already decided",async()=>{
  api.admin=true;
  api.queue.mockResolvedValueOnce({data:[pending]}).mockResolvedValue({data:[]});
  api.write.mockResolvedValue({data:false});
  admin();
  fireEvent.click(await screen.findByRole("button",{name:"Hide comment"}));
  expect(await screen.findByRole("alert")).toBeVisible();
  expect(api.write).toHaveBeenCalledExactlyOnceWith("moderate_order_review",{_review:"r",_expected:"pending",_decision:"hidden"});
  await waitFor(()=>expect(api.queue).toHaveBeenCalledTimes(2));
});

it("isolates raw reviews from the public ratings in the migrated database",()=>{
  execFileSync(process.execPath,["supabase/tests/verified-reviews.mjs"]);
},25000);
