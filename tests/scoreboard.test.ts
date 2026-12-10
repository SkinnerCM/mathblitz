import { afterEach, describe, expect, it, vi } from "vitest";

import {
  fetchTop,
  formatLeaderboard,
  loadPlayerName,
  normalizeName,
  rankScores,
  savePlayerName,
  setScoreboardClient,
  shouldPostScore,
  submitHighScore,
} from "../web/src/scoreboard/client";
import { bestStreak, noteBestStreak } from "../web/src/scoreboard/username";

type StoredRows = Array<{ username: string; score: number; streak: number }>;

function installMemoryStorage(): void {
  const memory = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => memory.set(key, value),
    removeItem: (key: string) => memory.delete(key),
  });
}

function installMockClient(rows: StoredRows = [], inserted: StoredRows = []): void {
  setScoreboardClient({
    from: () => makeQuery(rows, inserted),
  });
}

function makeQuery(rows: StoredRows, inserted: StoredRows, failure?: Error) {
  const query = {
    select: () => query,
    order: () => query,
    limit: async () => ({ data: failure ? null : rows, error: failure ?? null }),
    eq: () => query,
    insert: async (value: StoredRows[number]) => {
      if (!failure) inserted.push(value);
      return { error: failure ?? null };
    },
  };
  return query;
}

afterEach(() => {
  setScoreboardClient(null);
  vi.unstubAllGlobals();
});

describe("scoreboard player identity", () => {
  it("stores a normalized username and loads it for the next visit", () => {
    installMemoryStorage();

    expect(loadPlayerName()).toBe("");
    expect(normalizeName("  Ada Lovelace  ")).toBe("Ada Lovelace");
    savePlayerName("  Ada Lovelace  ");

    expect(loadPlayerName()).toBe("Ada Lovelace");
  });

  it("does not consider a lower score for the same player a new high", () => {
    installMemoryStorage();

    expect(shouldPostScore("Ada", 120)).toBe(true);
    savePlayerName("Ada");
    expect(shouldPostScore("Ada", 120)).toBe(true);
    expect(shouldPostScore("Ada", 80)).toBe(false);
    expect(shouldPostScore("Grace", 80)).toBe(true);
  });
});

describe("scoreboard client", () => {
  it("posts a new high score once and skips a duplicate", async () => {
    installMemoryStorage();
    const inserted: StoredRows = [];
    installMockClient([], inserted);

    await submitHighScore("Ada", 120);
    await submitHighScore("Ada", 120);

    expect(inserted).toEqual([{ username: "Ada", score: 120, streak: 0 }]);
  });

  it("posts again when the highest streak rises at the same score", async () => {
    installMemoryStorage();
    const inserted: StoredRows = [];
    installMockClient([], inserted);

    await submitHighScore("Ada", 120, 4);
    await submitHighScore("Ada", 120, 4);
    await submitHighScore("Ada", 120, 9);

    expect(inserted).toEqual([
      { username: "Ada", score: 120, streak: 4 },
      { username: "Ada", score: 120, streak: 9 },
    ]);
  });

  it("skips a concurrent duplicate while the first insert is in flight", async () => {
    installMemoryStorage();
    const inserted: StoredRows = [];
    setScoreboardClient({
      from: () => ({
        select: () => ({
          order: () => ({
            limit: async () => ({ data: [], error: null }),
          }),
        }),
        insert: async (value: { username: string; score: number; streak: number }) => {
          inserted.push(value);
          await Promise.resolve();
          return { error: null };
        },
      }),
    });

    await Promise.all([submitHighScore("Ada", 120), submitHighScore("Ada", 120)]);

    expect(inserted).toEqual([{ username: "Ada", score: 120, streak: 0 }]);
  });

  it("returns a ranked top list from the backend", async () => {
    installMemoryStorage();
    installMockClient([
      { username: "Ada", score: 120, streak: 4 },
      { username: "Ada", score: 80, streak: 11 },
      { username: "Grace", score: 100, streak: 2 },
    ]);

    await expect(fetchTop(10)).resolves.toEqual([
      { username: "Ada", score: 120, streak: 11 },
      { username: "Grace", score: 100, streak: 2 },
    ]);
    expect(formatLeaderboard([
      { rank: 1, username: "Ada", score: 120, streak: 11 },
      { rank: 2, username: "Grace", score: 100, streak: 2 },
    ])).toBe(
      [
        "Leaderboard",
        "-----------",
        "",
        "    name   score  streak",
        " 1) Ada      120      11",
        " 2) Grace    100       2",
      ].join("\n"),
    );
  });

  it("keeps the highest streak for this browser until a longer run", () => {
    installMemoryStorage();

    expect(noteBestStreak("", 6)).toBe(true);
    expect(noteBestStreak("Ada", 4)).toBe(true);
    expect(bestStreak("Ada")).toBe(6);
    expect(noteBestStreak("Ada", 9)).toBe(true);
    expect(bestStreak("Ada")).toBe(9);
    expect(noteBestStreak("Ada", 3)).toBe(false);
  });

  it("uses an empty state when Supabase is unavailable or fails", async () => {
    installMemoryStorage();
    setScoreboardClient(null);
    await expect(fetchTop()).resolves.toEqual([]);
    await expect(submitHighScore("Ada", 100)).resolves.toBe(false);

    setScoreboardClient({
      from: () => makeQuery([], [], new Error("offline")),
    });
    await expect(fetchTop()).resolves.toEqual([]);
    await expect(submitHighScore("Ada", 100)).resolves.toBe(false);
  });
});
