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
  const picker=page.querySelector<HTMLSelectElement>("#homeLanguage")!;
  const account=page.querySelector(".accountLink")!;
  const price=page.querySelector("#catalog")!;
  price.innerHTML='<a class="service" data-service="cs-0"><span class="servicePrice"></span></a>';
  const pause=page.querySelector(".rvPause")!;
  const quote=page.querySelector("blockquote")!;
  const original=quote.textContent;
  const stop=mountLandingLanguage(page,lang=>showLandingPrices(page,lang));
  expect(picker.value).toBe("fr");
  expect(picker.options).toHaveLength(4);
  expect(account).toHaveAttribute("aria-label","Mon compte");
  expect(page.querySelector(".rvBy time")).toHaveTextContent("mai 2026");
  const choose=(code:string)=>{picker.value=code;picker.dispatchEvent(new Event("change"));};
  choose("de");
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

it("keeps the language selector usable when preference storage is blocked",()=>{
  const page=doc();
  vi.spyOn(Storage.prototype,"getItem").mockImplementation(()=>{throw Error();});
  vi.spyOn(Storage.prototype,"setItem").mockImplementation(()=>{throw Error();});
  const stop=mountLandingLanguage(page,lang=>showLandingPrices(page,lang));
  const select=page.querySelector<HTMLSelectElement>("#homeLanguage")!;
  expect(select.value).toBe("en");
  select.value="es";
  select.dispatchEvent(new Event("change"));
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
