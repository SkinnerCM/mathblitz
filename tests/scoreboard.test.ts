import { afterEach, describe, expect, it, vi } from "vitest";

import {
  fetchTop,
  loadPlayerName,
  normalizeName,
  rankScores,
  savePlayerName,
  setScoreboardClient,
  shouldPostScore,
  submitHighScore,
} from "../web/src/scoreboard/client";

type StoredRows = Array<{ username: string; score: number }>;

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
    insert: async (value: { username: string; score: number }) => {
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

    expect(inserted).toEqual([{ username: "Ada", score: 120 }]);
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
        insert: async (value: { username: string; score: number }) => {
          inserted.push(value);
          await Promise.resolve();
          return { error: null };
        },
      }),
    });

    await Promise.all([submitHighScore("Ada", 120), submitHighScore("Ada", 120)]);

    expect(inserted).toEqual([{ username: "Ada", score: 120 }]);
  });

  it("returns a ranked top list from the backend", async () => {
    installMemoryStorage();
    installMockClient([
      { username: "Ada", score: 120 },
      { username: "Grace", score: 100 },
    ]);

    await expect(fetchTop(10)).resolves.toEqual([
      { username: "Ada", score: 120 },
      { username: "Grace", score: 100 },
    ]);
    expect(rankScores([
      { username: "Ada", score: 120 },
      { username: "Grace", score: 100 },
    ])).toEqual([
      { rank: 1, username: "Ada", score: 120 },
      { rank: 2, username: "Grace", score: 100 },
    ]);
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
