export type PlannedPractice = {
  date: string;
  game: "Valorant" | "CS2";
  minutes: number;
  focus: "precision" | "tracking" | "movement";
  done: boolean;
};

export function localDate(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function readPracticePlan(owner: string): PlannedPractice[] {
  try {
    const data: unknown = JSON.parse(
      localStorage.getItem("cv-practice-plan:" + owner) || "[]",
    );
    if (!Array.isArray(data)) return [];
    return data
      .filter(
        (item): item is PlannedPractice =>
          item &&
          /^\d{4}-\d{2}-\d{2}$/.test(item.date) &&
          localDate(new Date(item.date + "T12:00:00")) === item.date &&
          ["Valorant", "CS2"].includes(item.game) &&
          [10, 20, 30, 45].includes(item.minutes) &&
          ["precision", "tracking", "movement"].includes(item.focus) &&
          typeof item.done === "boolean",
      )
      .slice(-90);
  } catch {
    return [];
  }
}

export function writePracticePlan(owner: string, days: PlannedPractice[]) {
  localStorage.setItem(
    "cv-practice-plan:" + owner,
    JSON.stringify(days.slice(-90)),
  );
  window.dispatchEvent(new Event("cv-practice-plan"));
}

export function planWeek(
  owner: string,
  routine: Omit<PlannedPractice, "date" | "done">,
  start = new Date(),
) {
  const saved = new Map(readPracticePlan(owner).map((day) => [day.date, day]));
  // Calendar dates use local noon to stay on the intended day across DST changes.
  for (let i = 0; i < 7; i++) {
    const date = new Date(
      start.getFullYear(),
      start.getMonth(),
      start.getDate() + i,
      12,
    );
    const key = localDate(date);
    if (!saved.get(key)?.done)
      saved.set(key, { ...routine, date: key, done: false });
  }
  const days = [...saved.values()].sort((a, b) => a.date.localeCompare(b.date));
  writePracticePlan(owner, days);
  return days;
}
