import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { showLandingPrices } from "@/lib/landingPrices";
import { calcBoostPrice, MIN_BOOST_PRICE } from "@/data/pricing";

const script = readFileSync("dist/app.js","utf8");
const html = readFileSync("dist/index.html","utf8");
const games=script.slice(script.indexOf("const games ="),script.indexOf("const reviews ="));
const plannerLinks=[
 ["val-0","Rank boosting","/configure?game=valorant&service=rank"],
 ["val-1","Account leveling","/account-leveling?game=valorant&from=1&to=2"],
 ["val-2","Online coaching","/coaching?game=valorant&service=coaching"],
 ["cs-0","Premier boosting","/configure?game=cs2&service=rank"],
 ["cs-1","Competitive boosting","/configure?game=cs2&service=map"],
 ["cs-2","Online coaching","/coaching?game=cs2&service=coaching"],
 ["cs-3","FACEIT coaching","/coaching?game=cs2&service=faceit"],
 ["cs-4","Account leveling","/account-leveling?game=cs2&from=1&to=2"],
];

it("shows the purchasable starting prices including coaching",()=>{
 const root=document.createElement("div");
 root.innerHTML='<section id="catalog"></section>';
 const catalog=script.slice(script.indexOf("const serviceGlyph="),script.indexOf("// Progressive enhancement"));
 new Function("$",games+catalog)((selector:string)=>root.querySelector(selector));
 showLandingPrices(root);
 const labels=Array.from(root.querySelectorAll(".servicePrice"),node=>node.textContent);
 expect(labels).toEqual(["From €3.30","From €3.49","From €7.50","From €3.00","From €3.60","From €7.50","From €7.50","From €3.00"]);
 const offer = root.querySelector<HTMLAnchorElement>(".gameCardHighlight");
 expect(offer?.getAttribute("href")).toBe("/bundles/iron-silver");
 expect(offer?.hidden).toBe(false);
 expect(offer?.textContent).toContain("€11.00");
 expect(offer?.textContent).toContain("Save €2.70");
 expect(html).not.toMatch(/aim-training|trainingSample|free aim trainer/i);
 expect(html).toContain('href="/accounts"');
 const premier=calcBoostPrice({game:"cs2",service:"rank",mode:"solo",region:"EU",fromRating:1000,toRating:1667,priority:false,addOns:[]});
 expect(premier.total).toBeGreaterThanOrEqual(MIN_BOOST_PRICE);
 expect(premier.total.toFixed(2)).toBe("3.00");
});

it("links each catalog, menu and footer service to its exact starting plan",()=>{
 const root=document.createElement("div");
 root.innerHTML=html;
 const catalog=script.slice(script.indexOf("const serviceGlyph="),script.indexOf("// Progressive enhancement"));
 const nav=script.slice(script.indexOf("const serviceDrop="),script.indexOf("serviceDrop.querySelectorAll"));
 new Function("$",games+catalog+nav)((selector:string)=>root.querySelector(selector));
 expect(root.querySelector(".quoteLink")).toBeNull();
 for(const [id,name,url] of plannerLinks){
  const anchors=root.querySelectorAll<HTMLAnchorElement>('a[data-service="'+id+'"]');
  expect(anchors.length).toBe(3);
  anchors.forEach(anchor=>{
   expect(anchor.textContent).toContain(name);
   expect(anchor.getAttribute("href")).toBe(url);
  });
 }
 expect(root.querySelectorAll(".servicePrice")).toHaveLength(8);
 expect(root.querySelector("#example-cs")).toHaveAttribute("hidden");
 expect(root.querySelectorAll("button[data-game]:disabled,button[data-filter]:disabled")).toHaveLength(5);
 expect(root.querySelector("[data-game=cs]")).toHaveAccessibleName(/CS2/);
 expect(root.querySelector("#soloRole")).toHaveTextContent("your booster plays on your account");
 expect(root.querySelector("#service-cs-2 .gameContext")).toHaveTextContent("Counter-Strike 2");
 expect(root.querySelector(".servicePrice")).toHaveTextContent("Loading");
 showLandingPrices(root);
 for(const key of ["val","cs"]){
  const example=root.querySelector<HTMLAnchorElement>("#example-"+key)!;
  const row=root.querySelector<HTMLAnchorElement>("#service-"+key+"-0")!;
  expect(example.hidden).toBe(false);
  expect(example.href).toEqual(row.href);
  expect(example).toHaveTextContent(row.querySelector(".servicePrice")!.textContent!.replace("From ",""));
 }
 const demo="30 min demo session";
 expect(Array.from(root.querySelectorAll(".serviceExample"),el=>el.textContent)).toEqual([
  "Bronze III → Silver I","Level 1 → 2",demo,"CS Rating 1,000 → 1,667","Mirage · Silver I → Silver II",demo,demo,"Level 1 → 2",
 ]);
});

it("shows review outcomes only for specific claims and advertises card checkout",()=>{
 const reviews=script.slice(script.indexOf("const reviews ="),script.indexOf("const faq="));
 const render=new Function(reviews+";return reviews;")() as string[][];
 expect(render.find(r=>r[0]==="blixy-diamond")?.[5]).toBe("Platinum 1 → Diamond 1");
 expect(render.find(r=>r[0]==="quinn")?.[5]).toBeUndefined();
 expect(html).toContain("Card payments via Stripe");
 expect(html).not.toMatch(/PayPal|Bitcoin|· planned|★★★★★/);
 expect(script).not.toContain("discord-server.png");
});

it("carries a German USD preference into the catalog and its Premier example",()=>{
 const root=document.createElement("div");
 root.innerHTML='<a id="example-cs"></a><section id="catalog"><a class="service" data-service="cs-0"><span class="servicePrice"></span></a></section>';
 localStorage.setItem("ekb.language","de");
 localStorage.setItem("ekb.currency","USD");
 try{
  showLandingPrices(root);
  expect(root.querySelector("#example-cs")).toHaveTextContent("1.000 → 1.667");
  expect(root.querySelector(".servicePrice")).toHaveTextContent("3,24 $");
 }finally{localStorage.removeItem("ekb.language");localStorage.removeItem("ekb.currency");}
});
