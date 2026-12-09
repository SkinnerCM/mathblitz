import { describe, expect, it } from "vitest";

import { mulberry32 } from "../web/src/rng";
import {
  avoidRepeat,
  makeProblem,
  validateArithmeticOptions,
} from "../web/src/generators";
import { gradeAnswer } from "../web/src/check";
import { TIERS } from "../web/src/state/progression";
import { shownInPrompt } from "../web/src/generators/format";
import type { Problem, VisualSpec } from "../web/src/types";

const arithmeticOptions = [
  { op: "add" as const, digits: 2 },
  { op: "sub" as const, digits: 2 },
  { op: "mul" as const, digits: 2 },
  { op: "div" as const, dividendDigits: 3, divisorDigits: 2 },
];

function answerValues(problem: Problem): number[] {
  return Array.isArray(problem.answer) ? problem.answer : [problem.answer];
}

describe("repeat guard", () => {
  it("does not hand back the same prompt as the problem just shown", () => {
    let flips = 0;
    const next = avoidRepeat(() => {
      flips += 1;
      return { prompt: flips < 3 ? "5\n+ 4" : "4\n+ 5" };
    }, "5\n+ 4");
    expect(next.prompt).toBe("4\n+ 5");
    expect(flips).toBe(3);
  });

  it("allows the same prompt again once one different problem has come between", () => {
    const again = avoidRepeat(() => ({ prompt: "5\n+ 4" }), "4\n+ 5");
    expect(again.prompt).toBe("5\n+ 4");
  });
});

describe("tier generators", () => {
  it("exposes the ordered tiers", () => {
    expect(TIERS.map((tier) => tier.id)).toEqual([
      "arithmetic", "roots", "pre-algebra", "algebra-1", "algebra-2",
      "geometry", "trigonometry", "precalculus", "calculus", "linear-algebra",
      "multivariable", "vector-calculus", "differential-equations", "probability",
    ]);
    const scores = TIERS.map((tier) => tier.minScore);
    expect(scores[0]).toBe(0);
    expect(new Set(scores).size).toBe(TIERS.length);
    for (let index = 1; index < scores.length; index += 1) {
      expect(scores[index]).toBeGreaterThan(scores[index - 1] ?? 0);
    }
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

  it("draws like terms as one expression, not a balance", () => {
    let seen = 0;
    for (let seed = 0; seed < 80 && seen < 8; seed += 1) {
      const problem = makeProblem("pre-algebra", mulberry32(seed));
      if (!problem.prompt.startsWith("Combine like terms:")) continue;
      seen += 1;
      expect(problem.visual?.kind).toBe("card");
      if (problem.visual?.kind !== "card") continue;
      expect(problem.visual.caption).toBe("like terms");
      expect(problem.visual.lines).toHaveLength(1);
      expect(problem.visual.lines[0]).toMatch(/x\s[+-]\s/);
      expect(problem.visual.lines[0]).not.toContain("=");
    }
    expect(seen).toBeGreaterThan(0);
  });

  it("keeps the operator and underline on stacked arithmetic", () => {
    const layouts = [
      { options: { op: "add" as const, digits: 1 }, symbol: "+" },
      { options: { op: "sub" as const, digits: 1 }, symbol: "-" },
      { options: { op: "mul" as const, digits: 1 }, symbol: "×" },
      { options: { op: "div" as const, dividendDigits: 2, divisorDigits: 1 }, symbol: "÷" },
    ];
    for (const layout of layouts) {
      const problem = makeProblem("arithmetic", mulberry32(1), layout.options);
      const lines = problem.prompt.split("\n");
      expect(lines[0]).toBe("Hey! Can you solve this?");
      expect(lines.some((line) => line.startsWith(`${layout.symbol} `))).toBe(true);
      expect(lines.some((line) => /^-{2,}$/.test(line))).toBe(true);
    }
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

function exposedNumbers(visual: VisualSpec | undefined): number[] {
  if (!visual) return [];
  const texts: string[] = [];
  if (visual.kind === "shape") texts.push(...Object.values(visual.labels));
  if (visual.kind === "plot") for (const mark of visual.marks ?? []) if (mark.label) texts.push(mark.label);
  if (visual.kind === "plane") for (const point of visual.points) if (point.label) texts.push(point.label);
  if (visual.kind === "unit-circle" && visual.rayLabel) texts.push(visual.rayLabel);
  if (visual.kind === "vectors") {
    for (const vector of visual.vectors) texts.push(vector.label);
  }
  const numbers: number[] = [];
  for (const text of texts) {
    if (/^-?\d+(?:\.\d+)?$/.test(text.trim())) numbers.push(Number(text));
  }
  return numbers;
}

describe("visuals do not print the answer", () => {
  it("keeps answer values off labels across seeds", () => {
    for (const tier of TIERS) {
      if (tier.id === "arithmetic") continue;
      for (let seed = 0; seed < 40; seed += 1) {
        const problem = makeProblem(tier.id, mulberry32(seed + tier.minScore));
        const answers = answerValues(problem);
        for (const shown of exposedNumbers(problem.visual)) {
          const alreadyInPrompt = new RegExp(`(?<![\\d.])-?${Math.abs(shown)}(?![\\d.])`).test(problem.prompt);
          const leaks = !alreadyInPrompt && answers.some((answer) => Math.abs(answer - shown) < 1e-6);
          expect(leaks, `${tier.id} seed ${seed} shows ${shown}`).toBe(false);
        }
        const visual = problem.visual;
        if (visual?.kind === "vectors" && Array.isArray(problem.answer)) {
          for (const vector of visual.vectors) {
            const coords = vector.z === undefined ? [vector.x, vector.y] : [vector.x, vector.y, vector.z];
            const same = coords.length === problem.answer.length && coords.every((value, index) => value === problem.answer[index]);
            expect(same, `${tier.id} seed ${seed} draws the answer vector`).toBe(false);
          }
        }
      }
    }
  });

  it("keeps hidden answers out of visual numbers across seeds", () => {
    for (const tier of TIERS) {
      if (tier.id === "arithmetic") continue;
      for (let seed = 0; seed < 60; seed += 1) {
        const problem = makeProblem(tier.id, mulberry32(seed + tier.minScore));
        const answers = answerValues(problem);
        const numbers: number[] = [];
        walkNumbers(problem.visual, numbers);
        for (const shown of numbers) {
          const leaks = !shownInPrompt(problem.prompt, shown) && answers.some((answer) => Math.abs(answer - shown) < 1e-6);
          expect(leaks, `${tier.id} seed ${seed} stores ${shown}`).toBe(false);
        }
        const visual = problem.visual;
        if (visual?.kind === "matrix" && visual.vector && Array.isArray(problem.answer)) {
          const same =
            visual.vector.length === problem.answer.length &&
            visual.vector.every((value, index) => value === problem.answer[index]);
          expect(same, `${tier.id} seed ${seed} draws the answer vector`).toBe(false);
        }
        if (visual?.kind === "unit-circle" && visual.rayLabel && visual.degrees !== undefined) {
          const hiddenDegree = answers.some((answer) => Math.abs(answer - visual.degrees!) < 1e-6);
          expect(hiddenDegree, `${tier.id} seed ${seed} stores the degree answer`).toBe(false);
        }
      }
    }
  });
});

function walkNumbers(value: unknown, out: number[]): void {
  if (typeof value === "number") {
    if (Number.isFinite(value)) out.push(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) walkNumbers(item, out);
    return;
  }
  if (value && typeof value === "object") {
    for (const item of Object.values(value as Record<string, unknown>)) walkNumbers(item, out);
  }
}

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
