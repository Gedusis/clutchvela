import {beforeEach,afterEach,describe,it, expect, vi} from "vitest";
import {execFileSync} from "node:child_process";
import {edgeHandler} from "../../supabase/tests/edge-handler.mjs";
import * as selection from "../../supabase/functions/_shared/selection";
import * as membership from "../../supabase/functions/_shared/membership";
import * as pricing from "../../supabase/functions/_shared/pricing";
import {checkoutKey, paymentQuote, type BillingCurrency} from "../../supabase/functions/_shared/payments";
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
it("keeps live sessions closed until the webhook, project and site match",()=>{
  const ref="abcdefghijklmnopqrst";
  const env: Record<string,string> = {
    STRIPE_SECRET_KEY:"rk_live_fixture", STRIPE_WEBHOOK_SECRET:"whsec_fixture",
    SITE_URL:"https://clutchvela.com", SUPABASE_URL:`https://${ref}.supabase.co`,
    STRIPE_LIVE_PROJECT_REF:ref,
  };
  const key = (overrides: Record<string,string>) =>
    checkoutKey(name=>({...env,...overrides})[name]);
  expect(key({})).toBe(env.STRIPE_SECRET_KEY);
  for (const name of Object.keys(env)) expect(key({[name]:""})).toBeUndefined();
  expect(key({STRIPE_LIVE_PROJECT_REF:"tsrqponmlkjihgfedcba"})).toBeUndefined();
  expect(key({SITE_URL:"https://clutchvela.com.example.org"})).toBeUndefined();
  expect(key({STRIPE_WEBHOOK_SECRET:"invalid"})).toBeUndefined();
  expect(key({STRIPE_SECRET_KEY:"pk_live_fixture"})).toBeUndefined();
  expect(key({STRIPE_SECRET_KEY:"sk_test_fixture",STRIPE_LIVE_PROJECT_REF:""})).toBe("sk_test_fixture");
});
const profile = {is_member:false, membership_tier:0, priority_boosts_remaining:0, credit_balance:0};
const create = vi.fn(async ({line_items}:{line_items:{price_data:{currency:string;unit_amount:number}}[]}) =>
  ({id:"cs_fixture", url:"https://example.invalid",currency:line_items[0].price_data.currency,
    amount_total:line_items[0].price_data.unit_amount}));
const reserve = vi.fn();
const checkout = edgeHandler("stripe-checkout", class {
  checkout = {sessions:{create}};
}, {
  auth:{getUser:async()=>({data:{user:{id:buyer}}})},
  from(table:string) {
    return {
      select(){return this}, eq(){return this}, single(){return this}, maybeSingle(){return this},
      throwOnError:async()=>({data:table==="profiles"?profile:null}),
    };
  },
  rpc:(name:string,args:unknown)=>({throwOnError:async()=>{
    if(name==="take_edge_action_slot") return {data:true};
    if(name==="resolve_checkout_code"){
      const {_code,_customer}=args as {_code:string;_customer:string};
      expect(_customer).toBe(buyer);
      return {data:[{kind:_code==="FRIEND"?"friend":"promo",discount_percent:10,
        valid:_code==="FRIEND"||_code==="VELA2027"}]};
    }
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

async function check(query:string,tier=0,slots=0,credits=0,friend=false,currency:BillingCurrency="EUR"){
  Object.assign(profile,{is_member:tier>0,membership_tier:tier,priority_boosts_remaining:slots,credit_balance:7});
  const parsed=selection.readSelection(query);
  const waived=parsed.input.priority && tier>0 && slots>0;
  const charged=parsed.input.priority && !waived;
  const quote=selection.selectionPrice(parsed,charged);
  const discount=applyMembershipDiscounts({subtotal:quote.total,isMember:tier>0,membershipTier:tier,
    friendCodeDiscountPct:friend?10:0,creditsRequested:credits,creditBalance:7,
    usePriorityCredit:waived,prioritySurcharge:0,flatFee:charged?pricing.priorityAmount(parsed.input):0});
  const {cents}=paymentQuote(discount.total,currency);
  if(parsed.bundle) expect(quote.total).toBe(parsed.bundle.bundlePrice);
  const send=(expectedCents:number)=>checkout(new Request("https://example.invalid",{
    method:"POST",headers:{Authorization:"Bearer fixture"},body:JSON.stringify({
      requestId:crypto.randomUUID(),selection:query,acceptedTerms:true,credits,priorityCredit:true,
      friendCode:friend?"FRIEND":"",expectedCents,currency,amount:1,quantity:9,rate:0.01,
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
  expect(create).toHaveBeenCalledWith(expect.objectContaining({adaptive_pricing:{enabled:false},line_items:[
    expect.objectContaining({quantity:1,price_data:expect.objectContaining({currency:currency.toLowerCase(),unit_amount:cents})}),
  ]}),expect.anything());
  expect(create.mock.calls[0][0]).not.toHaveProperty("payment_method_types");
  expect(reserve).toHaveBeenCalledWith(expect.objectContaining({details:expect.objectContaining({
    total:discount.total,payment_cents:cents,payment_currency:currency.toLowerCase(),
    credits:discount.creditsApplied,waived,member_discount:discount.memberDiscount,
    friend_discount:discount.friendDiscount,addons:parsed.input.addOns,
  })}));
}

it.each(fixtures())("checkout matches the browser quote for %s",async query=>check(query));
it.each(["USD","CAD"] as const)("converts once after discounts and credits for %s",async currency=>{
  expect(paymentQuote(9.99,currency).cents).toBe(currency==="USD"?1079:1479);
  await check("game=valorant&from=0&to=6&priority=1",2,1,2,true,currency);
  await check("game=cs2&service=coaching&plan=single&focus=analysis&region=NA",0,0,0,false,currency);
});
it("blocks unsupported currencies before reserving or charging",async()=>{
  create.mockClear();
  reserve.mockClear();
  const response=await checkout(new Request("https://example.invalid",{
    method:"POST",headers:{Authorization:"Bearer fixture"},body:JSON.stringify({
      requestId:crypto.randomUUID(),selection:"game=valorant&from=0&to=6",acceptedTerms:true,
      credits:0,priorityCredit:false,friendCode:"",expectedCents:1000,currency:"BTC",
      details:{contact_email:"test@example.invalid",country:"LT"},
    }),
  }));
  expect(response.status).toBe(400);
  expect(create).not.toHaveBeenCalled();
  expect(reserve).not.toHaveBeenCalled();
});
it.each([1,2,3])("applies tier %i benefits and caps discounts",async tier=>{
  for(const slots of [0,1]) for(const credits of [0,2,100]) for(const friend of [true,false])
    await check("game=valorant&from=0&to=6&priority=1",tier,slots,credits,friend);
});

it("charges the verified promo price once, ignoring client discount claims and preserving priority fees",async()=>{
  const query="game=valorant&from=0&to=6&priority=1";
  const send=(code:string,expectedCents:number)=>checkout(new Request("https://example.invalid",{
    method:"POST",headers:{Authorization:"Bearer fixture"},body:JSON.stringify({
      requestId:crypto.randomUUID(),selection:query,acceptedTerms:true,credits:0,priorityCredit:false,
      friendCode:code,expectedCents,currency:"EUR",promoCodeDiscountPct:95,discount_percent:95,
      details:{contact_email:"test@example.invalid",country:"LT"},
    }),
  }));
  const parsed=selection.readSelection(query);
  const fee=pricing.priorityAmount(parsed.input);
  const baseCents=Math.round((selection.selectionPrice(parsed,true).total-fee)*100);
  const off=Math.round(baseCents/10);
  const cents=baseCents-off+Math.round(fee*100);
  for(const tier of [0,1]){
    Object.assign(profile,{is_member:tier>0,membership_tier:tier});
    create.mockClear();reserve.mockClear();
    expect((await send("USED",cents)).status).toBe(409);
    expect((await send("VELA2027",cents-1)).status).toBe(409);
    expect(create).not.toHaveBeenCalled();
    expect((await send(" vela2027 ",cents)).status).toBe(200);
    expect(create.mock.calls[0][0].line_items[0].price_data.unit_amount).toBe(cents);
    expect(reserve).toHaveBeenCalledWith(expect.objectContaining({details:expect.objectContaining({
      promo:"VELA2027",promo_discount:off/100,member_discount:0,friend:"",friend_discount:0,pct:10,
    })}));
  }
  Object.assign(profile,{is_member:true,membership_tier:2});
  create.mockClear();reserve.mockClear();
  expect((await send("VELA2027",cents)).status).toBe(409);
  expect(create).not.toHaveBeenCalled();
  expect(reserve).not.toHaveBeenCalled();
});

it("keeps the better percentage, then applies credit to the discounted balance",()=>{
  const input={subtotal:25,flatFee:5,friendCodeDiscountPct:10,promoCodeDiscountPct:10,
    isMember:true,creditsRequested:100,creditBalance:50};
  for(const tier of [1,2,3]){
    expect(applyMembershipDiscounts({...input,membershipTier:tier})).toMatchObject({
      friendDiscount:0,memberDiscount:tier===1?0:2,promoDiscount:tier===1?2:0,
      savings:2,creditsApplied:9,total:14,
    });
  }
});

// Node provides the native WebAssembly environment for the disposable Postgres instance.
it("settles verified webhook deliveries and enforces order authority in PostgreSQL",()=>{
  execFileSync(process.execPath,["supabase/tests/payment-holds.mjs"],{stdio:"inherit"});
  execFileSync(process.execPath,["supabase/tests/payment-events.mjs"],{stdio:"inherit"});
},60000);

describe("membership billing",()=>{
  const pending: {id:string;mode:string;metadata:{kind:string;tier:string};currency:string;amount_total:number;url:string}[]=[];
  const subscribe=edgeHandler("stripe-membership-checkout", class {
    customers={retrieve:async()=>({id:"cus_fixture"})};
    subscriptions={list:async()=>({data:[]})};
    checkout={sessions:{create,list:async()=>({data:pending})}};
  },{
    auth:{getUser:async()=>({data:{user:{id:buyer,email_confirmed_at:"verified"}}})},
    from:()=>({
      select(){return this},eq(){return this},single(){return this},
      throwOnError:async()=>({data:{stripe_customer_id:"cus_fixture"}}),
    }),
    rpc:(name:string)=>({throwOnError:async()=>({data:name==="take_edge_action_slot"?true:"key"})}),
  },{
    "../_shared/membership.ts":membership, "../_shared/actionLimit.ts":action,
    "../_shared/checkoutOrigin.ts":origin, "../_shared/requestBody.ts":body,
  });
  const start=(args:Record<string,unknown>)=>subscribe(new Request("https://example.invalid",{
    method:"POST",headers:{Authorization:"Bearer fixture"},body:JSON.stringify({tier:2,...args}),
  }));
  beforeEach(()=>{create.mockClear();pending.length=0;});

  it.each([["EUR",670],["USD",724],["CAD",992]] as const)("bills recurring %s with a fixed EUR accounting value",async(currency,cents)=>{
    const result=await start({currency,expectedCents:cents});
    expect(result.status).toBe(200);
    expect(await result.json()).toMatchObject({currency:currency.toLowerCase(),cents});
    expect(create.mock.calls[0][0]).toMatchObject({
      mode:"subscription",adaptive_pricing:{enabled:false},
      line_items:[{price_data:{currency:currency.toLowerCase(),unit_amount:cents,recurring:{interval:"day",interval_count:30}}}],
      metadata:{base_cents:"670",payment_cents:String(cents),currency:currency.toLowerCase()},
    });
  });
  it("does not reuse a session in the wrong currency or charge a stale quote",async()=>{
    pending.push({id:"cs_existing",mode:"subscription",metadata:{kind:"membership",tier:"2"},
      currency:"eur",amount_total:670,url:"https://example.invalid"});
    expect((await start({currency:"CAD",expectedCents:992})).status).toBe(409);
    expect((await start({currency:"CAD",expectedCents:670})).status).toBe(409);
    expect((await start({currency:"USD"})).status).toBe(409);
    expect((await start({currency:"GBP",expectedCents:670})).status).toBe(400);
    expect((await (await start({})).json()).id).toBe("cs_existing");
    expect(create).not.toHaveBeenCalled();
  });
  it("syncs both invoice formats and ignores unrelated invoices",async()=>{
    const rpc=vi.fn(()=>({throwOnError:async()=>({})}));
    const retrieve=vi.fn(async()=>({customer:"cus_fixture",status:"active",
      current_period_end:1900000000,metadata:{kind:"membership",user_id:buyer,tier:"2"}}));
    const webhook=edgeHandler("stripe-webhook",class {
      webhooks={constructEventAsync:(raw:string)=>JSON.parse(raw)};
      subscriptions={retrieve};
    },{rpc});
    const deliver=(type:string,object:unknown)=>webhook(new Request("https://example.invalid",{
      method:"POST",headers:{"stripe-signature":"fixture"},
      body:JSON.stringify({id:"evt_"+type,livemode:false,type,data:{object}}),
    }));
    await deliver("invoice.paid",{subscription:"sub_old"});
    await deliver("invoice.payment_failed",{parent:{type:"subscription_details",
      subscription_details:{subscription:{id:"sub_new"}}}});
    await deliver("invoice.paid",{parent:{type:"quote_details"}});
    expect(retrieve.mock.calls).toEqual([["sub_old"],["sub_new"]]);
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(rpc).toHaveBeenCalledWith("apply_membership_event",expect.objectContaining({kind:"invoice.payment_failed",sub:"sub_new"}));
  });
  it("validates the signed membership amount before applying the EUR value",async()=>{
    const rpc=vi.fn(()=>({throwOnError:async()=>({})}));
    const webhook=edgeHandler("stripe-webhook",class {
      webhooks={constructEventAsync:(raw:string)=>JSON.parse(raw)};
      subscriptions={retrieve:async()=>({customer:"cus_fixture",currency:"cad",status:"active",
        current_period_end:1900000000,metadata:{kind:"membership",user_id:buyer,tier:"2"}})};
    },{rpc});
    const deliver=(amount:number, currency:string)=>webhook(new Request("https://example.invalid",{
      method:"POST",headers:{"stripe-signature":"fixture"},
      body:JSON.stringify({id:"evt_fixture",livemode:false,type:"checkout.session.completed",data:{object:{
        livemode:false,mode:"subscription",subscription:"sub_fixture",amount_total:amount,currency,payment_status:"paid",
        metadata:{kind:"membership",tier:"2",user_id:buyer,base_cents:"670",payment_cents:"992",currency:"cad"},
      }}}),
    }));
    expect((await deliver(670,"cad")).status).toBe(500);
    expect((await deliver(992,"usd")).status).toBe(500);
    expect(rpc).not.toHaveBeenCalled();
    expect((await deliver(992,"cad")).status).toBe(200);
    expect(rpc).toHaveBeenCalledWith("apply_membership_event",expect.objectContaining({amount:6.7,tier:2,customer:buyer}));
  });
});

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
