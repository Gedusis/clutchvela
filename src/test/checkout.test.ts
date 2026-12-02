import { describe, expect, it } from "vitest";
import {
  readSelection,
  selectionPrice,
} from "../../supabase/functions/_shared/selection";
import { applyMembershipDiscounts } from "@/lib/membership";

describe("Checkout quotes", () => {
  it("limits Specific Agent to Valorant", () => {
    expect(() => readSelection("game=cs2&service=rank&fromRating=5000&toRating=6000&addons=specific-agent")).toThrow();
    expect(readSelection("game=valorant&service=rank&from=1&to=2&addons=specific-agent").input.addOns).toEqual(["specific-agent"]);
  });

  it("uses the listed Diamond 1 to Ascendant 1 price", () => {
    const selection = readSelection("game=valorant&service=rank&from=15&to=18");
    expect(selectionPrice(selection, false).total).toBeCloseTo(60.3, 2);
  });

  it("charges the selected numeric Premier range", () => {
    const quote = (end: number) =>
      selectionPrice(
        readSelection("game=cs2&service=rank&fromRating=5000&toRating=" + end),
        false,
      ).total;
    expect(quote(8500)).toBeGreaterThan(quote(6000));
    expect(() => quote(100)).toThrow();
  });

  it("honours the selected bundle and its exact rank endpoints", () => {
    const query = "game=valorant&service=rank&bundle=iron-silver&from=0&to=";
    expect(selectionPrice(readSelection(query + "6"), false).total).toBe(20);
    expect(() => readSelection(query + "18")).toThrow();
  });

  it("leaves the priority fee outside the membership discount", () => {
    const breakdown = applyMembershipDiscounts({
      subtotal: 105,
      isMember: true,
      membershipTier: 2,
      flatFee: 5,
    });
    expect(breakdown.total).toBe(95);
  });
});
