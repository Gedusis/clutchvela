import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { showLandingPrices } from "@/lib/landingPrices";
import { calcBoostPrice, MIN_BOOST_PRICE } from "@/data/pricing";

const script = readFileSync("dist/app.js","utf8");
const html = readFileSync("dist/index.html","utf8");
const games=script.slice(script.indexOf("const games ="),script.indexOf("const reviews ="));
const plannerLinks=[
 ["val-0","Rank boosting","/configure?game=valorant&service=rank"],
 ["val-1","Account leveling","/account-leveling?game=valorant"],
 ["val-2","Online coaching","/coaching?game=valorant&service=coaching"],
 ["cs-0","Premier boosting","/configure?game=cs2&service=rank"],
 ["cs-1","Competitive boosting","/configure?game=cs2&service=map"],
 ["cs-2","Online coaching","/coaching?game=cs2&service=coaching"],
 ["cs-3","FACEIT coaching","/coaching?game=cs2&service=faceit"],
 ["cs-4","Account leveling","/account-leveling?game=cs2"],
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

it("opens every service from the catalog with the right game and service",()=>{
 const start=script.indexOf("$$('[data-service]').forEach");
 const handler=script.slice(start,script.indexOf("\n});",start)+4);
 const buttons=plannerLinks.map(([service])=>({dataset:{service},onclick:()=>{}}));
 const destinations:string[]=[];
 new Function("$$","location",games+handler)(()=>buttons,{assign:(url:string)=>destinations.push(url)});
 buttons.forEach(button=>button.onclick());
 expect(destinations).toEqual(plannerLinks.map(([, ,url])=>url));
});

it.each(["all","val","cs"])("links each quote directly to its planner with the %s filter",game=>{
 const button=document.createElement("button"),dialog=document.createElement("dialog");
 const escape=script.slice(script.indexOf("const escapeMarkup="),script.indexOf("const avatar="));
 const root=document.createElement("div");
 root.innerHTML='<section id="catalog"></section>';
 const catalog=script.slice(script.indexOf("const serviceGlyph="),script.indexOf("// Progressive enhancement"));
 const picker=script.slice(script.indexOf("$('.quoteLink').onclick="),script.indexOf("dialog.addEventListener('click'"));
 new Function("$","dialog","selectedGame","show","document",games+escape+catalog+picker)(
  (selector:string)=>selector===".quoteLink"?button:root.querySelector(selector),dialog,game,(markup:string)=>{dialog.innerHTML=markup;},root
 );
 showLandingPrices(root);
 button.click();
 const links=Array.from(dialog.querySelectorAll("a"),link=>{
  expect(link.querySelector("strong")).toHaveTextContent(/From €[0-9]+\.[0-9]{2}/);
  expect(link.querySelector("small")?.textContent?.length).toBeGreaterThan(5);
  return [link.dataset.quote,link.querySelector(":scope > span")?.firstChild?.textContent,link.getAttribute("href")];
 });
 expect(links).toEqual(plannerLinks.filter(([id])=>game==="all"||id.startsWith(game+"-"))
  .map(([id,name,url])=>[id.split("-")[0],name,url]));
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
