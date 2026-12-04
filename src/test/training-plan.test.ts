import { beforeEach, describe, expect, it } from "vitest";
import {
  localDate,
  planWeek,
  readPracticePlan,
  writePracticePlan,
} from "@/lib/trainingPlan";
const routine = {
  game: "CS2" as const,
  minutes: 20,
  focus: "tracking" as const,
};
beforeEach(() => localStorage.clear());
describe("Practice plans", () => {
  it("crosses month and year boundaries without skipping local dates", () => {
    const days = planWeek("a", routine, new Date(2026, 11, 29, 23));
    expect(days.map((day) => day.date)).toEqual([
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
      "2027-01-03",
      "2027-01-04",
    ]);
    expect(localDate(new Date(2026, 0, 1))).toBe("2026-01-01");
  });
  it("keeps completed days and separates users", () => {
    writePracticePlan("a", [{ ...routine, date: "2026-12-04", done: true }]);
    const days = planWeek(
      "a",
      { ...routine, minutes: 45 },
      new Date(2026, 11, 4),
    );
    expect(days[0].done).toBe(true);
    expect(days[0].minutes).toBe(20);
    expect(days[1].minutes).toBe(45);
    expect(readPracticePlan("b")).toEqual([]);
  });
  it("rejects corrupted dates and unsupported routines", () => {
    localStorage.setItem(
      "cv-practice-plan:a",
      JSON.stringify([
        { ...routine, date: "2026-02-31", done: false },
        { ...routine, minutes: -5, date: "2026-12-04", done: false },
      ]),
    );
    expect(readPracticePlan("a")).toEqual([]);
    localStorage.setItem("cv-practice-plan:a", "broken");
    expect(readPracticePlan("a")).toEqual([]);
  });
});
