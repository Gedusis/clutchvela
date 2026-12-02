import home from "../dist/index.html?raw";

if (location.pathname !== "/") {
  void import("./main");
} else if (location.hash === "#calculator" || location.hash === "#bundles" || new URLSearchParams(location.search).has("game")) {
  location.replace("/configure" + location.search + location.hash);
} else if (new URLSearchParams(location.search).has("code") || /(?:access_token|error_description)=/.test(location.hash)) {
  location.replace((location.hash.includes("type=recovery") ? "/reset-password" : "/dashboard") + location.search + location.hash);
} else {
  const page = new DOMParser().parseFromString(home, "text/html");
  document.title = page.title;
  const stylesheet = page.querySelector<HTMLLinkElement>('link[rel="stylesheet"]')!;
  document.head.append(stylesheet);
  document.body.replaceChildren(...page.body.children);
  const script = document.createElement("script");
  script.src = page.querySelector<HTMLScriptElement>("script[src]")!.src;
  script.onload = () => {
    const target = document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView();
  };
  Object.assign(window,{async askClutchVela(question: string) {
    const {supabase} = await import("./integrations/supabase/client");
    const {data,error} = await supabase.functions.invoke("service-assistant",{body:{question}});
    return error ? null : data?.answer;
  }});
  document.body.append(script);
}