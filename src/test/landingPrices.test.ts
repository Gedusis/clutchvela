import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { showLandingPrices } from "@/lib/landingPrices";
import { calcBoostPrice, MIN_BOOST_PRICE } from "@/data/pricing";

const script = readFileSync("dist/app.js","utf8");
const html = readFileSync("dist/index.html","utf8");

it("shows the purchasable starting prices including coaching",()=>{
 const root=document.createElement("div");
 root.innerHTML='<section id="catalog"></section>';
 const games=script.slice(script.indexOf("const games ="),script.indexOf("const reviews ="));
 const catalog=script.slice(script.indexOf("const serviceGlyph="),script.indexOf("// Progressive enhancement"));
 new Function("$",games+catalog)((selector:string)=>root.querySelector(selector));
 showLandingPrices(root);
 const labels=Array.from(root.querySelectorAll(".servicePrice"),node=>node.textContent);
 expect(labels).toEqual(["From €3.30","From €3.49","From €7.50","From €3.00","From €3.60","From €7.50","From €7.50","From €3.00"]);
 const premier=calcBoostPrice({game:"cs2",service:"rank",mode:"solo",region:"EU",fromRating:1000,toRating:1667,priority:false,addOns:[]});
 expect(premier.total).toBeGreaterThanOrEqual(MIN_BOOST_PRICE);
 expect(premier.total.toFixed(2)).toBe("3.00");
});

it("opens coaching at the start of the page with the right game and service",()=>{
 const games=script.slice(script.indexOf("const games ="),script.indexOf("const reviews ="));
 const start=script.indexOf("$('[data-service]').forEach");
 const handler=script.slice(start,script.indexOf("\n});",start)+4);
 const buttons=["val-2","cs-2","cs-3"].map(service=>({dataset:{service},onclick:()=>{}}));
 const destinations:string[]=[];
 new Function("$","location",games+handler)(()=>buttons,{assign:(url:string)=>destinations.push(url)});
 buttons.forEach(button=>button.onclick());
 expect(destinations).toEqual([
  "/coaching?game=valorant&service=coaching",
  "/coaching?game=cs2&service=coaching",
  "/coaching?game=cs2&service=faceit",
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
