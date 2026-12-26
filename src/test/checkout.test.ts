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
    expect(selectionPrice(selection, false).total).toBeCloseTo(61, 2);
  });

  it.each([2,2,4,5,5,5,5,5,5,6,6,7,9,9,13,16,18,27,35,41,45,59,74].map((price,index)=>({price,index})))("quotes Valorant division $index at €$price on the server", ({price,index}) => {
    const selection=readSelection('game=valorant&service=rank&from='+index+'&to='+(index+1));
    expect(selectionPrice(selection,false).total).toBeCloseTo(price,2);
  });

  it("derives bundle comparison totals from the Valorant step prices", () => {
    for (const [from,to,total] of [[0,6,23],[6,12,34],[9,15,50]]) {
      expect(selectionPrice(readSelection('game=valorant&service=rank&from='+from+'&to='+to),false).total).toBeCloseTo(total,2);
    }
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
