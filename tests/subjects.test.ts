import { describe, expect, it } from "vitest";
import { gradeAnswer } from "../web/src/check";
import { makeProblem } from "../web/src/generators";
import { mulberry32 } from "../web/src/rng";
import type { Problem, TierId } from "../web/src/types";

const SUBJECTS: readonly TierId[] = [
  "calculus",
  "multivariable",
  "vector-calculus",
  "differential-equations",
  "probability",
];

function values(problem: Problem): number[] {
  return Array.isArray(problem.answer) ? problem.answer : [problem.answer];
}

function fractionText(value: number): string {
  for (let den = 1; den <= 64; den += 1) {
    const num = Math.round(value * den);
    if (Math.abs(num / den - value) < 1e-9) return `${num}/${den}`;
  }
  return String(value);
}

function expectGrade(problem: Problem): void {
  if (problem.choice) {
    const wrong = problem.choice.options.find((option) => option.token !== problem.choice?.correct);
    expect(wrong, problem.prompt).toBeTruthy();
    expect(gradeAnswer(problem, problem.choice.correct)).toBe("correct");
    expect(gradeAnswer(problem, wrong?.label ?? "")).toBe("incorrect");
    expect(gradeAnswer(problem, "not-listed")).toBe("invalid");
    return;
  }
  const answer = values(problem);
  if (answer.length === 0) throw new Error(`missing answer for ${problem.prompt}`);
  const correct = answer.map((value) => (Number.isInteger(value) ? String(value) : fractionText(value))).join(", ");
  const wrong = answer.map((value) => String(value + 3)).join(", ");
  expect(gradeAnswer(problem, correct), problem.prompt).toBe("correct");
  expect(gradeAnswer(problem, wrong), problem.prompt).toBe("incorrect");
}

describe("college subjects", () => {
  it("accepts 4/3 for a Taylor coefficient stored as 8/6", () => {
    const problem: Problem = {
      tierId: "calculus",
      prompt: "coefficient",
      answer: 8 / 6,
      tolerance: 0,
      formatHint: "Enter an integer or a fraction such as 3/4.",
    };
    expect(gradeAnswer(problem, "4/3")).toBe("correct");
    expect(gradeAnswer(problem, "8/6")).toBe("correct");
    expect(gradeAnswer(problem, "5/3")).toBe("incorrect");
  });

  it("grades a listed choice word, a unique first letter, and nothing outside the list", () => {
    const series: Problem = {
      tierId: "calculus",
      prompt: "converge or diverge",
      answer: [],
      tolerance: 0,
      formatHint: "Enter converges (C) or diverges (D).",
      choice: {
        correct: "converges",
        options: [
          { token: "converges", label: "converges", aliases: ["converge"], letter: "C" },
          { token: "diverges", label: "diverges", aliases: ["diverge"], letter: "D" },
        ],
      },
    };
    expect(gradeAnswer(series, "converges")).toBe("correct");
    expect(gradeAnswer(series, "Converge")).toBe("correct");
    expect(gradeAnswer(series, "c")).toBe("correct");
    expect(gradeAnswer(series, "D")).toBe("incorrect");
    expect(gradeAnswer(series, "maybe")).toBe("invalid");
    expect(gradeAnswer(series, "")).toBe("invalid");

    const critical: Problem = {
      tierId: "multivariable",
      prompt: "min or max",
      answer: [],
      tolerance: 0,
      formatHint: "Enter min (m), max (M), or saddle (s).",
      choice: {
        correct: "min",
        options: [
          { token: "min", label: "minimum", aliases: ["min"], letter: "m" },
          { token: "max", label: "maximum", aliases: ["max"], letter: "M" },
          { token: "saddle", label: "saddle", letter: "s" },
        ],
      },
    };
    expect(gradeAnswer(critical, "min")).toBe("correct");
    expect(gradeAnswer(critical, "minimum")).toBe("correct");
    expect(gradeAnswer(critical, "m")).toBe("correct");
    expect(gradeAnswer(critical, "M")).toBe("incorrect");
    expect(gradeAnswer(critical, "s")).toBe("incorrect");

    const missing: Problem = {
      tierId: "multivariable",
      prompt: "limit",
      answer: [],
      tolerance: 0,
      formatHint: "Enter exists (e) or does not exist (d).",
      choice: {
        correct: "dne",
        options: [
          { token: "exists", label: "exists", letter: "e" },
          { token: "dne", label: "does not exist", aliases: ["dne"], letter: "d" },
        ],
      },
    };
    expect(gradeAnswer(missing, "DNE")).toBe("correct");
    expect(gradeAnswer(missing, "does not exist")).toBe("correct");
    expect(gradeAnswer(missing, "d")).toBe("correct");
    expect(gradeAnswer(missing, "e")).toBe("incorrect");
    expect(gradeAnswer(missing, "exist")).toBe("invalid");
  });

  it("keeps 200 seeds finite, with distinct listed choices", () => {
    for (const tier of SUBJECTS) {
      for (let seed = 1; seed <= 200; seed += 1) {
        const problem = makeProblem(tier, mulberry32(seed));
        for (const value of values(problem)) {
          expect(Number.isFinite(value), `${tier} seed ${seed}`).toBe(true);
        }
        if (problem.choice) {
          const tokens = problem.choice.options.map((option) => option.token);
          expect(new Set(tokens).size, `${tier} seed ${seed}`).toBe(tokens.length);
          expect(tokens, `${tier} seed ${seed}`).toContain(problem.choice.correct);
          const shown = problem.choice.options.find((option) => option.token === problem.choice?.correct);
          if (shown?.letter) {
            expect(gradeAnswer(problem, shown.letter), `${tier} seed ${seed}`).toBe("correct");
          }
          if (tokens.includes("min") && tokens.includes("max")) {
            expect(gradeAnswer(problem, "m"), `${tier} seed ${seed}`).toBe(problem.choice.correct === "min" ? "correct" : "incorrect");
            expect(gradeAnswer(problem, "M"), `${tier} seed ${seed}`).toBe(problem.choice.correct === "max" ? "correct" : "incorrect");
          }
          expect(problem.prompt, `${tier} seed ${seed}`).not.toMatch(/Answer C or D|Enter C or D/);
          expect(problem.tex ?? "", `${tier} seed ${seed}`).not.toMatch(/C \/ D/);
        }
        if (problem.matrix) {
          expect(problem.matrix.flat(), `${tier} seed ${seed}`).toEqual(values(problem));
        }
        expect(problem.tex, `${tier} seed ${seed}`).toBeTruthy();
      }
    }
  });

  it("grades a correct and a wrong sample from each subject", () => {
    for (const tier of SUBJECTS) {
      let sawChoice = false;
      let sawNumber = false;
      for (let seed = 1; seed <= 80; seed += 1) {
        const problem = makeProblem(tier, mulberry32(seed + 40));
        if (problem.choice) sawChoice = true;
        else sawNumber = true;
        expectGrade(problem);
      }
      expect(sawNumber, tier).toBe(true);
      if (tier !== "vector-calculus" && tier !== "probability") expect(sawChoice, tier).toBe(true);
    }
  });

  it("marks every definite integral with area bounds", () => {
    let integrals = 0;
    for (let seed = 1; seed <= 200; seed += 1) {
      const problem = makeProblem("calculus", mulberry32(seed));
      if (!/definite integral/.test(problem.prompt)) continue;
      integrals += 1;
      expect(problem.visual?.kind, problem.prompt).toBe("plot");
      if (problem.visual?.kind !== "plot") continue;
      expect(problem.visual.area, problem.prompt).toBeTruthy();
      expect(problem.visual.caption ?? "", problem.prompt).not.toMatch(/^∫/);
      expect(problem.visual.caption ?? "", problem.prompt).not.toBe("u-substitution");
    }
    expect(integrals).toBeGreaterThan(10);
  });
});
