import katex from "katex";
import { describe, expect, it } from "vitest";
import { makeProblem } from "../web/src/generators";
import { cleanTex } from "../web/src/generators/format";
import { mulberry32 } from "../web/src/rng";
import { TIERS as PROGRESS } from "../web/src/state/progression";
import type { TierId } from "../web/src/types";

const TIERS: readonly TierId[] = [
  "number-foundations",
  "number-sets",
  "roots",
  "pre-algebra",
  "algebra-1",
  "algebra-2",
  "geometry",
  "trigonometry",
  "precalculus",
  "calculus",
  "linear-algebra",
  "multivariable",
  "vector-calculus",
  "differential-equations",
  "probability",
];

const APPENDED_TIERS: readonly TierId[] = [
  "intermediate-linear-algebra",
  "convex-optimization",
  "statistics",
  "stochastic-processes",
  "tensors",
  "tensor-calculus",
  "matrix-calculus",
  "point-set-topology",
  "general-topology",
  "differential-topology",
  "abstract-algebra-groups",
  "algebraic-geometry",
  "quantum-mechanics",
  "algebraic-topology",
  "real-analysis",
  "partial-differential-equations",
];

describe("upper-tier tex", () => {
  it("renders every generated formula with KaTeX", () => {
    for (const tier of TIERS) {
      for (let seed = 1; seed <= 200; seed += 1) {
        const problem = makeProblem(tier, mulberry32(seed));
        expect(problem.tex, `${tier} seed ${seed}`).toBeTruthy();
        for (const line of (problem.tex ?? "").split("\n")) {
          expect(line.trim().length, `${tier} seed ${seed}`).toBeGreaterThan(0);
          expect(() => katex.renderToString(line, { throwOnError: true, displayMode: true })).not.toThrow();
        }
      }
    }
  });

  it("keeps complete questions and TeX data for the appended curriculum", () => {
    for (const tier of APPENDED_TIERS) {
      for (const solved of [0, 8, 20]) {
        for (let seed = 1; seed <= 40; seed += 1) {
          const problem = makeProblem(tier, mulberry32(seed + solved * 1000), { solved });
          expect(problem.tex, `${tier} solved ${solved} seed ${seed}`).toBeTruthy();
          expect(problem.prompt.trim().length, `${tier} solved ${solved} seed ${seed}`).toBeGreaterThan(0);
          expect("proseFirst" in problem, `${tier} solved ${solved} seed ${seed}`).toBe(false);
          expect(problem.visual?.kind, `${tier} solved ${solved} seed ${seed}`).not.toBe("card");
          const lines = (problem.tex ?? "").split("\n").map((line) => line.trim()).filter(Boolean);
          expect(lines.some((line) => line.includes("?")), `${tier} solved ${solved} seed ${seed}`).toBe(true);
          for (const line of lines) {
            expect(() => katex.renderToString(line, { throwOnError: true, displayMode: true })).not.toThrow();
          }
        }
      }
    }
  });

  it("keeps the level-10 linear algebra expansion in complete TeX", () => {
    for (let seed = 1; seed <= 120; seed += 1) {
      const problem = makeProblem("linear-algebra", mulberry32(seed + 2000), { solved: 20 });
      expect(problem.tex, `linear-algebra seed ${seed}`).toBeTruthy();
      expect((problem.tex ?? "").split("\n").some((line) => line.includes("?")), `linear-algebra seed ${seed}`).toBe(true);
      for (const line of (problem.tex ?? "").split("\n")) {
        if (!line.trim()) continue;
        expect(() => katex.renderToString(line, { throwOnError: true, displayMode: true })).not.toThrow();
      }
    }
  });

  it("cleans exponents and coefficients without eating real formulas", () => {
    expect(cleanTex("\\frac{1}{n^{1}}")).toBe("\\frac{1}{n}");
    expect(cleanTex("\\sum_{n=1}^{\\infty} \\frac{1}{n^{2}}")).toBe("\\sum_{n=1}^{\\infty} \\frac{1}{n^{2}}");
    expect(cleanTex("\\int_{0}^{2} x^{10} \\, dx")).toBe("\\int_{0}^{2} x^{10} \\, dx");
    expect(cleanTex("\\int_{0}^{1} \\int_{0}^{4} \\int_{0}^{2} 2z \\, dz \\, dy \\, dx")).toBe(
      "\\int_{0}^{1} \\int_{0}^{4} \\int_{0}^{2} 2z \\, dz \\, dy \\, dx",
    );
    expect(cleanTex("x_{i}^{1}")).toBe("x_{i}");
    for (let seed = 1; seed <= 300; seed += 1) {
      const tex = makeProblem("multivariable", mulberry32(seed)).tex ?? "";
      for (const match of tex.matchAll(/\\int_\{([^{}]*)\}(\^\{([^{}]*)\})?/g)) {
        expect(match[3], `seed ${seed} ${tex}`).toBeTruthy();
      }
    }
    expect(cleanTex("10x + 1y")).toBe("10x + y");
    expect(cleanTex("-1x")).toBe("-x");
    expect(cleanTex("e^{1x}")).toBe("e^{x}");
    expect(cleanTex("e^{-1x}")).toBe("e^{-x}");
    expect(cleanTex("x + -3")).toBe("x - 3");
    expect(cleanTex("x - -3")).toBe("x + 3");
    expect(cleanTex("y + 0x^{2}")).toBe("y");
    expect(cleanTex("0x + y")).toBe("y");
    expect(cleanTex("x^{0}")).toBe("1");
    expect(cleanTex("2x^{0}")).toBe("2");
    expect(cleanTex("\\sin(1x)")).toBe("\\sin(x)");
    expect(cleanTex("\\sin(-1x)")).toBe("\\sin(-x)");
    expect(cleanTex("\\log_{10} 8")).toBe("\\log_{10} 8");
  });

  it("finds no TeX artifacts across every generator", () => {
    const artifacts = [
      /(?<!\\(?:iiiint|iiint|iint|oint|int|sum|prod|coprod|lim)_\{[^{}]*\})\^\{1\}/,
      /(?<!\\(?:iiiint|iiint|iint|oint|int|sum|prod|coprod|lim)_\{[^{}]*\}|\\(?:iiiint|iiint|iint|oint|int|sum|prod|coprod|lim)_\d)\^1(?!\d)/,
      /(?<![\d.\\])1[a-zA-Z]/,
      /\+[ \t]*-/,
      /(?<!-)-[ \t]*-(?!-)/,
      /\\text\{wait\}/,
      /C \/ D/,
      /Answer C or D/,
      /Enter C or D/,
    ];
    for (const tier of PROGRESS) {
      for (let seed = 1; seed <= 201; seed += 1) {
        const problem = makeProblem(tier.id, mulberry32(seed));
        const haystack = `${problem.tex ?? ""}\n${problem.prompt}`;
        for (const pattern of artifacts) {
          expect(pattern.test(haystack), `${tier.id} seed ${seed} ${haystack}`).toBe(false);
        }
      }
    }
  });
});
