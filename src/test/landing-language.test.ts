import { readFileSync } from "node:fs";
import {afterEach, expect, it, vi} from "vitest";
import {storefrontFeedback} from "../../scripts/storefront-feedback.mjs";
import {mountLandingLanguage} from "@/lib/landingLanguage";
import {showLandingPrices} from "@/lib/landingPrices";
import {showFeedbackAuthors} from "@/lib/discordPreview";

const doc = () => {
  document.body.innerHTML=readFileSync("dist/index.html","utf8");
  storefrontFeedback(document);
  return document;
};
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  document.body.innerHTML="";
  document.documentElement.lang="en";
});

it("switches the landing, active controls, dates and price labels in place and preserves the display currency",async()=>{
  const page=doc();
  localStorage.setItem("ekb.currency","USD");
  localStorage.setItem("ekb.language","fr");
  const picker=page.querySelector<HTMLButtonElement>("#homeLanguage")!;
  const account=page.querySelector(".accountLink")!;
  const price=page.querySelector("#catalog")!;
  price.innerHTML='<a class="service" data-service="cs-0"><span class="servicePrice"></span></a>';
  const pause=page.querySelector(".rvPause")!;
  const quote=page.querySelector("blockquote")!;
  const original=quote.textContent;
  const stop=mountLandingLanguage(page,(lang,currency)=>showLandingPrices(page,lang,currency));
  const menu=page.querySelector("#homeLocaleMenu")!;
  expect(picker).toHaveAttribute("aria-label","Langue / Devise · FR · USD");
  expect(menu.querySelectorAll("[data-language]")).toHaveLength(4);
  expect(menu.querySelectorAll("[data-currency]")).toHaveLength(6);
  expect(menu.querySelector("[data-language=fr]")).toHaveAttribute("aria-checked","true");
  expect(menu.querySelector("[data-currency=USD]")).toHaveAttribute("aria-checked","true");
  expect(account).toHaveAttribute("aria-label","Mon compte");
  expect(page.querySelector(".rvBy time")).toHaveTextContent("mai 2026");
  const choose=(code:string)=>{
    picker.click();
    menu.querySelector<HTMLButtonElement>(`[data-language="${code}"]`)!.click();
  };
  choose("de");
  expect(menu).toHaveAttribute("hidden");
  expect(picker).toHaveFocus();
  expect(page.querySelector("#homeCurrencyTitle")).toHaveTextContent("Währung");
  expect(page.documentElement.lang).toBe("de");
  expect(price.querySelector(".servicePrice")).toHaveTextContent(/Ab 3,24.*\$/);
  expect(page.querySelector(".homeLanguage span")).toHaveTextContent("DE");
  expect(page.querySelector(".hero h1 em")).toHaveTextContent("RUNDE.");
  pause.textContent="Play";
  page.querySelector("#heroPrices")!.textContent="View CS2 prices";
  await Promise.resolve();
  expect(pause.textContent).toBe("Abspielen");
  expect(page.querySelector("#heroPrices")).toHaveTextContent("CS2-Preise ansehen");
  choose("es");
  expect(pause.textContent).toBe("Reproducir");
  expect(localStorage.getItem("ekb.language")).toBe("es");
  expect(localStorage.getItem("ekb.currency")).toBe("USD");
  choose("en");
  expect(account).toHaveAttribute("aria-label","My Account");
  expect(account).toHaveAttribute("href","/dashboard");
  expect(pause.textContent).toBe("Play");
  expect(quote.textContent).toBe(original);
  stop?.();
});

it("shows two checked choices and refreshes the displayed price and preference when picking a currency",()=>{
  const page=doc();
  page.querySelector("#catalog")!.innerHTML='<a data-service="cs-0"><span class="servicePrice"></span></a>';
  const stop=mountLandingLanguage(page,(lang,currency)=>showLandingPrices(page,lang,currency));
  const trigger=page.querySelector<HTMLButtonElement>("#homeLanguage")!;
  const menu=page.querySelector("#homeLocaleMenu")!;
  expect(menu).toHaveAttribute("hidden");
  trigger.click();
  expect(trigger).toHaveAttribute("aria-expanded","true");
  expect(menu).not.toHaveAttribute("hidden");
  expect([...menu.querySelectorAll("[data-language] span")].map(el=>el.textContent)).toEqual(["GB","FR","DE","ES"]);
  expect([...menu.querySelectorAll("[data-currency] span")].map(el=>el.textContent)).toEqual(["€","$","£","Fr","C$","A$"]);
  expect(menu.querySelector("[data-currency=EUR]")).toHaveAttribute("aria-checked","true");
  menu.querySelector<HTMLElement>("[data-currency=GBP] span")!.click();
  expect(trigger).toHaveAttribute("aria-expanded","false");
  expect(menu.querySelectorAll('[aria-checked="true"]')).toHaveLength(2);
  expect(menu.querySelector("[data-currency=GBP]")).toHaveAttribute("aria-checked","true");
  expect(page.querySelector(".servicePrice")).toHaveTextContent("From £2.55");
  expect(localStorage.getItem("ekb.currency")).toBe("GBP");
  expect(localStorage.getItem("ekb.language")).toBeNull();
  stop?.();
  const remounted=mountLandingLanguage(page,vi.fn());
  expect(menu.querySelectorAll('[role="menuitemradio"]')).toHaveLength(10);
  expect(menu.querySelector("[data-currency=GBP]")).toHaveAttribute("aria-checked","true");
  remounted?.();
});

it("supports keyboard navigation, Escape, Tab and clicking outside the menu",()=>{
  const page=doc();
  const stop=mountLandingLanguage(page,vi.fn());
  const trigger=page.querySelector<HTMLButtonElement>("#homeLanguage")!;
  const key=(key:string)=>page.activeElement!.dispatchEvent(new KeyboardEvent("keydown",{key,bubbles:true,cancelable:true}));
  trigger.focus();
  key("ArrowDown");
  expect(page.querySelector("[data-language=en]")).toHaveFocus();
  key("ArrowUp");
  expect(page.querySelector("[data-currency=AUD]")).toHaveFocus();
  key("Home");
  key("ArrowDown");
  expect(page.querySelector("[data-language=fr]")).toHaveFocus();
  key("Escape");
  expect(trigger).toHaveFocus();
  expect(trigger).toHaveAttribute("aria-expanded","false");
  trigger.click();
  expect(key("Tab")).toBe(true);
  expect(trigger).toHaveAttribute("aria-expanded","false");
  trigger.click();
  page.body.click();
  expect(trigger).toHaveAttribute("aria-expanded","false");
  stop?.();
});

it("keeps both choices usable when preference storage is blocked",()=>{
  const page=doc();
  vi.spyOn(Storage.prototype,"getItem").mockImplementation(()=>{throw Error();});
  vi.spyOn(Storage.prototype,"setItem").mockImplementation(()=>{throw Error();});
  const stop=mountLandingLanguage(page,(lang,currency)=>showLandingPrices(page,lang,currency));
  const trigger=page.querySelector<HTMLButtonElement>("#homeLanguage")!;
  expect(trigger).toHaveAttribute("aria-label","Language / Currency · EN · EUR");
  trigger.click();
  page.querySelector<HTMLButtonElement>("[data-currency=CAD]")!.click();
  trigger.click();
  page.querySelector<HTMLButtonElement>("[data-language=es]")!.click();
  expect(trigger).toHaveAttribute("aria-label","Idioma / Moneda · ES · CAD");
  expect(page.querySelector("#catalogLocale")).toHaveTextContent("CAD");
  expect(page.querySelector(".accountLink")).toHaveTextContent("Mi cuenta");
  expect(page.querySelector("#reviews h2")).toHaveTextContent("Reseñas de clientes");
  stop?.();
});

it("only shows one matching public author, with a safe avatar and no extra post content on either copy",()=>{
  const page=doc();
  const rail=page.querySelector<HTMLElement>("#player-feedback")!;
  rail.append(rail.firstElementChild!.cloneNode(true));
  const card=rail.querySelector("article")!;
  const excerpt=card.querySelector("blockquote")!.textContent!.slice(1,-1);
  const post={author:{name:"<b>Player</b>",avatar:"https://cdn.discordapp.com/avatars/1234/abc.png",bot:false},
    timestamp:card.querySelector("time")!.dateTime+"T12:00:00Z",content:excerpt+" unrelated text",embeds:[],image:null,reactions:[]};
  showFeedbackAuthors(rail,[{...post,timestamp:"2025-01-01T10:00:00Z"},{...post,author:{...post.author,bot:true}}]);
  expect(card.querySelector("b")).toHaveTextContent("Discord player");
  showFeedbackAuthors(rail,[post,post]);
  expect(rail.querySelectorAll("img")).toHaveLength(0);
  showFeedbackAuthors(rail,[post]);
  expect(rail.querySelectorAll(".rvFace img")).toHaveLength(2);
  expect(card.querySelector("b")!.textContent).toBe("<b>Player</b>");
  expect(card.querySelector("b b")).toBeNull();
  expect(card.textContent).not.toContain("unrelated text");
  expect(card.querySelector("[data-discord-icon]")).toHaveAttribute("aria-label","Discord");
  expect(card.querySelector("time")).toHaveTextContent("May 2026");
});
