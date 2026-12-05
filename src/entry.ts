import { mountStarfield } from "./lib/starfield";
import { mountVisualViewport } from "./lib/visualViewport";
import home from "../dist/index.html?raw";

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
  const page = new DOMParser().parseFromString(home, "text/html");
  document.title = page.title;
  const stylesheet = page.querySelector<HTMLLinkElement>('link[rel="stylesheet"]')!;
  const assetVersion = import.meta.env.DEV ? String(Date.now()) : __STOREFRONT_VERSION__;
  const versionedUrl = (source: string) => {
    const url = new URL(source, location.href);
    url.searchParams.set("v", assetVersion);
    return url.href;
  };
  stylesheet.href = versionedUrl(stylesheet.href);
  document.head.append(stylesheet);
  document.body.replaceChildren(...page.body.children);
  const discordInvite = page.body.dataset.discordInvite;
  if (discordInvite) {
    document.body.dataset.discordInvite = discordInvite;
    void import("./lib/communityStats").then(({mountDiscordStats}) => mountDiscordStats(document, discordInvite));
  }
  mountStarfield();
  const script = document.createElement("script");
  script.src = versionedUrl(page.querySelector<HTMLScriptElement>("script[src]")!.src);
  script.onload = () => {
    const target = document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView();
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
      node.textContent = count === null ? "Checking booster status…" : count + " boosters online";
      (node as HTMLElement).dataset.status = count === null ? "loading" : count > 0 ? "ready" : "idle";
      (node as HTMLElement).title = count === null ? "Booster status is temporarily unavailable. Retrying automatically." : "Verified boosters active on the website in the last 5 minutes";
    });
  }));
  document.body.append(script);
}
