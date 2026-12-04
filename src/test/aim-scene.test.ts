import { describe, it, expect } from "vitest";
import { getDrillState, FIRE_TIME, SHOT_INTERVAL, gridPoint } from "@/lib/aimScene";

describe("Aim drill target lifecycle", () => {
  it("uses at most three distinct live targets drawn from sixteen cells", () => {
    const cells = new Set<number>();
    for (let frame = 0; frame < 1800; frame++) {
      const state = getDrillState(frame / 60);
      expect(state.targets.length).toBeLessThanOrEqual(3);
      expect(new Set(state.targets.map(item => item.cell)).size).toBe(state.targets.length);
      for (const item of state.targets) {
        expect(item.cell).toBeGreaterThanOrEqual(0);
        expect(item.cell).toBeLessThan(16);
        cells.add(item.cell);
      }
    }
    expect(cells.size).toBe(16);
    expect(new Set([...cells].map(cell => gridPoint(cell).x)).size).toBe(4);
    expect(new Set([...cells].map(cell => gridPoint(cell).y)).size).toBe(4);
  });
  it("replaces a hit target in a previously empty position", () => {
    for (let turn = 0; turn < 32; turn++) {
      const before = getDrillState(turn * SHOT_INTERVAL + FIRE_TIME - .02);
      const during = getDrillState(turn * SHOT_INTERVAL + FIRE_TIME + .04);
      const after = getDrillState(turn * SHOT_INTERVAL + FIRE_TIME + .23);
      expect(before.targets).toHaveLength(3);
      expect(during.targets).toHaveLength(2);
      expect(after.targets).toHaveLength(3);
      const original = before.targets.map(item => item.cell);
      expect(after.targets.filter(item => !original.includes(item.cell))).toHaveLength(1);
    }
  });
  it("centres the crosshair on the target before each shot", () => {
    for (let turn = 0; turn < 32; turn++) {
      const state = getDrillState(turn * SHOT_INTERVAL + FIRE_TIME + .01);
      expect(state.cursor.x).toBeCloseTo(state.target.x);
      expect(state.cursor.y).toBeCloseTo(state.target.y);
    }
  });
});
