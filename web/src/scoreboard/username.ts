const PLAYER_KEY = "mathblitz.player";
const BEST_KEY = "mathblitz.best";
const POSTED_KEY = "mathblitz.posted";
const BEST_STREAK_KEY = "mathblitz.bestStreak";
const POSTED_STREAK_KEY = "mathblitz.postedStreak";
/** Streaks earned before a name is chosen. */
const PENDING_STREAK = "";

/** Same shape the SQL check allows: 1–24 characters, no leading symbol. */
const NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 ._-]{0,23}$/;

export function normalizeName(raw: string): string | null {
  const name = raw.trim().replace(/\s+/g, " ");
  if (!NAME_PATTERN.test(name)) return null;
  return name;
}

function storage(): Storage | null {
  try {
    if (typeof localStorage === "undefined") return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function loadPlayerName(): string {
  try {
    const raw = storage()?.getItem(PLAYER_KEY);
    if (!raw) return "";
    return normalizeName(raw) ?? "";
  } catch {
    return "";
  }
}

export function savePlayerName(name: string): void {
  const clean = normalizeName(name);
  if (!clean) return;
  try {
    storage()?.setItem(PLAYER_KEY, clean);
  } catch {
    /* private mode still keeps the name for this sitting if the caller holds it */
  }
}

function readMap(key: string): Record<string, number> {
  try {
    const raw = storage()?.getItem(key);
    if (!raw) return {};
    const data = JSON.parse(raw) as Record<string, unknown>;
    if (!data || typeof data !== "object") return {};
    const scores: Record<string, number> = {};
    for (const [name, score] of Object.entries(data)) {
      if (typeof score !== "number" || !Number.isFinite(score)) continue;
      scores[name] = score;
    }
    return scores;
  } catch {
    return {};
  }
}

function writeMap(key: string, scores: Record<string, number>): void {
  try {
    storage()?.setItem(key, JSON.stringify(scores));
  } catch {
    /* a failed write just means the next visit may post again */
  }
}

export function bestScore(name: string): number {
  const clean = normalizeName(name);
  if (!clean) return 0;
  return readMap(BEST_KEY)[clean] ?? 0;
}

export function rememberBest(name: string, score: number): void {
  const clean = normalizeName(name);
  if (!clean || !Number.isFinite(score)) return;
  const scores = readMap(BEST_KEY);
  scores[clean] = Math.trunc(score);
  writeMap(BEST_KEY, scores);
}

export function postedScore(name: string): number {
  const clean = normalizeName(name);
  if (!clean) return 0;
  return readMap(POSTED_KEY)[clean] ?? 0;
}

export function rememberPosted(name: string, score: number): void {
  const clean = normalizeName(name);
  if (!clean || !Number.isFinite(score)) return;
  const scores = readMap(POSTED_KEY);
  scores[clean] = Math.trunc(score);
  writeMap(POSTED_KEY, scores);
}

export function bestStreak(name: string): number {
  const map = readMap(BEST_STREAK_KEY);
  const clean = normalizeName(name);
  const named = clean ? map[clean] ?? 0 : 0;
  return Math.max(named, map[PENDING_STREAK] ?? 0);
}

/** Remember a higher run. Returns true when this browser's record moved. */
export function noteBestStreak(name: string, value: number): boolean {
  if (!Number.isFinite(value)) return false;
  const next = Math.trunc(value);
  const clean = normalizeName(name) ?? PENDING_STREAK;
  const map = readMap(BEST_STREAK_KEY);
  if (next <= (map[clean] ?? 0)) return false;
  map[clean] = next;
  writeMap(BEST_STREAK_KEY, map);
  return true;
}

export function postedStreak(name: string): number {
  const clean = normalizeName(name);
  if (!clean) return 0;
  return readMap(POSTED_STREAK_KEY)[clean] ?? 0;
}

export function rememberPostedStreak(name: string, streak: number): void {
  const clean = normalizeName(name);
  if (!clean || !Number.isFinite(streak)) return;
  const streaks = readMap(POSTED_STREAK_KEY);
  streaks[clean] = Math.trunc(streak);
  writeMap(POSTED_STREAK_KEY, streaks);
}
