import { describe, expect, it } from "vitest";
import { checkoutOrigin } from "../../supabase/functions/_shared/checkoutOrigin";

describe("Trusted checkout return origin", () => {
  const site = "https://preview.example.com";
  it("returns the original browser when its exact origin is allowed", () => {
    expect(
      checkoutOrigin(
        "http://127.0.0.1:8175",
        site,
        "http://127.0.0.1:8175,http://127.0.0.1:8176",
      ),
    ).toBe("http://127.0.0.1:8175");
    expect(checkoutOrigin(site, site)).toBe(site);
  });
  it("rejects unrelated hosts, suffix lookalikes and opaque origins", () => {
    for (const origin of [
      "https://evil.example",
      site + ".evil.example",
      "null",
      null,
    ])
      expect(checkoutOrigin(origin, site, "http://127.0.0.1:8175")).toBe(site);
  });
  it("never falls back to an untrusted caller when site configuration is missing", () => {
    expect(() => checkoutOrigin(site, undefined)).toThrow();
    expect(() => checkoutOrigin(site, "javascript:alert(1)")).toThrow();
  });
});
