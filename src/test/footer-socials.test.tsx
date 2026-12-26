import { readFileSync } from "node:fs";
import { cleanup, render, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it } from "vitest";
import { LocaleProvider } from "@/i18n/LocaleContext";
import { Footer } from "@/components/sections/Footer";

afterEach(cleanup);

const html = readFileSync("dist/index.html", "utf8");
const script = readFileSync("dist/app.js", "utf8");
const sprite = new DOMParser().parseFromString(readFileSync("public/social-icons.svg", "utf8"), "image/svg+xml");

function landingFooter() {
  const page = document.createElement("div");
  page.innerHTML = html;
  // Include the game links that the homepage builds alongside its service menu.
  const games = script.slice(script.indexOf("const games ="), script.indexOf("const reviews ="));
  const catalog = script.slice(script.indexOf("const serviceGlyph="), script.indexOf("// Progressive enhancement"));
  const menu = script.slice(script.indexOf("const serviceDrop="), script.indexOf("serviceDrop.querySelectorAll"));
  new Function("$", games + catalog + menu)((selector: string) => page.querySelector(selector));
  return page.querySelector<HTMLElement>("footer.siteFooter")!;
}

function productFooter() {
  const { container } = render(
    <LocaleProvider>
      <MemoryRouter initialEntries={["/configure?game=cs2&service=map"]}><Footer /></MemoryRouter>
    </LocaleProvider>,
  );
  return container.querySelector<HTMLElement>("footer.siteFooter")!;
}

const destinations = [
  ["instagram", "Instagram", "https://www.instagram.com/clutchvela/"],
  ["x", "X (Twitter)", "https://x.com/ClutchVela"],
  ["tiktok", "TikTok", "https://www.tiktok.com/@clutchvela"],
  ["youtube", "YouTube", "https://www.youtube.com/@ClutchVela"],
  ["discord", "Discord", "https://discord.gg/N4J4NG8EW"],
  ["email", "Contact", "/contact"],
];

it.each([["home", landingFooter], ["product", productFooter]] as const)(
  "links all six %s footer icons, with accessible labels and working glyphs",
  (_, getFooter) => {
    const footer = getFooter();
    const group = footer.querySelector<HTMLElement>(".footerSocials")!;
    expect([...group.querySelectorAll("[data-social]")].map(node => node.getAttribute("data-social")))
      .toEqual(destinations.map(([brand]) => brand));
    expect(footer.querySelector('button:disabled, a[href^="/coming-soon/"]')).toBeNull();

    for (const [brand, name, url] of destinations) {
      const link = group.querySelector<HTMLAnchorElement>(`a[data-social="${brand}"]`)!;
      expect(link).toHaveAttribute("aria-label", name);
      expect(link).toHaveAttribute("title", name);
      expect(link).toHaveAttribute("href", url);
      expect(link.hidden).toBe(false);
      if (brand === "email") {
        expect(link).not.toHaveAttribute("target");
      } else {
        expect(link).toHaveAttribute("target", "_blank");
        expect(link.relList.contains("noopener")).toBe(true);
        expect(link.relList.contains("noreferrer")).toBe(true);
      }
      for (const variant of ["mono", "color"]) {
        const svg = link.querySelector(`.cv-social-${variant}`)!;
        const id = variant === "mono" ? brand : brand + "-color";
        expect(svg).toHaveAttribute("aria-hidden", "true");
        expect(svg.querySelector("use")).toHaveAttribute("href", "/social-icons.svg#" + id);
        expect(sprite.getElementById(id)).not.toBeNull();
      }
    }
  },
);

it("uses the same navigation, visible copy and payment information on both pages", () => {
  const home = landingFooter();
  const product = productFooter();
  function navigation(footer: HTMLElement) {
    return Array.from(footer.querySelectorAll(".footerCol"), column => ({
      title: column.querySelector("h3")!.textContent,
      links: Array.from(column.querySelectorAll("a"), link => {
        const href = link.getAttribute("href")!;
        const label = link.cloneNode(true) as HTMLElement;
        label.querySelector(".gameContext, .sr-only")?.remove();
        const target = href === "#home" || href === "#root" ? "top" : href.replace(/^#/, "/#");
        return [label.textContent, target];
      }),
    }));
  }
  expect(navigation(home).map(column => column.title)).toEqual(["Valorant", "Counter-Strike 2", "Company", "Support", "Legal"]);
  expect(navigation(product)).toEqual(navigation(home));
  for (const selector of [".footerBrand", ".footerIntro p", ".footerBase > div:first-child", ".cardCheckout"]) {
    expect(product.querySelector(selector)!.textContent).toEqual(home.querySelector(selector)!.textContent);
  }
  expect(within(product).getByRole("link", { name: "Discord community" })).toHaveAttribute("href", "/#community");
  expect(within(product).getByRole("link", { name: "Back to top" })).toHaveAttribute("href", "#root");
  expect(within(product).getByRole("img", { name: "Visa and Mastercard via Stripe" })).toBeVisible();
});

it("uses the multicolor mail glyph on hover and focus", () => {
  const fills = Array.from(sprite.querySelectorAll("#email-color path"), path => path.getAttribute("fill"));
  expect(fills).toEqual(expect.arrayContaining(["#4285F4", "#34A853", "#FBBC04", "#EA4335"]));
});
