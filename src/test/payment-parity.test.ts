import {beforeEach,afterEach,describe,it, expect, vi} from "vitest";
import {execFileSync} from "node:child_process";
import {edgeHandler} from "../../supabase/tests/edge-handler.mjs";
import * as selection from "../../supabase/functions/_shared/selection";
import * as membership from "../../supabase/functions/_shared/membership";
import * as pricing from "../../supabase/functions/_shared/pricing";
import * as action from "../../supabase/functions/_shared/actionLimit";
import * as origin from "../../supabase/functions/_shared/checkoutOrigin";
import * as body from "../../supabase/functions/_shared/requestBody";
import {applyMembershipDiscounts} from "@/lib/membership";
import {BUNDLES, CS2_MAPS, WINS_OPTIONS, getRanks, getAddOns, valorantRRRange,
  MIN_BOOST_PRICE} from "@/data/pricing";

// Expected rejected quotes log a correlation ID per fixture.
beforeEach(()=>{vi.spyOn(console,"warn").mockImplementation(()=>{});});
afterEach(()=>{vi.restoreAllMocks();});

const buyer = crypto.randomUUID();
const profile = {is_member:false, membership_tier:0, priority_boosts_remaining:0, credit_balance:0};
const create = vi.fn(async () => ({id:"cs_fixture", url:"https://example.invalid"}));
const reserve = vi.fn();
const checkout = edgeHandler("stripe-checkout", class {
  checkout = {sessions:{create}};
}, {
  auth:{getUser:async()=>({data:{user:{id:buyer}}})},
  from(table:string) {
    return {
      select(){return this}, eq(){return this}, single(){return this}, maybeSingle(){return this},
      throwOnError:async()=>({data:table==="profiles"?profile:table==="friend_codes"
        ? {owner_id:"other",discount_percent:10,redeemed_at:null}:null}),
    };
  },
  rpc:(name:string,args:unknown)=>({throwOnError:async()=>{
    if(name==="take_edge_action_slot") return {data:true};
    expect(name).toBe("reserve_checkout");
    reserve(args);
  }}),
}, {
  "../_shared/selection.ts":selection, "../_shared/membership.ts":membership,
  "../_shared/pricing.ts":pricing, "../_shared/actionLimit.ts":action,
  "../_shared/checkoutOrigin.ts":origin, "../_shared/requestBody.ts":body,
});

function fixtures(){
  const cases:string[]=[];
  for(const game of ["valorant","cs2"] as const){
    const last=getRanks(game,"wins").length-1;
    const routes=["service=placement"];
    for(const wins of WINS_OPTIONS) for(const high of [false,true]){
      const rank=high?last:0;
      const rr=valorantRRRange(rank);
      routes.push("service=wins&wins="+wins+(game==="cs2"?"&winRating="+(high?40000:0):
        "&winRank="+rank+"&winRR="+(high?rr.max:rr.min)));
    }
    if(game==="cs2") routes.push("service=rank&fromRating=100&toRating=40000","service=rank&fromRating=39999&toRating=40000");
    for(const service of (game==="cs2"?["map","wingman"]:["rank"]) as ("map"|"wingman"|"rank")[]){
      const top=getRanks(game,service).length-1;
      for(const from of [0,top-1]) routes.push("service="+service+"&from="+from+"&to="+top+"&map="+CS2_MAPS[0].id);
    }
    for(const route of routes) for(const region of ["EU","NA"]) for(const mode of ["solo","duo"])
      cases.push("game="+game+"&"+route+"&region="+region+"&mode="+mode);
    const addons=getAddOns(game).map(a=>a.id);
    for(const extra of [...addons,addons.join(",")])
      cases.push("game="+game+"&service=placement&priority=1&addons="+extra);
  }
  for(const b of BUNDLES){
    const service=b.service??"rank", ranks=getRanks(b.game,service);
    const range=b.fromRating?"fromRating="+b.fromRating+"&toRating="+b.toRating:
      "from="+ranks.findIndex(r=>r.id===b.fromRankId)+"&to="+ranks.findIndex(r=>r.id===b.toRankId);
    cases.push("game="+b.game+"&service="+service+"&bundle="+b.id+"&map="+CS2_MAPS[0].id+"&"+range);
  }
  return cases;
}

async function check(query:string,tier=0,slots=0,credits=0,friend=false){
  Object.assign(profile,{is_member:tier>0,membership_tier:tier,priority_boosts_remaining:slots,credit_balance:7});
  const parsed=selection.readSelection(query);
  const waived=parsed.input.priority && tier>0 && slots>0;
  const charged=parsed.input.priority && !waived;
  const quote=selection.selectionPrice(parsed,charged);
  const discount=applyMembershipDiscounts({subtotal:quote.total,isMember:tier>0,membershipTier:tier,
    friendCodeDiscountPct:friend?10:0,creditsRequested:credits,creditBalance:7,
    usePriorityCredit:waived,prioritySurcharge:0,flatFee:charged?pricing.priorityAmount(parsed.input):0});
  const cents=Math.round(discount.total*100);
  if(parsed.bundle) expect(quote.total).toBe(parsed.bundle.bundlePrice);
  const send=(expectedCents:number)=>checkout(new Request("https://example.invalid",{
    method:"POST",headers:{Authorization:"Bearer fixture"},body:JSON.stringify({
      requestId:crypto.randomUUID(),selection:query,acceptedTerms:true,credits,priorityCredit:true,
      friendCode:friend?"FRIEND":"",expectedCents,currency:"usd",amount:1,quantity:9,
      details:{contact_email:"test@example.invalid",country:"LT"},
    }),
  }));
  create.mockClear();
  reserve.mockClear();
  if(discount.total<MIN_BOOST_PRICE){
    expect((await send(cents)).status,query).toBe(400);
    expect(create).not.toHaveBeenCalled();
    return;
  }
  expect((await send(cents-1)).status,query).toBe(409);
  expect(create).not.toHaveBeenCalled();
  expect(reserve).not.toHaveBeenCalled();
  expect((await send(cents)).status,query).toBe(200);
  expect(create).toHaveBeenCalledWith(expect.objectContaining({line_items:[
    expect.objectContaining({quantity:1,price_data:expect.objectContaining({currency:"eur",unit_amount:cents})}),
  ]}),expect.anything());
  expect(reserve).toHaveBeenCalledWith(expect.objectContaining({details:expect.objectContaining({
    total:discount.total,credits:discount.creditsApplied,waived,member_discount:discount.memberDiscount,
    friend_discount:discount.friendDiscount,addons:parsed.input.addOns,
  })}));
}

it.each(fixtures())("checkout matches the browser quote for %s",async query=>check(query));
it.each([1,2,3])("applies tier %i benefits and caps discounts",async tier=>{
  for(const slots of [0,1]) for(const credits of [0,2,100]) for(const friend of [true,false])
    await check("game=valorant&from=0&to=6&priority=1",tier,slots,credits,friend);
});

// Node provides the native WebAssembly environment for the disposable Postgres instance.
it("settles verified webhook deliveries and enforces order authority in PostgreSQL",()=>{
  execFileSync(process.execPath,["supabase/tests/payment-holds.mjs"],{stdio:"inherit"});
  execFileSync(process.execPath,["supabase/tests/payment-events.mjs"],{stdio:"inherit"});
},60000);

it.each([
  "game=valorant&from=1&to=1",
  "game=valorant&from=0&to="+getRanks("valorant").length,
  "game=cs2&fromRating=100&toRating=40001",
  "game=cs2&service=wins&wins=21&winRating=5000",
  "game=valorant&bundle=iron-silver&from=0&to=7",
  "game=valorant&from=0&to=6&addons=unknown",
])("rejects invalid selection before charging %s", async query=>{
  create.mockClear();
  reserve.mockClear();
  const response=await checkout(new Request("https://example.invalid",{
    method:"POST",headers:{Authorization:"Bearer fixture"},body:JSON.stringify({
      requestId:crypto.randomUUID(),selection:query,acceptedTerms:true,credits:0,priorityCredit:false,
      friendCode:"",expectedCents:1000,details:{contact_email:"test@example.invalid",country:"LT"},
    }),
  }));
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({error:"Invalid request"});
  expect(create).not.toHaveBeenCalled();
  expect(reserve).not.toHaveBeenCalled();
});

describe("leveling checkout",()=>{
 const val="game=valorant&service=leveling&from=1&to=";
 const cs="game=cs2&service=leveling&from=1&to=";
 it.each([
  [val+"2",349],[val+"6",1599],[val+"11",2999],[val+"20",4999],[val+"39",9998],
  [val+"20&region=NA&mode=duo&priority=1&addons=specific-agent,stream",10697],
  [cs+"2",300],[cs+"40",11661],[cs+"11&mode=duo&priority=1&addons=stream",6231],
 ] as const)("verifies %s against the package rates",async (query,cents)=>{
  const order=selection.readSelection(query);
  expect(Math.round(selection.selectionPrice(order,order.input.priority).total*100)).toBe(cents);
  await check(query);
 });
 it("keeps priority separate from membership discounts and waives it with a credit",async()=>{
  const query=val+"20&priority=1";
  expect(pricing.priorityAmount(selection.readSelection(query).input)).toBe(12.5);
  await check(query,1,0);
  await check(query,1,1);
 });
 it.each([val+"1",cs+"41",val+"2&from=0",cs+"4&addons=specific-agent",val+"3&amount=1",
  val+"7&addons=stream,stream",val+"10&bundle=1",val+"4.5"])("rejects %s",query=>{
  expect(()=>selection.readSelection(query)).toThrow();
 });
});

describe("coaching checkout",()=>{
 for(const route of ["game=valorant&service=coaching","game=cs2&service=coaching","game=cs2&service=faceit"]){
  it.each([["demo",750],["single",1500],["weekly",4140],["monthly",14400]] as const)(route+" %s",async(plan,cents)=>{
   const query=route+"&plan="+plan+"&focus=analysis&region=NA&addons=voice,written";
   const order=selection.readSelection(query);
   expect(order.input.mode).toBe("duo");
   expect(Math.round(selection.selectionPrice(order,false).total*100)).toBe(cents);
   await check(query);
  });
 }
});
