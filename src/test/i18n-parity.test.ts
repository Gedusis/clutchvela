import { describe, expect, it } from "vitest";
import { LANGUAGES } from "@/i18n/config";
import { TRANSLATIONS } from "@/i18n/translations";
import type { DictNode } from "@/i18n/dicts/types";

/** Flatten a nested dictionary into dot-paths so we can diff languages. */
function paths(node: DictNode, prefix = ""): string[] {
  return Object.entries(node).flatMap(([k, v]) =>
    typeof v === "string" ? [`${prefix}${k}`] : paths(v, `${prefix}${k}.`),
  );
}

const english = paths(TRANSLATIONS.en).sort();

describe("i18n dictionaries stay in sync", () => {
  it("has a non-trivial English dictionary", () => {
    expect(english.length).toBeGreaterThan(50);
  });

  for (const lang of LANGUAGES.filter((l) => l.code !== "en")) {
    it(`${lang.label} covers every English key`, () => {
      const translated = new Set(paths(TRANSLATIONS[lang.code]));
      const missing = english.filter((p) => !translated.has(p));
      expect(missing, `Missing ${lang.code} keys:\n${missing.join("\n")}`).toEqual([]);
    });

    it(`${lang.label} has no keys unknown to English`, () => {
      const extra = paths(TRANSLATIONS[lang.code]).filter((p) => !english.includes(p));
      expect(extra, `Unknown ${lang.code} keys:\n${extra.join("\n")}`).toEqual([]);
    });
  }
});

it("advertises the standard booster share before Stripe fees in every locale", () => {
  for (const {code} of LANGUAGES) {
    const perks = TRANSLATIONS[code].becomeBooster as DictNode;
    expect(perks.perk1Title).toMatch(/^60\s?%/);
    expect(perks.perk1Body).toContain("Stripe");
  }
});

it("uses the current support brand in every locale", () => {
  for (const {code} of LANGUAGES) {
    const dictionary = TRANSLATIONS[code];
    expect((dictionary.support as DictNode).title).toContain("ClutchVela");
    expect(JSON.stringify(dictionary)).not.toMatch(/elo[ -]?kings|\bEKB\b/i);
  }
});
