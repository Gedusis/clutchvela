import { mountGamePaint } from "./lib/gamePaint";
import { mountStarfield } from "./lib/starfield";
import { mountVisualViewport } from "./lib/visualViewport";
import home from "../dist/index.html?raw";

const unmountGamePaint = mountGamePaint();
if (import.meta.hot) import.meta.hot.dispose(unmountGamePaint);

const unmountViewport = mountVisualViewport();
if (import.meta.hot) import.meta.hot.dispose(unmountViewport);

if (location.pathname !== "/") {
  mountStarfield();
  void import("./main");
} else if (location.hash === "#calculator" || location.hash === "#bundles" || new URLSearchParams(location.search).has("game")) {
  location.replace("/configure" + location.search + location.hash);
} else if (new URLSearchParams(location.search).has("code") || /(?:access_token|error_description)=/.test(location.hash)) {
  location.replace((location.hash.includes("type=recovery") ? "/reset-password" : "/dashboard") + location.search + location.hash);
} else {
 void (async()=>{
  const page = new DOMParser().parseFromString(home, "text/html");
  document.title = page.title;
  const tokens = (document.getElementById("cv-tokens") || document.createElement("link")) as HTMLLinkElement; tokens.rel="stylesheet";if(!tokens.isConnected){tokens.href="/design-tokens.css";document.head.append(tokens)}
  const stylesheet = (document.getElementById("cv-storefront-style") || page.querySelector<HTMLLinkElement>('link[href^="style.css"]')!) as HTMLLinkElement;
  const assetVersion = import.meta.env.DEV ? String(Date.now()) : __STOREFRONT_VERSION__;
  const versionedUrl = (source: string) => {
    const url = new URL(source, location.href);
    url.searchParams.set("v", assetVersion);
    return url.href;
  };
  stylesheet.href = versionedUrl(stylesheet.href);
  if(!stylesheet.isConnected)document.head.append(stylesheet);
  const design = (document.getElementById("cv-storefront-design") || document.createElement("link")) as HTMLLinkElement;design.rel="stylesheet";if(!design.isConnected){design.href=versionedUrl("/product-design.css");document.head.append(design)}
  const ready=(link:HTMLLinkElement)=>link.sheet?Promise.resolve():new Promise<void>(resolve=>{link.addEventListener('load',()=>resolve(),{once:true});link.addEventListener('error',()=>resolve(),{once:true})});
  const poster=document.createElement('link');poster.rel='preload';poster.as='image';poster.href='/assets/valorant.webp';poster.fetchPriority='high';document.head.append(poster);
  await Promise.all([ready(tokens),ready(stylesheet),ready(design)]);
  await document.fonts.load('400 16px Inter').catch(()=>undefined);
  document.body.replaceChildren(...page.body.children);
  const discordInvite = page.body.dataset.discordInvite;
  if (discordInvite) {
    document.body.dataset.discordInvite = discordInvite;
    void import("./lib/communityStats").then(({mountDiscordStats}) => mountDiscordStats(document, discordInvite));
  }
  mountStarfield();
  const script = document.createElement("script");
  script.src = versionedUrl(page.querySelector<HTMLScriptElement>("script[src]")!.src);
  const prices = import("./lib/landingPrices");
  script.onload = async () => {
    void prices.then(({showLandingPrices}) => showLandingPrices(document));
    const canvas = document.querySelector<HTMLElement>(".dcCanvas");
    if (canvas) void import("./lib/discordPreview").then(({mountDiscordPreview}) => {
      const origin = import.meta.env.VITE_SUPABASE_URL;
      const stop = mountDiscordPreview(canvas, origin ? origin.replace(/\/$/, "") + "/functions/v1/discord-preview" : "");
      window.addEventListener("pagehide", stop, {once:true});
      if (import.meta.hot) import.meta.hot.dispose(stop);
    });
    const target = document.getElementById(location.hash.slice(1));
    if (target?.id === "services") {
      // The landing markup can mount after the browser resolves :target.
      target.classList.add("initialTarget");
      window.addEventListener("hashchange", () => target.classList.remove("initialTarget"), { once: true });
      // Imported styles can still be loading when the stylesheet first exposes .sheet.
      if (document.readyState !== "complete") {
        await new Promise<void>(resolve => window.addEventListener("load", () => resolve(), { once: true }));
      }
      await document.fonts.ready;
      if (location.hash !== "#services") return;
    }
    target?.scrollIntoView();
  };
  Object.assign(window,{async askClutchVela(question: string, context: import("./lib/serviceGuide").GuideContext, history: {role:string;text:string}[] = []) {
    const {guideReply} = await import("./lib/serviceGuide");
    const guided = await guideReply(question, context);
    if (guided) return guided;
    const {supabase} = await import("./integrations/supabase/client");
    const {data,error} = await supabase.functions.invoke("service-assistant",{body:{question,history:history.slice(-8),language:context.language,game:context.game}});
    return error || !data?.answer ? null : {text:data.answer,actions:[{label:context.language === "lt" ? "Kalbėti su komanda" : "Talk to a person",handoff:true}],context};
  }});
  void import("./lib/boosterPresence").then(({watchPresence}) => watchPresence(count => {
    document.querySelectorAll("[data-booster-slot]").forEach(node => {
      const online=typeof count==='number'&&Number.isInteger(count)&&count>0;
      node.textContent = online ? count + " boosters online" : "Orders open 24/7";
      (node as HTMLElement).dataset.status = online ? "ready" : "idle";
      (node as HTMLElement).title = online ? "Verified boosters active on the website in the last 5 minutes" : "";
    });
  }));
  document.body.append(script);
 })();
}
