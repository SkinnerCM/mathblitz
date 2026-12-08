import katex from "katex";
import { describe, expect, it } from "vitest";
import { makeProblem } from "../web/src/generators";
import { cleanTex } from "../web/src/generators/format";
import { mulberry32 } from "../web/src/rng";
import { TIERS as PROGRESS } from "../web/src/state/progression";
import type { TierId } from "../web/src/types";

const TIERS: readonly TierId[] = [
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

  it("cleans exponents and coefficients without eating real formulas", () => {
    expect(cleanTex("\\frac{1}{n^{1}}")).toBe("\\frac{1}{n}");
    expect(cleanTex("\\sum_{n=1}^{\\infty} \\frac{1}{n^{2}}")).toBe("\\sum_{n=1}^{\\infty} \\frac{1}{n^{2}}");
    expect(cleanTex("\\int_{0}^{2} x^{10} \\, dx")).toBe("\\int_{0}^{2} x^{10} \\, dx");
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
      /\^\{1\}/,
      /\^1(?!\d)/,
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
