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
  type Progress,
} from "../web/src/state/progression";

describe("progression state", () => {
  it("doubles the points at each topic and raises the next bar by that many clears", () => {
    expect(TIERS).toHaveLength(36);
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
      45_879_800,
      98_308_600,
      209_719_800,
      445_649_400,
      943_723_000,
      1_992_299_000,
      4_194_308_600,
      8_808_043_000,
      18_454_942_200,
      38_587_601_400,
      80_530_641_400,
      167_772_164_600,
      348_966_097_400,
      724_775_735_800,
      1_503_238_558_200,
      3_113_851_294_200,
      6_442_450_948_600,
      13_314_398_622_200,
      27_487_790_699_000,
      56_693_568_311_800,
      116_823_110_455_800,
      240_518_168_580_600,
    ]);
  });

  it("starts at arithmetic with no score or solves", () => {
    const progress = freshProgress();

    expect(progress).toEqual({ score: 0, highWater: 0, solved: {} });
    expect(unlockedTiers(progress)).toHaveLength(1);
    expect(highestUnlocked(progress).id).toBe("arithmetic");
  });

  it("awards 100 for arithmetic and opens number foundations only after fifty solves and the score bar", () => {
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
    expect(opened.unlocked.map((tier) => tier.id)).toEqual(["number-foundations"]);
  });

  it("does not let an arithmetic grind open anything past number foundations", () => {
    const progress = {
      score: 5_000_000,
      highWater: 5_000_000,
      solved: { arithmetic: 50_000 },
    };

    expect(unlockedTiers(progress).map((tier) => tier.id)).toEqual(["arithmetic", "number-foundations"]);
    expect(tierIsOpen(progress, TIERS.find((tier) => tier.id === "number-sets")!)).toBe(false);
    expect(tierIsOpen(progress, TIERS.find((tier) => tier.id === "roots")!)).toBe(false);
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
    for (let count = 0; count < 5; count += 1) progress = applyResult(progress, true, "number-foundations").progress;
    expect(highestUnlocked(progress).id).toBe("number-foundations");

    const opened = applyResult(progress, true, "number-foundations");
    expect(opened.delta).toBe(200);
    expect(opened.progress.solved["number-foundations"]).toBe(6);
    expect(opened.unlocked.map((tier) => tier.id)).toEqual(["number-sets"]);
    expect(highestUnlocked(opened.progress).id).toBe("number-sets");
  });

  it("deducts the topic's own points without relocking a proved topic", () => {
    const progress = {
      score: 17400,
      highWater: 17400,
      solved: { arithmetic: 50, "number-foundations": 6, "number-sets": 8, roots: 10 },
    };
    const result = applyResult(progress, false, "roots");

    expect(result.delta).toBe(-800);
    expect(result.progress.score).toBe(16600);
    expect(result.progress.highWater).toBe(17400);
    expect(result.progress.solved.roots).toBe(10);
    expect(unlockedTiers(result.progress).map((tier) => tier.id)).toEqual([
      "arithmetic",
      "number-foundations",
      "number-sets",
      "roots",
      "pre-algebra",
    ]);
    expect(result.unlocked).toEqual([]);
  });

  it("reports a tier once, on the first crossing, and not after the score drops and climbs back", () => {
    let progress = freshProgress();
    for (let count = 0; count < 49; count += 1) progress = applyResult(progress, true, "arithmetic").progress;
    const first = applyResult(progress, true, "arithmetic");
    expect(first.unlocked.map((tier) => tier.id)).toEqual(["number-foundations"]);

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
    expect(highestUnlocked(progress).id).toBe("partial-differential-equations");
  });
});

/** Every topic before `id` cleared, as a save from before the four subjects were inserted would have it. */
function oldSaveThrough(id: string, extra: Record<string, number>, oldOrder: readonly string[]): Progress {
  const solved: Record<string, number> = {};
  for (const [index, topic] of oldOrder.entries()) {
    if (topic === id) break;
    solved[topic] = clearsToAdvance(index + 1);
  }
  Object.assign(solved, extra);
  // The pre-insert minScore of `id` in the old 21-topic ladder is the same as the minScore at that old level now.
  const oldLevel = oldOrder.indexOf(id) + 1;
  const bar = TIERS[oldLevel - 1]!.minScore;
  return { score: bar, highWater: bar, solved: solved as Progress["solved"] };
}

const OLD_ORDER = [
  "arithmetic", "roots", "pre-algebra", "algebra-1", "algebra-2", "geometry", "trigonometry",
  "precalculus", "calculus", "linear-algebra", "multivariable", "vector-calculus",
  "differential-equations", "probability", "intermediate-linear-algebra", "convex-optimization",
  "statistics", "tensors", "matrix-calculus", "point-set-topology", "abstract-algebra-groups",
] as const;

function open(progress: Progress): string[] {
  return unlockedTiers(progress).map((tier) => tier.id);
}

describe("integrated advanced subjects and old saves", () => {
  it("places number foundations at level 2 and the four subjects just after that shift", () => {
    const level = (id: string) => TIERS.find((tier) => tier.id === id)?.level;
    expect(level("number-foundations")).toBe(2);
    expect(level("number-sets")).toBe(3);
    expect(level("roots")).toBe(4);
    expect(level("discrete-math")).toBe(11);
    expect(level("combinatorics")).toBe(12);
    expect(level("calculus")).toBe(13);
    expect(level("differential-geometry")).toBe(17);
    expect(level("complex-analysis")).toBe(19);
    expect(level("probability")).toBe(20);
    expect(level("stochastic-processes")).toBe(24);
    expect(level("tensor-calculus")).toBe(26);
    expect(level("matrix-calculus")).toBe(27);
    expect(level("general-topology")).toBe(29);
    expect(level("differential-topology")).toBe(30);
    expect(level("abstract-algebra-groups")).toBe(31);
    expect(level("algebraic-geometry")).toBe(32);
    expect(level("quantum-mechanics")).toBe(33);
    expect(level("algebraic-topology")).toBe(34);
    expect(level("real-analysis")).toBe(35);
    expect(level("partial-differential-equations")).toBe(36);
  });

  it("makes a fresh player clear precalculus, then discrete math, before calculus", () => {
    const precalc = TIERS.find((tier) => tier.id === "precalculus")!;
    const discrete = TIERS.find((tier) => tier.id === "discrete-math")!;
    const solved: Record<string, number> = {};
    for (const tier of TIERS.slice(0, precalc.level)) solved[tier.id] = clearsToAdvance(tier.level);
    const atDiscrete: Progress = { score: discrete.minScore, highWater: discrete.minScore, solved };
    expect(highestUnlocked(atDiscrete).id).toBe("discrete-math");
    expect(open(atDiscrete)).not.toContain("calculus");
  });

  it("does not lock an old save that was part-way through calculus", () => {
    const progress = oldSaveThrough("calculus", { calculus: 5 }, OLD_ORDER);
    const ids = open(progress);
    expect(ids).toContain("calculus");
    expect(ids).toContain("discrete-math");
    expect(ids).toContain("combinatorics");
    expect(ids).not.toContain("linear-algebra");
  });

  it("does not lock an old save that had reached probability", () => {
    const progress = oldSaveThrough("probability", { probability: 1 }, OLD_ORDER);
    const ids = open(progress);
    for (const id of ["discrete-math", "combinatorics", "calculus", "vector-calculus", "differential-geometry",
      "differential-equations", "complex-analysis", "probability"]) {
      expect(ids, id).toContain(id);
    }
    expect(ids).not.toContain("intermediate-linear-algebra");
  });

  it("keeps an old save's later topics open after a wrong answer on a grandfathered topic", () => {
    const progress = oldSaveThrough("probability", { probability: 1 }, OLD_ORDER);
    const after = applyResult(progress, false, "discrete-math").progress;
    expect(open(after)).toContain("probability");
  });

  it("grandfathers nothing for a fresh save", () => {
    expect(open(freshProgress())).toEqual(["arithmetic"]);
  });
});
