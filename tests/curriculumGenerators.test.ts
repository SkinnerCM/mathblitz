import { describe, expect, it } from "vitest";

import { makeProblem } from "../web/src/generators";
import { mulberry32 } from "../web/src/rng";
import { TIERS } from "../web/src/state/progression";
import type { Problem } from "../web/src/types";

function values(problem: Problem): number[] {
  return Array.isArray(problem.answer) ? problem.answer : [problem.answer];
}

function rank(rows: readonly (readonly number[])[]): number {
  if (rows.length === 0) return 0;
  const width = rows[0]?.length ?? 0;
  const work = rows.map((row) => row.slice());
  let row = 0;
  for (let col = 0; col < width && row < work.length; col += 1) {
    let pivot = row;
    for (let probe = row + 1; probe < work.length; probe += 1) {
      if (Math.abs(work[probe]?.[col] ?? 0) > Math.abs(work[pivot]?.[col] ?? 0)) pivot = probe;
    }
    if (Math.abs(work[pivot]?.[col] ?? 0) <= 1e-9) continue;
    [work[row], work[pivot]] = [work[pivot] ?? [], work[row] ?? []];
    const scale = work[row]?.[col] ?? 1;
    for (let j = col; j < width; j += 1) work[row]![j] = (work[row]![j] ?? 0) / scale;
    for (let i = 0; i < work.length; i += 1) {
      if (i === row) continue;
      const factor = work[i]?.[col] ?? 0;
      for (let j = col; j < width; j += 1) work[i]![j] = (work[i]![j] ?? 0) - factor * (work[row]![j] ?? 0);
    }
    row += 1;
  }
  return row;
}

describe("expanded curriculum generators", () => {
  it("generates finite, well-shaped problems across every difficulty band", () => {
    for (const tier of TIERS) {
      for (const solved of [0, 8, 20]) {
        for (let seed = 0; seed < 20; seed += 1) {
          const problem = makeProblem(tier.id, mulberry32(seed + solved * 101), { solved });
          expect(problem.tierId).toBe(tier.id);
          expect(problem.prompt.length, `${tier.id} prompt`).toBeGreaterThan(0);
          expect(values(problem).every(Number.isFinite), `${tier.id} seed ${seed}`).toBe(true);

          if (problem.matrix) {
            const rows = problem.matrix;
            const width = rows[0]?.length ?? 0;
            expect(rows.length).toBeGreaterThan(0);
            expect(width).toBeGreaterThan(0);
            expect(rows.every((row) => row.length === width && row.every(Number.isInteger))).toBe(true);
          }

          if (problem.upTo === "nonzero-scale") {
            expect(values(problem).length).toBeGreaterThan(0);
            expect(values(problem).some((value) => Math.abs(value) > 1e-12)).toBe(true);
          }

          if (problem.upTo === "same-span") {
            const width = problem.spanOf ?? 0;
            const answer = values(problem);
            expect(width).toBeGreaterThan(0);
            expect(answer.length % width).toBe(0);
            const basis = [];
            for (let offset = 0; offset < answer.length; offset += width) {
              basis.push(answer.slice(offset, offset + width));
            }
            expect(rank(basis)).toBe(basis.length);
          }
        }
      }
    }
  });
});
