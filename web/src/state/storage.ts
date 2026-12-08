import { freshProgress, type Progress } from "./progression";

const KEY = "mathblitz.v1";

let persistProgress = true;

/** Keep the stored score. Later saves in this tab do not replace it. */
export function keepSavedProgress(): void {
  persistProgress = false;
}

export function loadProgress(): Progress {
  try {
    if (typeof localStorage === "undefined") return freshProgress();
    const raw = localStorage.getItem(KEY);
    if (!raw) return freshProgress();
    const data = JSON.parse(raw) as { score?: unknown; highWater?: unknown };
    if (typeof data.score !== "number" || typeof data.highWater !== "number") return freshProgress();
    if (!Number.isFinite(data.score) || !Number.isFinite(data.highWater)) return freshProgress();
    const score = Math.trunc(data.score);
    const highWater = Math.max(Math.trunc(data.highWater), score);
    return { score, highWater };
  } catch {
    return freshProgress();
  }
}

export function saveProgress(progress: Progress): void {
  if (!persistProgress) return;
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(KEY, JSON.stringify({ score: progress.score, highWater: progress.highWater }));
  } catch {
    /* private mode and full storage still leave the in-memory game playable */
  }
}

export function clearProgress(): Progress {
  if (!persistProgress) return freshProgress();
  try {
    if (typeof localStorage !== "undefined") localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  return freshProgress();
}
