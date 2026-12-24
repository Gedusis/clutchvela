import { describe, it, expect, vi } from "vitest";
const api=vi.hoisted(()=>({getUser:vi.fn(),from:vi.fn()}));
vi.mock("@/integrations/supabase/client",()=>({supabase:{auth:{getUser:api.getUser},from:api.from}}));
import {guideReply} from "@/lib/serviceGuide";
describe("Assistant flows",()=>{
 it("provides separate password and email recovery",async()=>{
  const pwd=await guideReply("Pamiršau slaptažodį",{language:"en"});
  expect(pwd?.context.language).toBe("lt");expect(pwd?.actions[0].href).toBe("/auth?mode=recovery");
  const email=await guideReply("Forgot my email",{language:"en"});expect(email?.actions[0].handoff).toBe(true);
 });
 it("keeps ranks across follow-up questions",async()=>{
  const first=await guideReply("Valorant",{language:"en"});
  const from=await guideReply("Gold 1",first!.context);
  const to=await guideReply("Diamond 1",from!.context);
  expect(to?.actions[0].href).toContain("from=9&to=15");
 });
 it("keeps coaching when the game is selected next",async()=>{
  const first=await guideReply("coaching",{language:"en"});
  const game=await guideReply("CS2",first!.context);
  expect(game?.actions[0].href).toContain("/coaching?");
  expect(game?.actions[0].href).toContain("service=coaching");
 });
 it("routes practice, saved quotes and bookings to their actual tools",async()=>{
  expect((await guideReply("personal routine",{language:"en"}))?.actions[0].href).toBe("/coaching");
  expect((await guideReply("training history",{language:"en"}))?.actions[0].href).toBe("/coaching");
  expect((await guideReply("saved quotes",{language:"en"}))?.actions[0].href).toBe("/configure#saved-quotes");
  expect((await guideReply("book a coaching session",{language:"en"}))?.actions[0].href).toBe("/coaching#coaching-packages");
 });
 it("keeps the game on the leveling planner", async()=>{
   const reply=await guideReply("CS2 account leveling",{language:"en"});
   expect(reply?.actions[0].href).toBe("/account-leveling?game=cs2");
 });
 it("does not fetch orders before sign-in",async()=>{
  api.getUser.mockResolvedValue({data:{user:null},error:null});
  const result=await guideReply("Where is my order?",{language:"en"});
  expect(result?.actions[0].href).toBe("/auth");expect(api.from).not.toHaveBeenCalled();
 });
 it('keeps the selected game and boost service in tool shortcuts',async()=>{
  expect((await guideReply('saved quotes',{language:'en',game:'cs2',boostService:'map'}))?.actions[0].href).toBe('/configure?game=cs2&service=map#saved-quotes');
  expect((await guideReply('CS2 personal routine',{language:'en',game:'valorant'}))?.actions[0].href).toBe('/coaching?game=cs2');
  expect((await guideReply('continue',{language:'en',game:'cs2',boostService:'wingman'}))?.actions[0].href).toContain('service=wingman');
 });
 it('continues a chosen coaching request without switching back to rank boosting',async()=>{
  expect((await guideReply('continue',{language:'en',game:'cs2',service:'FACEIT coaching'}))?.actions[0].href).toContain('service=faceit');
 });
 it("limits order lookup to the signed-in user",async()=>{
  api.getUser.mockResolvedValue({data:{user:{id:"customer"}},error:null});
  const query={select:vi.fn().mockReturnThis(),eq:vi.fn().mockReturnThis(),order:vi.fn().mockReturnThis(),limit:vi.fn().mockResolvedValue({data:[{id:"order123",game:"cs2",status:"in_progress",progress_pct:40}],error:null})};
  api.from.mockReturnValue(query);
  const result=await guideReply("my order status",{language:"en"});
  expect(query.eq).toHaveBeenCalledWith("user_id","customer");
  expect(result?.text).toContain("40%");expect(result?.private).toBe(true);
 });
});
