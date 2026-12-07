import { describe, expect, it } from "vitest";

import { mulberry32 } from "../web/src/rng";
import {
  makeProblem,
  validateArithmeticOptions,
} from "../web/src/generators";
import { gradeAnswer } from "../web/src/check";
import { TIERS } from "../web/src/state/progression";
import type { Problem } from "../web/src/types";

const arithmeticOptions = [
  { op: "add" as const, digits: 2 },
  { op: "sub" as const, digits: 2 },
  { op: "mul" as const, digits: 2 },
  { op: "div" as const, dividendDigits: 3, divisorDigits: 2 },
];

function answerValues(problem: Problem): number[] {
  return Array.isArray(problem.answer) ? problem.answer : [problem.answer];
}

describe("tier generators", () => {
  it("exposes ten ordered tiers", () => {
    expect(TIERS.map((tier) => tier.id)).toEqual([
      "arithmetic", "roots", "pre-algebra", "algebra-1", "algebra-2",
      "geometry", "trigonometry", "precalculus", "calculus", "linear-algebra",
    ]);
    expect(TIERS.map((tier) => tier.minScore)).toEqual([
      0, 400, 800, 1300, 1800,
      2400, 3000, 3700, 4500, 5400,
    ]);
  });

  it("keeps every tier deterministic with an injected RNG", () => {
    for (const tier of TIERS) {
      const first = makeProblem(tier.id, mulberry32(1059));
      const second = makeProblem(tier.id, mulberry32(1059));

      expect(second).toEqual(first);
      expect(first.prompt.length).toBeGreaterThan(0);
      expect(typeof first.tolerance).toBe("number");
      expect(first.tolerance).toBeGreaterThanOrEqual(0);
    }
  });

  it("validates arithmetic options and generates exact integer answers", () => {
    for (const options of arithmeticOptions) {
      expect(validateArithmeticOptions(options)).toBeNull();

      for (let seed = 0; seed < 12; seed += 1) {
        const problem = makeProblem("arithmetic", mulberry32(seed), options);
        expect(Array.isArray(problem.answer)).toBe(false);
        expect(Number.isInteger(problem.answer)).toBe(true);
      }
    }

    expect(validateArithmeticOptions({ op: "div", dividendDigits: 1, divisorDigits: 1 })).not.toBeNull();
    expect(validateArithmeticOptions({ op: "div", dividendDigits: 2, divisorDigits: 3 })).not.toBeNull();
  });

  it("adds visual specs to the richer geometry-through-linear-algebra tiers", () => {
    for (const tier of TIERS.slice(5)) {
      expect(makeProblem(tier.id, mulberry32(tier.minScore)).visual).toBeDefined();
    }
  });

  it("labels generated non-integer answers with a format", () => {
    for (const tier of TIERS) {
      for (let seed = 0; seed < 12; seed += 1) {
        const problem = makeProblem(tier.id, mulberry32(seed));
        if (answerValues(problem).some((answer) => !Number.isInteger(answer))) {
          expect(problem.formatHint ?? problem.prompt.toLowerCase()).toMatch(
            /round|decimal|fraction|comma|vector|precision/,
          );
        }
      }
    }
  });
});

describe("answer checking", () => {
  it("accepts exact and tolerance-equivalent numeric answers", () => {
    const problem: Problem = {
      tierId: "roots",
      prompt: "Round to 2 decimals: √2",
      answer: 1.41,
      tolerance: 0.01,
      formatHint: "round to 2 decimals",
    };

    expect(gradeAnswer(problem, "1.41")).toBe("correct");
    expect(gradeAnswer(problem, "1.405")).toBe("correct");
    expect(gradeAnswer(problem, "1.6")).toBe("incorrect");
    expect(gradeAnswer(problem, "not a number")).toBe("invalid");
  });

  it("accepts fractions and comma-separated vector answers", () => {
    const scalar: Problem = {
      tierId: "roots",
      prompt: "Enter a fraction",
      answer: 0.5,
      tolerance: 0,
      formatHint: "fraction",
    };
    const vector: Problem = {
      tierId: "linear-algebra",
      prompt: "Compute the matrix-vector product; enter a comma-separated vector",
      answer: [4, -2],
      tolerance: 0,
      formatHint: "comma-separated vector",
    };

    expect(gradeAnswer(scalar, "1/2")).toBe("correct");
    expect(gradeAnswer(scalar, ".5")).toBe("correct");
    expect(gradeAnswer(vector, "4, -2")).toBe("correct");
    expect(gradeAnswer(vector, "4, 2")).toBe("incorrect");
    expect(gradeAnswer(vector, "4")).toBe("incorrect");
  });
});
