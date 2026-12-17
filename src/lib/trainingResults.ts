export type TrainingResult = {
  id: string;
  at: string;
  mode: "flick" | "tracking";
  seconds: number;
  hits: number;
  shots: number;
  accuracy: number;
  device: "pointer" | "touch";
};
export function readTrainingResults(owner = "guest"): TrainingResult[] {
  try {
    const saved = JSON.parse(
      localStorage.getItem("cv-training-results:" + owner) || "[]",
    );
    if (!Array.isArray(saved)) return [];
    return saved
      .filter(
        (item) =>
          item &&
          typeof item.id === "string" &&
          typeof item.at === "string" &&
          Number.isFinite(Date.parse(item.at)) &&
          item.seconds === 30 &&
          Number.isInteger(item.hits) &&
          item.hits >= 0 &&
          Number.isInteger(item.shots) &&
          item.shots >= item.hits &&
          Number.isFinite(item.accuracy) &&
          item.accuracy >= 0 &&
          item.accuracy <= 100 &&
          ["pointer", "touch"].includes(item.device) &&
          ["flick", "tracking"].includes(item.mode),
      )
      .slice(-100);
  } catch {
    return [];
  }
}
export function saveTrainingResult(result: TrainingResult, owner = "guest") {
  const saved = readTrainingResults(owner);
  if (!saved.some((item) => item.id === result.id)) saved.push(result);
  localStorage.setItem(
    "cv-training-results:" + owner,
    JSON.stringify(saved.slice(-100)),
  );
}
export function replaceTarget(
  cells: number[],
  hit: number,
  random = Math.random,
): number[] {
  const available = Array.from({ length: 16 }, (_, i) => i).filter(
    (cell) => !cells.includes(cell),
  );
  const next =
    available[
      Math.min(available.length - 1, Math.floor(random() * available.length))
    ];
  return cells.map((cell) => (cell === hit ? next : cell));
}

/** Compare results only within one mode; tracking keeps its existing accuracy score. */
export function bestTrainingResult(mode:TrainingResult['mode'],owner='guest'):TrainingResult|undefined{
 return readTrainingResults(owner).filter(result=>result.mode===mode).sort((a,b)=>mode==='flick'?b.hits-a.hits||b.accuracy-a.accuracy:b.accuracy-a.accuracy)[0];
}
