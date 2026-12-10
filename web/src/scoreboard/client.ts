import { supabaseConfig, supabaseConfigured } from "../config/supabase";
import {
  bestScore,
  loadPlayerName,
  normalizeName,
  postedScore,
  rememberBest,
  rememberPosted,
  savePlayerName,
} from "./username";

export {
  loadPlayerName,
  normalizeName,
  savePlayerName,
};

const REQUEST_MS = 4000;
const SCORE_CAP = 1_000_000_000_000;

export interface ScoreRow {
  username: string;
  score: number;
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
/** Highest score currently being inserted, so a second click cannot double-post it. */
const inFlight = new Map<string, number>();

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
        select(columns = "username, score") {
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

export function rankScores(rows: ScoreRow[]): RankedScore[] {
  const best = new Map<string, number>();
  for (const row of rows) {
    const name = normalizeName(String(row.username));
    const score = Number(row.score);
    if (!name || !Number.isFinite(score) || score < 0) continue;
    const value = Math.trunc(score);
    const prev = best.get(name);
    if (prev === undefined || value > prev) best.set(name, value);
  }
  return [...best.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([username, score], index) => ({ rank: index + 1, username, score }));
}

export async function fetchTop(limit = 10): Promise<ScoreRow[]> {
  try {
    const client = await resolveClient();
    if (!client) return [];
    const width = Math.max(1, Math.trunc(limit) || 10);
    const { data, error } = await withTimeout(
      client
        .from("leaderboard")
        .select("username, score")
        .order("score", { ascending: false })
        .limit(width),
    );
    if (error || !Array.isArray(data)) return [];
    return rankScores(data).slice(0, width).map(({ username, score }) => ({ username, score }));
  } catch {
    return [];
  }
}

export async function submitHighScore(name: string, score: number): Promise<boolean> {
  const clean = normalizeName(name);
  if (!clean || !Number.isFinite(score)) return false;
  const value = Math.trunc(score);
  if (value < 0 || value > SCORE_CAP) return false;
  if (value <= Math.max(postedScore(clean), inFlight.get(clean) ?? 0)) return false;
  inFlight.set(clean, value);
  try {
    const client = await resolveClient();
    if (!client) return false;
    const { error } = await withTimeout(
      client.from("scores").insert({ username: clean, score: value }),
    );
    if (error) return false;
    rememberPosted(clean, value);
    return true;
  } catch {
    return false;
  } finally {
    if (inFlight.get(clean) === value) inFlight.delete(clean);
  }
}
