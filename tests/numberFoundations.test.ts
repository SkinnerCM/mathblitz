import { describe, expect, it } from "vitest";

import { gradeAnswer } from "../web/src/check";
import { makeProblem } from "../web/src/generators";
import { mulberry32 } from "../web/src/rng";
import { tierById } from "../web/src/state/progression";
import type { Problem } from "../web/src/types";

function gcd(left: number, right: number): number {
  let a = Math.abs(left);
  let b = Math.abs(right);
  while (b !== 0) {
    const next = a % b;
    a = b;
    b = next;
  }
  return a || 1;
}

function factorList(n: number): number[] {
  const found: number[] = [];
  for (let factor = 1; factor * factor <= n; factor += 1) {
    if (n % factor !== 0) continue;
    found.push(factor);
    if (factor * factor !== n) found.push(n / factor);
  }
  return found.sort((left, right) => left - right);
}

function values(problem: Problem): number[] {
  return Array.isArray(problem.answer) ? problem.answer : [problem.answer];
}

function sample(solved: number, seed: number): Problem {
  return makeProblem("number-foundations", mulberry32(seed), { solved });
}

describe("number foundations", () => {
  it("is one playlist at level 2, between arithmetic and roots", () => {
    const tier = tierById("number-foundations");
    expect(tier.level).toBe(2);
    expect(tier.title).toBe("Number Foundations");
    expect(tier.summary).toMatch(/Repeating decimals/);
    expect(tier.summary).toMatch(/factor lists/);
    expect(tier.summary).toMatch(/greatest common factors/);
    expect(tier.summary).toMatch(/least common multiples/);
  });

  it("teaches conversion, then factor lists, then GCF and LCM", () => {
    const kinds = (solved: number) => {
      const found = new Set<string>();
      for (let seed = 0; seed < 40; seed += 1) found.add(sample(solved, seed).prompt.split(".")[0] ?? "");
      return [...found].sort();
    };
    expect(kinds(0)).toEqual(["Repeating"]);
    expect(kinds(8)).toEqual(["Factors"]);
    expect(kinds(20)).toEqual(["GCF", "LCM"]);
  });

  it("recomputes each answer from the given numbers", () => {
    for (const solved of [0, 8, 20]) {
      for (let seed = 0; seed < 40; seed += 1) {
        const problem = sample(solved, seed + solved * 100);
        const given = problem.given ?? [];
        expect(problem.tolerance).toBe(0);
        expect(problem.prompt).toMatch(/\?/);
        expect(problem.tex ?? "").toMatch(/\?/);
        expect(problem.formatHint).toMatch(/integer/i);
        if (solved < 8) {
          const whole = given[0] ?? -1;
          const digit = given[1] ?? -1;
          const numerator = whole * 9 + digit;
          const shared = gcd(numerator, 9);
          expect(problem.answer).toEqual([numerator / shared, 9 / shared]);
        } else if (solved < 20) {
          expect(problem.answer).toEqual(factorList(given[0] ?? 0));
        } else if (problem.prompt.startsWith("GCF")) {
          expect(problem.answer).toBe(gcd(given[0] ?? 0, given[1] ?? 0));
        } else {
          const shared = gcd(given[0] ?? 0, given[1] ?? 0);
          expect(problem.answer).toBe(((given[0] ?? 0) / shared) * (given[1] ?? 0));
        }
        const typed = values(problem).join(", ");
        expect(gradeAnswer(problem, typed)).toBe("correct");
        expect(gradeAnswer(problem, values(problem).map((value) => String(value + 5)).join(", "))).toBe("incorrect");
      }
    }
  });

  it("converts 0.3 repeating to 1/3 and 1.3 repeating to 4/3", () => {
    let third = false;
    let fourThirds = false;
    for (let seed = 0; seed < 400 && (!third || !fourThirds); seed += 1) {
      const problem = sample(0, seed);
      if (problem.prompt.includes("0.3 with 3 repeating")) {
        expect(problem.answer).toEqual([1, 3]);
        third = true;
      }
      if (problem.prompt.includes("1.3 with 3 repeating")) {
        expect(problem.answer).toEqual([4, 3]);
        fourThirds = true;
      }
    }
    expect(third).toBe(true);
    expect(fourThirds).toBe(true);
  });
});
