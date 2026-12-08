import { describe, expect, it } from "vitest";

import {
  TIERS,
  applyResult,
  freshProgress,
  highestUnlocked,
  unlockedTiers,
} from "../web/src/state/progression";

describe("progression state", () => {
  it("defines the ordered tier thresholds", () => {
    expect(TIERS.map((tier) => tier.minScore)).toEqual([
      0, 400, 800, 1300, 1800,
      2400, 3000, 3700, 4500, 5400,
      6400, 7500, 8700, 10000,
    ]);
    expect(TIERS).toHaveLength(14);
  });

  it("starts at arithmetic with no score or high-water progress", () => {
    const progress = freshProgress();

    expect(progress).toMatchObject({ score: 0, highWater: 0 });
    expect(unlockedTiers(progress.highWater)).toHaveLength(1);
    expect(highestUnlocked(progress)).toEqual(unlockedTiers(progress.highWater)[0]);
  });

  it("awards 100 points and unlocks the next tier at its threshold", () => {
    const result = applyResult({ score: 300, highWater: 300 }, true);

    expect(result.delta).toBe(100);
    expect(result.progress).toEqual({ score: 400, highWater: 400 });
    expect(unlockedTiers(result.progress.highWater).map((tier) => tier.minScore)).toEqual([
      0, 400,
    ]);
  });

  it("deducts 100 points without relocking a high-water tier", () => {
    const result = applyResult({ score: 400, highWater: 800 }, false);

    expect(result.delta).toBe(-100);
    expect(result.progress).toEqual({ score: 300, highWater: 800 });
    expect(unlockedTiers(result.progress.highWater)).toHaveLength(3);
  });

  it("reports newly crossed tiers separately from the persistent progress", () => {
    const result = applyResult({ score: 790, highWater: 790 }, true);

    expect(result.progress).toEqual({ score: 890, highWater: 890 });
    expect(result.unlocked.map((tier) => tier.minScore)).toEqual([800]);
  });

  it("reports a tier once, on the first crossing, and not after the score drops and climbs back", () => {
    const first = applyResult({ score: 300, highWater: 300 }, true);
    expect(first.unlocked.map((tier) => tier.id)).toEqual(["roots"]);

    const dropped = applyResult(first.progress, false);
    expect(dropped.progress).toEqual({ score: 300, highWater: 400 });
    expect(dropped.unlocked).toEqual([]);

    const climbed = applyResult(dropped.progress, true);
    expect(climbed.progress).toEqual({ score: 400, highWater: 400 });
    expect(climbed.unlocked).toEqual([]);
  });

  it("does not mutate its input progress", () => {
    const progress = { score: 0, highWater: 0 };
    const result = applyResult(progress, true);

    expect(progress).toEqual({ score: 0, highWater: 0 });
    expect(result.progress).not.toBe(progress);
  });
});
