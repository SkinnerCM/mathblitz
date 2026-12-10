import { describe, expect, it } from "vitest";

import {
  TIERS,
  applyResult,
  clearsToAdvance,
  freshProgress,
  highestUnlocked,
  pointsFor,
  tierIsOpen,
  unlockedTiers,
  withFullUnlock,
} from "../web/src/state/progression";

describe("progression state", () => {
  it("doubles the points at each topic and raises the next bar by that many clears", () => {
    expect(TIERS).toHaveLength(21);
    expect(pointsFor(1)).toBe(100);
    expect(pointsFor(2)).toBe(200);
    expect(pointsFor(10)).toBe(51200);
    expect(clearsToAdvance(1)).toBe(50);
    expect(clearsToAdvance(2)).toBe(6);
    expect(clearsToAdvance(3)).toBe(8);
    expect(clearsToAdvance(14)).toBe(30);
    expect(clearsToAdvance(19)).toBe(40);
    expect(clearsToAdvance(20)).toBe(42);

    let score = 0;
    for (const tier of TIERS) {
      expect(tier.minScore).toBe(score);
      if (tier.level < TIERS.length) score += pointsFor(tier.level) * clearsToAdvance(tier.level);
    }
    expect(TIERS[1].minScore).toBe(5000);
    expect(TIERS[2].minScore).toBe(6200);
    expect(TIERS[9].minScore).toBe(926200);
    expect(TIERS[13].minScore).toBeGreaterThan(20_000_000);
    expect(TIERS.slice(14).map((tier) => tier.minScore)).toEqual([
      45_875_400,
      98_304_200,
      209_715_400,
      445_645_000,
      943_718_600,
      1_992_294_600,
      4_194_304_200,
    ]);
  });

  it("starts at arithmetic with no score or solves", () => {
    const progress = freshProgress();

    expect(progress).toEqual({ score: 0, highWater: 0, solved: {} });
    expect(unlockedTiers(progress)).toHaveLength(1);
    expect(highestUnlocked(progress).id).toBe("arithmetic");
  });

  it("awards 100 for arithmetic and opens roots only after fifty solves and the score bar", () => {
    let progress = freshProgress();
    for (let count = 0; count < 49; count += 1) {
      progress = applyResult(progress, true, "arithmetic").progress;
    }
    expect(progress.score).toBe(4900);
    expect(unlockedTiers(progress).map((tier) => tier.id)).toEqual(["arithmetic"]);

    const opened = applyResult(progress, true, "arithmetic");
    expect(opened.delta).toBe(100);
    expect(opened.progress.score).toBe(5000);
    expect(opened.progress.solved.arithmetic).toBe(50);
    expect(opened.unlocked.map((tier) => tier.id)).toEqual(["roots"]);
  });

  it("does not let an arithmetic grind open anything past roots", () => {
    const progress = {
      score: 5_000_000,
      highWater: 5_000_000,
      solved: { arithmetic: 50_000 },
    };

    expect(unlockedTiers(progress).map((tier) => tier.id)).toEqual(["arithmetic", "roots"]);
    expect(tierIsOpen(progress, TIERS.find((tier) => tier.id === "linear-algebra")!)).toBe(false);
    expect(tierIsOpen(progress, TIERS.find((tier) => tier.id === "algebra-2")!)).toBe(false);
  });

  it("keeps algebra 2 locked until algebra 1 has been solved, even with the score", () => {
    const algebra2 = TIERS.find((tier) => tier.id === "algebra-2")!;
    const progress = {
      score: algebra2.minScore,
      highWater: algebra2.minScore,
      solved: { "algebra-1": 0 },
    };

    expect(tierIsOpen(progress, algebra2)).toBe(false);
  });

  it("opens the next topic when the previous one has enough correct answers and the score has arrived", () => {
    let progress = freshProgress();
    for (let count = 0; count < 50; count += 1) progress = applyResult(progress, true, "arithmetic").progress;
    for (let count = 0; count < 5; count += 1) progress = applyResult(progress, true, "roots").progress;
    expect(highestUnlocked(progress).id).toBe("roots");

    const opened = applyResult(progress, true, "roots");
    expect(opened.delta).toBe(200);
    expect(opened.progress.solved.roots).toBe(6);
    expect(opened.unlocked.map((tier) => tier.id)).toEqual(["pre-algebra"]);
    expect(highestUnlocked(opened.progress).id).toBe("pre-algebra");
  });

  it("deducts the topic's own points without relocking a proved topic", () => {
    const progress = {
      score: 6200,
      highWater: 6200,
      solved: { arithmetic: 50, roots: 6 },
    };
    const result = applyResult(progress, false, "roots");

    expect(result.delta).toBe(-200);
    expect(result.progress.score).toBe(6000);
    expect(result.progress.highWater).toBe(6200);
    expect(result.progress.solved.roots).toBe(6);
    expect(unlockedTiers(result.progress).map((tier) => tier.id)).toEqual([
      "arithmetic",
      "roots",
      "pre-algebra",
    ]);
    expect(result.unlocked).toEqual([]);
  });

  it("reports a tier once, on the first crossing, and not after the score drops and climbs back", () => {
    let progress = freshProgress();
    for (let count = 0; count < 49; count += 1) progress = applyResult(progress, true, "arithmetic").progress;
    const first = applyResult(progress, true, "arithmetic");
    expect(first.unlocked.map((tier) => tier.id)).toEqual(["roots"]);

    const dropped = applyResult(first.progress, false, "arithmetic");
    expect(dropped.progress.highWater).toBe(5000);
    expect(dropped.unlocked).toEqual([]);

    const climbed = applyResult(dropped.progress, true, "arithmetic");
    expect(climbed.unlocked).toEqual([]);
  });

  it("does not mutate its input progress", () => {
    const progress = freshProgress();
    const result = applyResult(progress, true, "arithmetic");

    expect(progress).toEqual({ score: 0, highWater: 0, solved: {} });
    expect(result.progress).not.toBe(progress);
    expect(result.progress.solved).not.toBe(progress.solved);
  });

  it("can open every topic for a test session", () => {
    const progress = withFullUnlock(freshProgress());
    expect(unlockedTiers(progress)).toHaveLength(TIERS.length);
    expect(highestUnlocked(progress).id).toBe("abstract-algebra-groups");
  });
});
