import { DEFAULT_LANGUAGE, LANGUAGES, type LanguageCode } from "@/i18n/config";
import { landingText } from "@/i18n/landing";

const key = "ekb.language";

export function landingLanguage(): LanguageCode {
  try {
    const saved = localStorage.getItem(key);
    return LANGUAGES.find(item => item.code === saved)?.code ?? DEFAULT_LANGUAGE;
  } catch { return DEFAULT_LANGUAGE; }
}

// The landing page is authored HTML. Preserve its nodes, including buttons,
// inline emphasis and links, as well as the current game and carousel state.
export function mountLandingLanguage(doc: Document, onChange: (language: LanguageCode) => void) {
  const select = doc.querySelector<HTMLSelectElement>("#homeLanguage");
  const code = select?.parentElement?.querySelector("span");
  if (!select || !code) return;
  let language = landingLanguage();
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
  for (const item of LANGUAGES) {
    const option = doc.createElement("option");
    option.value = option.lang = item.code;
    option.textContent = item.label;
    select.append(option);
  }
  const apply = () => {
    doc.documentElement.lang = language;
    select.value = language;
    code.textContent = language.toUpperCase();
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
  const change = () => {
    const next = LANGUAGES.find(item => item.code === select.value);
    if (!next || next.code === language) return;
    language = next.code;
    try { localStorage.setItem(key,language); } catch { /* Still switch this page. */ }
    apply();
    onChange(language);
  };
  apply();
  select.parentElement!.hidden = false;
  select.addEventListener("change",change);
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
    select.removeEventListener("change",change);
  };
}
