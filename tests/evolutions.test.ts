import { describe, expect, it } from "vitest";

import {
  bridgeFile,
  DORIAN_EVOLUTIONS,
  EVOLUTIONS,
  evolutionAssetUrl,
  evolutionIndexForLevel,
  nextLoopBoundary,
  prefetchEvolutionIndex,
  scheduleEvolution,
} from "../web/src/ui/evolutions";

describe("audio evolution selection", () => {
  it.each([
    [1, 0],
    [2, 0],
    [3, 1],
    [5, 1],
    [6, 2],
    [7, 2],
    [8, 3],
    [9, 3],
    [10, 4],
    [11, 4],
    [12, 5],
    [14, 5],
  ])("maps tier level %i to evolution %i", (level, expected) => {
    expect(evolutionIndexForLevel(level)).toBe(expected);
  });

  it("keeps the active major catalog ordered by unlock threshold", () => {
    expect(EVOLUTIONS.map(({ id }) => id)).toEqual([
      "gleam",
      "lift",
      "spire",
      "glow",
      "crest",
      "aurora",
    ]);
    expect(EVOLUTIONS.map(({ minLevel }) => minLevel)).toEqual([1, 3, 6, 8, 10, 12]);
    expect(EVOLUTIONS.every(({ file }) => file.startsWith("audio/evolutions/major/"))).toBe(true);
  });

  it("retains the Dorian catalog as a separate alternate set", () => {
    expect(DORIAN_EVOLUTIONS.map(({ id }) => id)).toEqual(["drift", "wake", "current", "depth", "horizon"]);
    expect(DORIAN_EVOLUTIONS.every(({ file }) => file.startsWith("audio/evolutions/dorian/"))).toBe(true);
  });

  it("never rewinds an evolution as the player's tier rises", () => {
    let previous = evolutionIndexForLevel(1);
    for (let level = 2; level <= 14; level += 1) {
      const current = evolutionIndexForLevel(level);
      expect(current).toBeGreaterThanOrEqual(previous);
      previous = current;
    }
  });

  it("schedules an upward bridge only when the target loop changes", () => {
    expect(scheduleEvolution(null, 1)).toEqual({ index: 0, bridgeIndex: null, waitForLoopEnd: false });
    expect(scheduleEvolution(0, 3)).toEqual({ index: 1, bridgeIndex: 1, waitForLoopEnd: true });
    expect(scheduleEvolution(1, 3)).toEqual({ index: 1, bridgeIndex: null, waitForLoopEnd: false });
    expect(scheduleEvolution(2, 8)).toEqual({ index: 3, bridgeIndex: 3, waitForLoopEnd: true });
    expect(scheduleEvolution(3, 2)).toEqual({ index: 0, bridgeIndex: null, waitForLoopEnd: true });
  });

  it("returns to gleam after the last loop and stays there", () => {
    expect(scheduleEvolution(null, 12)).toEqual({ index: 0, bridgeIndex: null, waitForLoopEnd: false });
    expect(scheduleEvolution(null, 14)).toEqual({ index: 0, bridgeIndex: null, waitForLoopEnd: false });
    expect(scheduleEvolution(0, 12)).toEqual({ index: 0, bridgeIndex: null, waitForLoopEnd: false });
    expect(scheduleEvolution(0, 14)).toEqual({ index: 0, bridgeIndex: null, waitForLoopEnd: false });
    expect(scheduleEvolution(4, 11)).toEqual({ index: 4, bridgeIndex: null, waitForLoopEnd: false });
    expect(scheduleEvolution(4, 12)).toEqual({ index: 5, bridgeIndex: 5, waitForLoopEnd: true });
    expect(scheduleEvolution(2, 14)).toEqual({ index: 5, bridgeIndex: 5, waitForLoopEnd: true });
    expect(scheduleEvolution(5, 12)).toEqual({ index: 0, bridgeIndex: null, waitForLoopEnd: true });
    expect(scheduleEvolution(5, 14)).toEqual({ index: 0, bridgeIndex: null, waitForLoopEnd: true });
  });

  it("keeps bridge and prefetch paths bounded to the catalog", () => {
    expect(bridgeFile(0)).toBeNull();
    expect(bridgeFile(1)).toBe("audio/evolutions/major/bridge-1.wav");
    expect(bridgeFile(5)).toBe("audio/evolutions/major/bridge-5.wav");
    expect(bridgeFile(6)).toBeNull();
    expect(prefetchEvolutionIndex(0)).toBe(1);
    expect(prefetchEvolutionIndex(4)).toBe(5);
    expect(prefetchEvolutionIndex(5)).toBeNull();
  });

  it("resolves assets under either a relative or hosted Vite base", () => {
    expect(evolutionAssetUrl("audio/evolutions/major/gleam.wav", "./")).toBe(
      "./audio/evolutions/major/gleam.wav",
    );
    expect(evolutionAssetUrl("/audio/evolutions/major/gleam.wav", "/mathblitz/")).toBe(
      "/mathblitz/audio/evolutions/major/gleam.wav",
    );
  });

  it("finds the next loop boundary without scheduling in the past", () => {
    expect(nextLoopBoundary(10, 10, 24)).toBe(34);
    expect(nextLoopBoundary(10, 20, 24)).toBe(34);
    expect(nextLoopBoundary(10, 34, 24)).toBe(34);
  });
});
