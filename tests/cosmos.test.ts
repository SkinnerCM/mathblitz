import { describe, expect, it } from "vitest";

import {
  COSMOS_PATTERNS,
  COSMOS_REBIRTH_AT,
  COSMOS_SPAN,
  COSMOS_STRUCTURES,
  cosmosAt,
  cosmosGeneration,
  cosmosOrbit,
  cosmosPattern,
  cosmosPhase,
  cosmosSymmetry,
  cosmosUnit,
} from "../web/src/ui/streak-cosmos";

const WEIGHT_KEYS = [
  "plasma",
  "corona",
  "expand",
  "collapse",
  "hole",
  "disk",
  "jets",
  "warp",
  "rebirth",
  "lens",
  "smoke",
] as const;

describe("streak cosmos progression", () => {
  it("keeps adjacent phenomena overlapping through continuous phase changes", () => {
    const plasma = cosmosAt(125);
    expect(plasma.plasma).toBeGreaterThan(0);
    expect(plasma.corona).toBeGreaterThan(0);

    const star = cosmosAt(165);
    expect(star.expand).toBeGreaterThan(0);
    expect(star.corona).toBeGreaterThan(0);

    const collapse = cosmosAt(185);
    expect(collapse.expand).toBeGreaterThan(0);
    expect(collapse.collapse).toBeGreaterThan(0);
    expect(collapse.flow).toBeLessThanOrEqual(cosmosAt(175).flow);
    expect(cosmosAt(200).flow).toBeLessThan(0);

    const hole = cosmosAt(215);
    expect(hole.hole).toBeGreaterThan(0);
    expect(hole.disk).toBeGreaterThan(0);
    expect(hole.spin).toBeGreaterThan(collapse.spin);

    const singularity = cosmosAt(265);
    expect(singularity.warp).toBeGreaterThan(0);
    expect(singularity.lens).toBeGreaterThan(hole.lens);
  });

  it("starts a new visual generation without resetting the streak", () => {
    expect(COSMOS_REBIRTH_AT).toBe(300);
    expect(COSMOS_SPAN).toBeGreaterThan(0);
    expect(cosmosGeneration(299)).toBe(0);
    expect(cosmosGeneration(300)).toBe(1);
    expect(cosmosGeneration(300 + COSMOS_SPAN - 1)).toBe(1);
    expect(cosmosGeneration(300 + COSMOS_SPAN)).toBe(2);

    const rebirth = cosmosAt(300);
    expect(rebirth.generation).toBe(1);
    expect(rebirth.rebirth).toBeGreaterThan(0);
    expect(rebirth.seed).toBe(rebirth.generation);

    const nextGeneration = cosmosAt(300 + COSMOS_SPAN);
    expect(nextGeneration.generation).toBe(2);
    expect(nextGeneration.rebirth).toBeGreaterThanOrEqual(0);
  });

  it("is reproducible for a generation seed and varies across generations", () => {
    expect(cosmosUnit(17, 4)).toBe(cosmosUnit(17, 4));
    expect(cosmosUnit(17, 4)).not.toBe(cosmosUnit(18, 4));

    const one = cosmosAt(360, 17);
    const repeat = cosmosAt(360, 17);
    const other = cosmosAt(360, 18);
    expect(repeat).toEqual(one);
    expect(other.generation).toBe(18);
    expect(other.seed).toBe(18);
    expect(other).not.toEqual(one);
  });

  it("makes later generations structurally stranger while keeping particle controls bounded", () => {
    const generations = [1, 6, 12, 18].map((generation) => cosmosAt(COSMOS_REBIRTH_AT, generation));
    const structures = generations.map((frame) => frame.structures.join("/"));

    expect(new Set(structures).size).toBeGreaterThan(1);
    for (const frame of generations) {
      expect(frame.structures.length).toBeGreaterThan(0);
      for (const structure of frame.structures) expect(COSMOS_STRUCTURES).toContain(structure);
      expect(frame.orbit === -1 || frame.orbit === 1).toBe(true);
      expect(frame.spread).toBeGreaterThanOrEqual(0);
      expect(frame.spread).toBeLessThanOrEqual(2);
    }

    for (let index = 1; index < generations.length; index += 1) {
      expect(generations[index].exotic).toBeGreaterThanOrEqual(generations[index - 1].exotic);
      expect(generations[index].structures.length).toBeGreaterThanOrEqual(generations[index - 1].structures.length);
    }
  });

  it("folds each generation into a deterministic particle pattern contract", () => {
    const expected = [
      { generation: 1, symmetry: 4, pattern: "ring", phase: 0.5, orbit: 1 },
      { generation: 6, symmetry: 5, pattern: "spokes", phase: 0.625, orbit: -1 },
      { generation: 12, symmetry: 7, pattern: "braid", phase: 0.875, orbit: -1 },
      { generation: 18, symmetry: 6, pattern: "drift", phase: 0.75, orbit: 1 },
    ] as const;

    for (const item of expected) {
      const frame = cosmosAt(COSMOS_REBIRTH_AT, item.generation);
      expect(cosmosSymmetry(item.generation)).toBe(item.symmetry);
      expect(cosmosPattern(item.symmetry)).toBe(item.pattern);
      expect(cosmosPhase(item.symmetry)).toBe(item.phase);
      expect(cosmosOrbit(item.symmetry)).toBe(item.orbit);
      expect(frame.symmetry).toBe(item.symmetry);
      expect(frame.particlePattern).toBe(item.pattern);
      expect(frame.phase).toBe(item.phase);
      expect(frame.orbit).toBe(item.orbit);
      expect(COSMOS_PATTERNS).toContain(frame.particlePattern);
      expect(cosmosAt(COSMOS_REBIRTH_AT, item.generation)).toEqual(frame);
    }
  });

  it("keeps normalized effects bounded and finite at extreme streak values", () => {
    const samples = [0, 15, 100, 180, 200, 300, 1_000_000, Number.MAX_VALUE];
    for (const sample of samples) {
      const frame = cosmosAt(sample);
      for (const key of WEIGHT_KEYS) {
        expect(Number.isFinite(frame[key])).toBe(true);
        expect(frame[key]).toBeGreaterThanOrEqual(0);
        expect(frame[key]).toBeLessThanOrEqual(1);
      }
      expect(Number.isFinite(frame.flow)).toBe(true);
      expect(frame.flow).toBeGreaterThanOrEqual(-1);
      expect(frame.flow).toBeLessThanOrEqual(1);
      expect(Number.isFinite(frame.spin)).toBe(true);
      expect(Number.isFinite(frame.generation)).toBe(true);
      expect(Number.isFinite(frame.hue)).toBe(true);
      expect(Number.isFinite(frame.symmetry)).toBe(true);
      expect(Number.isFinite(frame.seed)).toBe(true);
      expect(Number.isFinite(frame.exotic)).toBe(true);
      expect(frame.exotic).toBeGreaterThanOrEqual(0);
      expect(frame.exotic).toBeLessThanOrEqual(1);
    }
  });
});
