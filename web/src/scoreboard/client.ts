import { supabaseConfig, supabaseConfigured } from "../config/supabase";
import {
  bestScore,
  loadPlayerName,
  normalizeName,
  postedScore,
  postedStreak,
  rememberBest,
  rememberPosted,
  rememberPostedStreak,
  savePlayerName,
} from "./username";

export {
  loadPlayerName,
  normalizeName,
  savePlayerName,
};

const REQUEST_MS = 4000;
const SCORE_CAP = 1_000_000_000_000;
const STREAK_CAP = 1_000_000;

export interface ScoreRow {
  username: string;
  score: number;
  streak: number;
}

export interface RankedScore extends ScoreRow {
  rank: number;
}

interface QueryResult {
  data: ScoreRow[] | null;
  error: unknown;
}

interface InsertResult {
  error: unknown;
}

/** The slice of the Supabase client the game and the tests both use. */
export interface ScoreboardClient {
  from(table: string): {
    select(columns?: string): {
      order(column?: string, options?: { ascending: boolean }): {
        limit(n: number): PromiseLike<QueryResult>;
      };
    };
    insert(value: ScoreRow): PromiseLike<InsertResult>;
  };
}

let injected: ScoreboardClient | null | undefined;
let liveClient: Promise<ScoreboardClient | null> | null = null;
/** Highest score and streak currently being inserted, so a second click cannot double-post them. */
const inFlight = new Map<string, { score: number; streak: number }>();

export function setScoreboardClient(client: ScoreboardClient | null): void {
  injected = client;
}

function withTimeout<T>(work: PromiseLike<T>, ms = REQUEST_MS): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("scoreboard timeout")), ms);
    Promise.resolve(work).then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

interface LiveQuery {
  from(table: string): {
    select(columns: string): {
      order(column: string, options: { ascending: boolean }): {
        limit(n: number): PromiseLike<QueryResult>;
      };
    };
    insert(value: ScoreRow): PromiseLike<InsertResult>;
  };
}

async function loadLiveClient(): Promise<ScoreboardClient | null> {
  if (!supabaseConfigured()) return null;
  const { createClient } = await import("@supabase/supabase-js");
  const supabase = createClient(supabaseConfig.url, supabaseConfig.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  }) as unknown as LiveQuery;
  return {
    from(table: string) {
      return {
        select(columns = "username, score, streak") {
          return {
            order(column = "score", options: { ascending: boolean } = { ascending: false }) {
              return {
                limit(n: number) {
                  return supabase.from(table).select(columns).order(column, options).limit(n);
                },
              };
            },
          };
        },
        insert(value: ScoreRow) {
          return supabase.from(table).insert(value);
        },
      };
    },
  };
}

async function resolveClient(): Promise<ScoreboardClient | null> {
  if (injected !== undefined) return injected;
  if (!supabaseConfigured()) return null;
  if (!liveClient) {
    liveClient = loadLiveClient().catch(() => null);
  }
  return liveClient;
}

/** True when this score is still at or above the best we have seen for that name. */
export function shouldPostScore(name: string, score: number): boolean {
  const clean = normalizeName(name);
  if (!clean || !Number.isFinite(score) || score < 0) return false;
  const value = Math.trunc(score);
  const best = bestScore(clean);
  if (value < best) return false;
  if (value > best) rememberBest(clean, value);
  return true;
}

function readCount(value: unknown, cap: number): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(cap, Math.trunc(n));
}

export function rankScores(rows: ScoreRow[]): RankedScore[] {
  const best = new Map<string, { score: number; streak: number }>();
  for (const row of rows) {
    const name = normalizeName(String(row.username));
    if (!name) continue;
    const score = readCount(row.score, SCORE_CAP);
    const streak = readCount(row.streak, STREAK_CAP);
    const prev = best.get(name);
    if (!prev) {
      best.set(name, { score, streak });
      continue;
    }
    prev.score = Math.max(prev.score, score);
    prev.streak = Math.max(prev.streak, streak);
  }
  return [...best.entries()]
    .sort((a, b) => b[1].score - a[1].score || b[1].streak - a[1].streak || a[0].localeCompare(b[0]))
    .map(([username, row], index) => ({ rank: index + 1, username, score: row.score, streak: row.streak }));
}

/** Plain columns: name, score, streak. Widths follow the rows so a phone line stays short. */
export function formatLeaderboard(rows: RankedScore[]): string {
  const lines = ["Leaderboard", "-----------", ""];
  if (rows.length === 0) {
    lines.push("Scoreboard is quiet right now.");
    return lines.join("\n");
  }
  const nameWidth = Math.max("name".length, ...rows.map((row) => row.username.length));
  const scoreWidth = Math.max("score".length, ...rows.map((row) => String(row.score).length));
  const streakWidth = Math.max("streak".length, ...rows.map((row) => String(row.streak).length));
  const gutter = " ".repeat(4);
  lines.push(
    `${gutter}${"name".padEnd(nameWidth)}  ${"score".padStart(scoreWidth)}  ${"streak".padStart(streakWidth)}`,
  );
  for (const row of rows) {
    const rank = `${String(row.rank).padStart(2)})`;
    lines.push(
      `${rank} ${row.username.padEnd(nameWidth)}  ${String(row.score).padStart(scoreWidth)}  ${String(row.streak).padStart(streakWidth)}`,
    );
  }
  return lines.join("\n");
}

export async function fetchTop(limit = 10): Promise<ScoreRow[]> {
  try {
    const client = await resolveClient();
    if (!client) return [];
    const width = Math.max(1, Math.trunc(limit) || 10);
    const { data, error } = await withTimeout(
      client
        .from("leaderboard")
        .select("username, score, streak")
        .order("score", { ascending: false })
        .limit(width),
    );
    if (error || !Array.isArray(data)) return [];
    return rankScores(data).slice(0, width).map(({ username, score, streak }) => ({ username, score, streak }));
  } catch {
    return [];
  }
}

export async function submitHighScore(name: string, score: number, streak = 0): Promise<boolean> {
  const clean = normalizeName(name);
  if (!clean || !Number.isFinite(score)) return false;
  const value = Math.min(SCORE_CAP, Math.trunc(score));
  const run = readCount(streak, STREAK_CAP);
  if (value < 0) return false;
  const flying = inFlight.get(clean);
  const scoreCeiling = Math.max(postedScore(clean), flying?.score ?? 0);
  const streakCeiling = Math.max(postedStreak(clean), flying?.streak ?? 0);
  if (value <= scoreCeiling && run <= streakCeiling) return false;
  const mark = { score: Math.max(scoreCeiling, value), streak: Math.max(streakCeiling, run) };
  inFlight.set(clean, mark);
  try {
    const client = await resolveClient();
    if (!client) return false;
    const { error } = await withTimeout(
      client.from("scores").insert({ username: clean, score: value, streak: run }),
    );
    if (error) return false;
    if (value >= postedScore(clean)) rememberPosted(clean, value);
    if (run >= postedStreak(clean)) rememberPostedStreak(clean, run);
    return true;
  } catch {
    return false;
  } finally {
    const current = inFlight.get(clean);
    if (current && current.score === mark.score && current.streak === mark.streak) inFlight.delete(clean);
  }
}
