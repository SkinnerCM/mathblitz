import { freshProgress, TIERS, type Progress } from "./progression";

const KEY = "mathblitz.v1";
/** Survives a score reset. The suck is once for this browser, not once per topic. */
const SINGULARITY_KEY = "mathblitz.singularity";

function readSolved(value: unknown): Progress["solved"] {
  const solved: Progress["solved"] = {};
  if (!value || typeof value !== "object") return solved;
  const record = value as Record<string, unknown>;
  for (const tier of TIERS) {
    const count = record[tier.id];
    if (typeof count !== "number" || !Number.isFinite(count) || count <= 0) continue;
    solved[tier.id] = Math.trunc(count);
  }
  return solved;
}

let persistProgress = true;

/** Keep the stored score. Later saves in this tab do not replace it. */
export function keepSavedProgress(): void {
  persistProgress = false;
}

/** False for a fresh unsaved run, including test mode. Those scores stay off the board. */
export function progressIsPersisted(): boolean {
  return persistProgress;
}

export function loadProgress(): Progress {
  try {
    if (typeof localStorage === "undefined") return freshProgress();
    const raw = localStorage.getItem(KEY);
    if (!raw) return freshProgress();
    const data = JSON.parse(raw) as { score?: unknown; highWater?: unknown; solved?: unknown };
    if (typeof data.score !== "number" || typeof data.highWater !== "number") return freshProgress();
    if (!Number.isFinite(data.score) || !Number.isFinite(data.highWater)) return freshProgress();
    const score = Math.trunc(data.score);
    const highWater = Math.max(Math.trunc(data.highWater), score);
    return { score, highWater, solved: readSolved(data.solved) };
  } catch {
    return freshProgress();
  }
}

export function saveProgress(progress: Progress): void {
  if (!persistProgress) return;
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(KEY, JSON.stringify({
      score: progress.score,
      highWater: progress.highWater,
      solved: progress.solved,
    }));
  } catch {
    /* private mode and full storage still leave the in-memory game playable */
  }
}

export function loadSingularitySeen(): boolean {
  try {
    if (typeof localStorage === "undefined") return false;
    return localStorage.getItem(SINGULARITY_KEY) === "1";
  } catch {
    return false;
  }
}

export function markSingularitySeen(): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(SINGULARITY_KEY, "1");
  } catch {
    /* private mode still keeps the in-memory latch for this sitting */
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
