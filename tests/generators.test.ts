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
      "arithmetic", "number-foundations", "number-sets", "roots", "pre-algebra", "algebra-1", "algebra-2",
      "geometry", "trigonometry", "precalculus", "discrete-math", "combinatorics",
      "calculus", "linear-algebra", "multivariable", "vector-calculus", "differential-geometry",
      "differential-equations", "complex-analysis", "probability",
      "intermediate-linear-algebra", "convex-optimization", "statistics", "stochastic-processes", "tensors",
      "tensor-calculus", "matrix-calculus", "point-set-topology", "general-topology",
      "differential-topology", "abstract-algebra-groups", "algebraic-geometry", "quantum-mechanics",
      "algebraic-topology", "real-analysis", "partial-differential-equations",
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
    // The appended curriculum tiers intentionally present complete TeX questions
    // without decorative visual scenes; keep this legacy assertion on the original
    // geometry-through-probability topics, by id, since new subjects now sit among them.
    const visualTiers = new Set([
      "geometry", "trigonometry", "precalculus", "calculus", "linear-algebra",
      "multivariable", "vector-calculus", "differential-equations", "probability",
    ]);
    for (const tier of TIERS.filter((item) => visualTiers.has(item.id))) {
      if (tier.id === "linear-algebra") {
        const visuals = Array.from({ length: 16 }, (_, seed) => makeProblem(tier.id, mulberry32(seed)).visual);
        expect(visuals.some((visual) => visual !== undefined), tier.id).toBe(true);
        continue;
      }
      expect(makeProblem(tier.id, mulberry32(tier.minScore)).visual, tier.id).toBeDefined();
    }
  });

  it("labels generated non-integer answers with a format", () => {
    for (const tier of TIERS) {
      for (let seed = 0; seed < 12; seed += 1) {
        const problem = makeProblem(tier.id, mulberry32(seed));
        if (answerValues(problem).some((answer) => !Number.isInteger(answer))) {
          expect(problem.formatHint ?? problem.prompt.toLowerCase()).toMatch(
            /round|decimal|fraction|comma|vector|precision|pi|root/,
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

  it("accepts pi and root words and rejects decimal stand-ins", () => {
    const circle: Problem = {
      tierId: "geometry",
      prompt: "area",
      answer: 15 * Math.PI,
      tolerance: 0,
      formatHint: "Type pi for π.",
    };
    expect(gradeAnswer(circle, "15 pi")).toBe("correct");
    expect(gradeAnswer(circle, "15pi")).toBe("correct");
    expect(gradeAnswer(circle, "15π")).toBe("correct");
    expect(gradeAnswer(circle, "15*pi")).toBe("correct");
    expect(gradeAnswer(circle, "pi*15")).toBe("correct");
    expect(gradeAnswer(circle, "pi")).toBe("incorrect");
    expect(gradeAnswer(circle, "15")).toBe("incorrect");
    expect(gradeAnswer(circle, "47.12")).toBe("incorrect");
    expect(gradeAnswer(circle, "3.14")).toBe("incorrect");

    const halfRoot: Problem = {
      tierId: "trigonometry",
      prompt: "sin 45",
      answer: Math.sqrt(2) / 2,
      tolerance: 0,
      formatHint: "Type root 3 or root 2.",
    };
    expect(gradeAnswer(halfRoot, "root 2 / 2")).toBe("correct");
    expect(gradeAnswer(halfRoot, "root2/2")).toBe("correct");
    expect(gradeAnswer(halfRoot, "sqrt(2)/2")).toBe("correct");
    expect(gradeAnswer(halfRoot, "√2/2")).toBe("correct");
    expect(gradeAnswer(halfRoot, "root 2")).toBe("incorrect");
    expect(gradeAnswer(halfRoot, "0.71")).toBe("incorrect");
    expect(gradeAnswer(halfRoot, "1.414")).toBe("incorrect");

    const rootThreeHalf: Problem = {
      tierId: "trigonometry",
      prompt: "sin 60",
      answer: Math.sqrt(3) / 2,
      tolerance: 0,
      formatHint: "Type root 3 or root 2.",
    };
    expect(gradeAnswer(rootThreeHalf, "root 3 / 2")).toBe("correct");
    expect(gradeAnswer(rootThreeHalf, "root3/2")).toBe("correct");
    expect(gradeAnswer(rootThreeHalf, "sqrt(3)/2")).toBe("correct");

    const tan: Problem = {
      tierId: "trigonometry",
      prompt: "tan 30",
      answer: 1 / Math.sqrt(3),
      tolerance: 0,
      formatHint: "Type root 3 or root 2.",
    };
    expect(gradeAnswer(tan, "1/root 3")).toBe("correct");
    expect(gradeAnswer(tan, "root 3 / 3")).toBe("correct");
    expect(gradeAnswer(tan, "0.58")).toBe("incorrect");

    const bare: Problem = {
      tierId: "trigonometry",
      prompt: "tan 60",
      answer: Math.sqrt(3),
      tolerance: 0,
      formatHint: "Type root 3 or root 2.",
    };
    expect(gradeAnswer(bare, "root 3")).toBe("correct");
    expect(gradeAnswer(bare, "root3")).toBe("correct");

    const whole: Problem = {
      tierId: "geometry",
      prompt: "cancelled",
      answer: 10,
      tolerance: 0,
      formatHint: "Enter an integer.",
    };
    expect(gradeAnswer(whole, "10")).toBe("correct");
    expect(gradeAnswer(whole, "2.5")).toBe("invalid");
    expect(gradeAnswer(whole, "10 pi")).toBe("invalid");
  });
});

describe("circle and trig answers stay exact", () => {
  it("grades circumference and area with pi, or an integer when pi cancels", () => {
    let symbolic = 0;
    let cancelled = 0;
    for (let seed = 0; seed < 200; seed += 1) {
      const problem = makeProblem("geometry", mulberry32(seed));
      if (problem.visual?.kind !== "shape" || problem.visual.shape !== "circle") continue;
      const answer = answerValues(problem)[0] ?? Number.NaN;
      expect(problem.tolerance).toBe(0);
      expect(problem.formatHint).not.toMatch(/decimal|Round|0\.005/);
      if (Number.isInteger(answer)) {
        cancelled += 1;
        expect(problem.prompt).toMatch(/\/π|\/√π/);
        expect(problem.visual.labels.radius).toMatch(/\/π|\/√π/);
        expect(gradeAnswer(problem, String(answer))).toBe("correct");
        expect(gradeAnswer(problem, `${answer} pi`)).toBe("invalid");
      } else {
        symbolic += 1;
        const coefficient = Math.round(answer / Math.PI);
        expect(Math.abs(answer - coefficient * Math.PI)).toBeLessThan(1e-9);
        expect(problem.formatHint).toBe("Type pi for π.");
        expect(gradeAnswer(problem, `${coefficient} pi`)).toBe("correct");
        expect(gradeAnswer(problem, `${coefficient}pi`)).toBe("correct");
        expect(gradeAnswer(problem, String(coefficient))).toBe("incorrect");
        const decimal = answer.toFixed(2);
        expect(Math.abs(Number(decimal) - answer)).toBeGreaterThan(1e-6);
        expect(gradeAnswer(problem, decimal)).toBe("incorrect");
      }
    }
    expect(symbolic).toBeGreaterThan(0);
    expect(cancelled).toBeGreaterThan(0);
  });

  it("grades trig with root or an exact fraction, never a rounded decimal", () => {
    let rooted = 0;
    let plain = 0;
    for (let seed = 0; seed < 160; seed += 1) {
      const problem = makeProblem("trigonometry", mulberry32(seed));
      expect(problem.tolerance).toBe(0);
      expect(problem.formatHint).not.toMatch(/decimal|Round|0\.005/);
      const answer = answerValues(problem)[0] ?? Number.NaN;
      if (problem.visual?.kind === "unit-circle") {
        if (problem.formatHint.startsWith("Type root")) {
          rooted += 1;
          const forms = ["root 2/2", "root 2 / 2", "root 3/2", "root 3 / 2", "root 3", "root 3/3", "1/root 3"];
          expect(forms.some((form) => gradeAnswer(problem, form) === "correct")).toBe(true);
          expect(gradeAnswer(problem, "0.71")).not.toBe("correct");
          expect(gradeAnswer(problem, "1.41")).not.toBe("correct");
        } else {
          plain += 1;
          const typed = answer === 0 ? "0" : answer === 1 ? "1" : "1/2";
          expect(gradeAnswer(problem, typed)).toBe("correct");
          expect(problem.formatHint).not.toMatch(/^Type root/);
        }
        continue;
      }
      if (problem.prompt.includes("opposite angle A")) {
        const given = problem.given ?? [];
        const numerator = problem.prompt.includes("What is sin") ? given[0] : given[1];
        const hypotenuse = given[2];
        expect(gradeAnswer(problem, `${numerator}/${hypotenuse}`)).toBe("correct");
      } else if (problem.accept && problem.accept.length > 0) {
        expect(gradeAnswer(problem, problem.accept[0] ?? "")).toBe("correct");
      } else if (Number.isInteger(answer)) {
        expect(gradeAnswer(problem, String(answer))).toBe("correct");
      }
      const decimal = answer.toFixed(2);
      if (Math.abs(Number(decimal) - answer) > 1e-9) expect(gradeAnswer(problem, decimal)).toBe("incorrect");
    }
    expect(rooted).toBeGreaterThan(0);
    expect(plain).toBeGreaterThan(0);
  });
});
