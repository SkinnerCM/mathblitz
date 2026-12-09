import { afterEach, describe, expect, it, vi } from "vitest";

import { freshProgress } from "../web/src/state/progression";
import {
  clearProgress,
  loadProgress,
  loadSingularitySeen,
  markSingularitySeen,
  saveProgress,
} from "../web/src/state/storage";

function installMemoryStorage(): void {
  const memory = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => {
      memory.set(key, value);
    },
    removeItem: (key: string) => {
      memory.delete(key);
    },
  });
}

describe("singularity memory", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps the one-time suck after a reload and a score reset", () => {
    installMemoryStorage();
    expect(loadSingularitySeen()).toBe(false);
    markSingularitySeen();
    expect(loadSingularitySeen()).toBe(true);

    const progress = freshProgress();
    progress.score = 100;
    progress.highWater = 100;
    saveProgress(progress);
    expect(clearProgress()).toEqual(freshProgress());
    expect(loadProgress().score).toBe(0);
    expect(loadSingularitySeen()).toBe(true);
  });
});
