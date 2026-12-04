import { describe, expect, it } from "vitest";
import {
  replaceTarget,
  readTrainingResults,
  saveTrainingResult,
  type TrainingResult,
} from "@/lib/trainingResults";
import { hitTrainingTarget, gridPoint } from "@/lib/aimScene";
describe("Interactive training", () => {
  it("replaces a hit in an empty cell and keeps exactly three targets", () => {
    let cells = [5, 14, 2];
    for (let i = 0; i < 100; i++) {
      const old = [...cells];
      cells = replaceTarget(cells, cells[i % 3], () => 0.5);
      expect(cells).toHaveLength(3);
      expect(new Set(cells).size).toBe(3);
      expect(cells.filter((cell) => !old.includes(cell))).toHaveLength(1);
    }
  });
  it("uses the same hit area as the visible target", () => {
    const p = gridPoint(5),
      cursor = { x: 0.25 + p.x * 0.5, y: 0.27 + p.y * 0.37 };
    expect(hitTrainingTarget(cursor, 960, 540, 5)).toBe(true);
    expect(hitTrainingTarget({ x: 0, y: 0 }, 960, 540, 5)).toBe(false);
  });
  it("keeps results separate for each browser account and ignores malformed data", () => {
    localStorage.clear();
    const result: TrainingResult = {
      id: "one",
      at: new Date().toISOString(),
      mode: "flick",
      seconds: 30,
      hits: 3,
      shots: 4,
      accuracy: 75,
      device: "pointer",
    };
    saveTrainingResult(result, "customer-a");
    saveTrainingResult(result, "customer-a");
    expect(readTrainingResults("customer-a")).toHaveLength(1);
    expect(readTrainingResults("customer-b")).toHaveLength(0);
    localStorage.setItem(
      "cv-training-results:customer-a",
      JSON.stringify([
        result,
        { ...result, id: "bad-date", at: "invalid" },
        { ...result, id: "bad-score", accuracy: 150 },
      ]),
    );
    expect(readTrainingResults("customer-a")).toEqual([result]);
  });
});
