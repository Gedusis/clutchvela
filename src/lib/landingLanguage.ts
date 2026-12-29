import { CURRENCIES, DEFAULT_CURRENCY, DEFAULT_LANGUAGE, LANGUAGES, type CurrencyCode, type LanguageCode } from "@/i18n/config";
import { landingText } from "@/i18n/landing";

function preference(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}

export function landingLanguage(): LanguageCode {
  const saved = preference("ekb.language");
  return LANGUAGES.find(item => item.code === saved)?.code ?? DEFAULT_LANGUAGE;
}

export function landingCurrency(): CurrencyCode {
  const saved = preference("ekb.currency");
  return CURRENCIES.find(item => item.code === saved)?.code ?? DEFAULT_CURRENCY;
}

// The landing page is authored HTML. Preserve its nodes, including buttons,
// inline emphasis and links, as well as the current game and carousel state.
export function mountLandingLanguage(doc: Document, onChange: (language: LanguageCode, currency: CurrencyCode) => void) {
  const trigger = doc.querySelector<HTMLButtonElement>("#homeLanguage");
  const root = trigger?.parentElement;
  const code = trigger?.querySelector("span");
  const panel = doc.querySelector<HTMLElement>("#homeLocaleMenu");
  const groups = panel?.querySelectorAll('[role="group"]');
  if (!trigger || !root || !code || !panel || groups?.length !== 2) return;
  let language = landingLanguage();
  let currency = landingCurrency();
  const originals = new WeakMap<Node, { source: string; rendered: string }>();
  const translate = (node: Text | Attr) => {
    const current = node.nodeValue ?? "";
    if (!current.trim()) return;
    const saved = originals.get(node);
    const source = saved?.rendered === current ? saved.source : current;
    const rendered = source.replace(source.trim(), () => landingText(source.trim(), language));
    if (rendered !== current) node.nodeValue = rendered;
    originals.set(node, { source, rendered });
  };
  function localize(element: Element) {
    for (const child of element.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) translate(child as Text);
    }
    for (const name of ["aria-label","placeholder"]) {
      const attr = element.getAttributeNode(name);
      if (attr) translate(attr);
    }
  }
  const options: HTMLButtonElement[] = [];
  function option(prefix: string, label: string) {
    const button = doc.createElement("button");
    button.type = "button";
    button.tabIndex = -1;
    button.translate = false;
    button.setAttribute("role", "menuitemradio");
    const symbol = doc.createElement("span");
    symbol.setAttribute("aria-hidden", "true");
    symbol.textContent = prefix;
    button.append(symbol, label);
    options.push(button);
    return button;
  }
  for (const item of LANGUAGES) {
    const button = option(item.intlLocale.split("-")[1], item.label);
    button.lang = button.dataset.language = item.code;
    groups[0].append(button);
  }
  for (const item of CURRENCIES) {
    const button = option(item.symbol, item.code);
    button.dataset.currency = item.code;
    groups[1].append(button);
  }
  const updateMenu = () => {
    code.textContent = language.toUpperCase();
    trigger.setAttribute("aria-label", `${landingText("Language", language)} / ${landingText("Currency", language)} · ${code.textContent} · ${currency}`);
    for (const button of options) {
      button.setAttribute("aria-checked", String(button.dataset.language === language || button.dataset.currency === currency));
    }
  };
  const applyLanguage = () => {
    doc.documentElement.lang = language;
    // Never translate customer text, the live Discord embed or the original gallery.
    for (const element of doc.body.querySelectorAll("*")) {
      if (!element.closest("script,style,svg,option,[translate=no],.dcCanvas,.rvQuote,[data-review],#dialogBody,.log .user,.log .answer")) {
        localize(element);
      }
    }
    const dates = new Intl.DateTimeFormat(language, { month:"long", year:"numeric", timeZone:"UTC" });
    for (const time of doc.querySelectorAll<HTMLTimeElement>(".rvBy time[datetime]")) {
      time.textContent = dates.format(new Date(time.dateTime));
    }
  };
  const close = (restoreFocus = false) => {
    panel.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    if (restoreFocus) trigger.focus({ preventScroll: true });
  };
  const open = (index = options.findIndex(item => item.dataset.language === language)) => {
    panel.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    options[index].focus();
  };
  const controller = new AbortController();
  const { signal } = controller;
  const outside = (event: Event) => {
    if (!panel.hidden && !root.contains(event.target as Node)) close();
  };
  doc.addEventListener("click", outside, { signal });
  doc.addEventListener("focusin", outside, { signal });
  trigger.addEventListener("click", () => panel.hidden ? open() : close(), { signal });
  panel.addEventListener("click", event => {
    const button = (event.target as Element).closest("button");
    if (!button) return;
    close(true);
    const nextLanguage = LANGUAGES.find(item => item.code === button.dataset.language);
    const nextCurrency = CURRENCIES.find(item => item.code === button.dataset.currency);
    if (nextLanguage && nextLanguage.code !== language) {
      language = nextLanguage.code;
      try { localStorage.setItem("ekb.language", language); } catch { /* Still switch this page. */ }
      applyLanguage();
    } else if (nextCurrency && nextCurrency.code !== currency) {
      currency = nextCurrency.code;
      try { localStorage.setItem("ekb.currency", currency); } catch { /* Still switch this page. */ }
    } else return;
    updateMenu();
    onChange(language, currency);
  }, { signal });
  root.addEventListener("keydown", event => {
    const index = options.indexOf(doc.activeElement as HTMLButtonElement);
    const last = options.length - 1;
    switch (event.key) {
      case "ArrowDown": open(index === last ? 0 : index + 1); break;
      case "ArrowUp": open(index <= 0 ? last : index - 1); break;
      case "Home": if (panel.hidden) return; open(0); break;
      case "End": if (panel.hidden) return; open(last); break;
      case "Escape": if (panel.hidden) return; close(true); break;
      case "Tab": if (!panel.hidden) close(true); return;
      default: return;
    }
    event.preventDefault();
    event.stopPropagation();
  }, { signal });
  applyLanguage();
  updateMenu();
  root.hidden = false;
  // These controls replace their own labels as the user filters, plays or pauses.
  const observer = new MutationObserver(records => {
    for (const {target} of records) {
      const element = target instanceof Element ? target : target.parentElement;
      if (element) localize(element);
    }
  });
  const changing = ".motion,.rvPause,.rvLabel,#serviceHeading,#heroPrices,#bottomPrices,.priceStatus span,.launcher,[data-member-caption],[data-presence-caption],[data-booster-slot]";
  for (const element of doc.querySelectorAll(changing)) {
    observer.observe(element,{childList:true,subtree:true,characterData:true,attributeFilter:["aria-label"]});
  }
  return () => {
    observer.disconnect();
    controller.abort();
    close();
    root.hidden = true;
    for (const button of options) button.remove();
  };
}
