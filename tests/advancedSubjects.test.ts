import { describe, expect, it } from "vitest";

import { gradeAnswer } from "../web/src/check";
import { makeProblem } from "../web/src/generators";
import { mulberry32 } from "../web/src/rng";
import { TIERS, tierById } from "../web/src/state/progression";
import type { Problem, TierId } from "../web/src/types";

const NEW_SUBJECTS = [
  "combinatorics",
  "discrete-math",
  "differential-geometry",
  "complex-analysis",
] as const satisfies readonly TierId[];

const BANDS = [0, 8, 20] as const;
const SEEDS = 40;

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

function sample(id: TierId, solved: number, seed: number): Problem {
  return makeProblem(id, mulberry32(seed * 7919 + solved * 31 + 1), { solved });
}

function levelOf(id: TierId): number {
  return tierById(id).level;
}

describe("advanced subjects: registry and lesson order", () => {
  it("registers every new subject as a tier with a description", () => {
    for (const id of NEW_SUBJECTS) {
      const tier = TIERS.find((item) => item.id === id);
      expect(tier, id).toBeDefined();
      expect(tier?.title.trim().length, id).toBeGreaterThan(0);
      expect(tier?.summary.trim().length, id).toBeGreaterThan(10);
    }
  });

  it("keeps levels contiguous and unlock scores strictly increasing", () => {
    TIERS.forEach((tier, index) => expect(tier.level).toBe(index + 1));
    for (let i = 1; i < TIERS.length; i += 1) {
      expect(TIERS[i]!.minScore, TIERS[i]!.id).toBeGreaterThan(TIERS[i - 1]!.minScore);
    }
    expect(new Set(TIERS.map((tier) => tier.id)).size).toBe(TIERS.length);
  });

  it("keeps the original 21 topics in their original relative order", () => {
    const original: TierId[] = [
      "arithmetic", "roots", "pre-algebra", "algebra-1", "algebra-2", "geometry", "trigonometry",
      "precalculus", "calculus", "linear-algebra", "multivariable", "vector-calculus",
      "differential-equations", "probability", "intermediate-linear-algebra", "convex-optimization",
      "statistics", "tensors", "matrix-calculus", "point-set-topology", "abstract-algebra-groups",
    ];
    const levels = original.map(levelOf);
    expect(levels).toEqual([...levels].sort((a, b) => a - b));
    expect(levelOf("arithmetic")).toBe(1);
    // Number Foundations and Number Sets sit before roots, so the next seven originals each move up two.
    original.slice(1, 8).forEach((id, index) => expect(levelOf(id), id).toBe(index + 4));
  });

  it("integrates number foundations and the four subjects where their prerequisites are met", () => {
    expect(TIERS).toHaveLength(36);
    expect(levelOf("number-foundations")).toBe(levelOf("arithmetic") + 1);
    expect(levelOf("number-sets")).toBe(levelOf("number-foundations") + 1);
    expect(levelOf("roots")).toBe(levelOf("number-sets") + 1);
    expect(levelOf("discrete-math")).toBe(11);
    expect(levelOf("combinatorics")).toBe(12);
    expect(levelOf("differential-geometry")).toBe(17);
    expect(levelOf("complex-analysis")).toBe(19);
    // Counting and discrete structures need only algebra and come before probability and calculus.
    for (const id of ["discrete-math", "combinatorics"] as const) {
      expect(levelOf(id)).toBeGreaterThan(levelOf("precalculus"));
      expect(levelOf(id)).toBeLessThan(levelOf("calculus"));
      expect(levelOf(id)).toBeLessThan(levelOf("probability"));
    }
    // Curves, tangents and normals: right after vector calculus.
    expect(levelOf("differential-geometry")).toBe(levelOf("vector-calculus") + 1);
    // Complex analysis needs calculus and trig/polar form, and precedes probability.
    expect(levelOf("complex-analysis")).toBeGreaterThan(levelOf("differential-equations"));
    expect(levelOf("complex-analysis")).toBeLessThan(levelOf("probability"));
  });
});

describe.each(NEW_SUBJECTS)("%s generator", (id) => {
  it("produces well-formed, integer-answerable problems in every band", () => {
    for (const solved of BANDS) {
      for (let seed = 0; seed < SEEDS; seed += 1) {
        const problem = sample(id, solved, seed);
        expect(problem.tierId).toBe(id);
        expect(problem.prompt.trim().length).toBeGreaterThan(0);
        expect(problem.prompt).not.toMatch(/NaN|undefined|Infinity|\[object/);
        if (problem.tex) expect(problem.tex).not.toMatch(/NaN|undefined|Infinity/);
        expect(problem.formatHint.trim().length).toBeGreaterThan(0);
        if (problem.choice) {
          const tokens = problem.choice.options.map((option) => option.token);
          expect(tokens, problem.prompt).toContain(problem.choice.correct);
          continue;
        }
        const answer = values(problem);
        expect(answer.length, problem.prompt).toBeGreaterThan(0);
        for (const value of answer) {
          expect(Number.isFinite(value), problem.prompt).toBe(true);
          expect(Number.isInteger(value), `${problem.prompt} -> ${value}`).toBe(true);
          expect(Math.abs(value), problem.prompt).toBeLessThan(1e7);
        }
      }
    }
  });

  it("grades the stored answer correct and a shifted answer incorrect", () => {
    for (const solved of BANDS) {
      for (let seed = 0; seed < SEEDS; seed += 1) {
        const problem = sample(id, solved, seed);
        if (problem.choice) {
          const wrong = problem.choice.options.find((option) => option.token !== problem.choice?.correct);
          expect(wrong, problem.prompt).toBeTruthy();
          expect(gradeAnswer(problem, problem.choice.correct), problem.prompt).toBe("correct");
          expect(gradeAnswer(problem, wrong?.label ?? ""), problem.prompt).toBe("incorrect");
          continue;
        }
        const answer = values(problem);
        const correct = answer.map((v) => (Number.isInteger(v) ? String(v) : fractionText(v))).join(", ");
        const wrong = answer.map((v) => String(v + 3)).join(", ");
        expect(gradeAnswer(problem, correct), problem.prompt).toBe("correct");
        expect(gradeAnswer(problem, wrong), problem.prompt).toBe("incorrect");
      }
    }
  });

  it("is deterministic for a fixed seed", () => {
    for (const solved of BANDS) {
      const a = sample(id, solved, 3);
      const b = sample(id, solved, 3);
      expect(a.prompt).toBe(b.prompt);
      expect(a.answer).toEqual(b.answer);
    }
  });

  it("offers variety: several distinct prompts across seeds", () => {
    const prompts = new Set<string>();
    for (let seed = 0; seed < SEEDS; seed += 1) prompts.add(sample(id, 20, seed).prompt);
    expect(prompts.size).toBeGreaterThanOrEqual(8);
  });
});

/* ------------------------------------------------------------------ */
/* Independent per-field checks: recompute each answer from given[].   */
/* ------------------------------------------------------------------ */

function fact(n: number): number {
  return n <= 1 ? 1 : n * fact(n - 1);
}

function choose(n: number, k: number): number {
  return fact(n) / (fact(k) * fact(n - k));
}

/** Erdős–Gallai: can this degree list be realised by a simple graph? */
function graphical(degrees: readonly number[]): boolean {
  const d = [...degrees].sort((a, b) => b - a);
  const sum = d.reduce((s, x) => s + x, 0);
  if (sum % 2 !== 0) return false;
  for (let k = 1; k <= d.length; k += 1) {
    let left = 0;
    for (let i = 0; i < k; i += 1) left += d[i]!;
    let right = k * (k - 1);
    for (let i = k; i < d.length; i += 1) right += Math.min(d[i]!, k);
    if (left > right) return false;
  }
  return true;
}

function allProblems(id: TierId): Problem[] {
  const out: Problem[] = [];
  for (const solved of BANDS) for (let seed = 0; seed < 120; seed += 1) out.push(sample(id, solved, seed));
  return out;
}

function kindOf(problem: Problem): string {
  return problem.prompt.split(".")[0]!.trim();
}

function given(problem: Problem): number[] {
  expect(problem.given, problem.prompt).toBeDefined();
  return [...(problem.given ?? [])];
}

const TEX_IN_PROMPT = /\\(cdot|frac|times|setminus|cap|cup|binom|kappa|mathrm|quad)\b/;

describe("advanced subjects: prompts read as plain text", () => {
  it.each(NEW_SUBJECTS)("%s prompts carry no raw TeX commands", (id) => {
    for (const problem of allProblems(id)) expect(problem.prompt, problem.prompt).not.toMatch(TEX_IN_PROMPT);
  });

  it.each(NEW_SUBJECTS)("%s problems in each band span more than one answer", (id) => {
    for (const solved of BANDS) {
      const answers = new Set<string>();
      for (let seed = 0; seed < 60; seed += 1) answers.add(JSON.stringify(sample(id, solved, seed).answer));
      expect(answers.size, `${id} solved=${solved}`).toBeGreaterThan(2);
    }
  });
});

describe("combinatorics answers", () => {
  it("matches factorial, nPr, nCr and the pigeonhole bound", () => {
    const seen = new Set<string>();
    for (const problem of allProblems("combinatorics")) {
      const kind = kindOf(problem);
      seen.add(kind);
      const g = given(problem);
      if (kind === "Factorial") expect(problem.answer).toBe(fact(g[0]!));
      else if (kind === "Permutations") expect(problem.answer).toBe(fact(g[0]!) / fact(g[0]! - g[1]!));
      else if (kind === "Combinations") {
        expect(g[1]!).toBeLessThanOrEqual(g[0]!);
        expect(problem.answer).toBe(choose(g[0]!, g[1]!));
      } else if (kind === "Pigeonhole") {
        const [atLeast, holes] = g as [number, number];
        const n = problem.answer as number;
        // n pigeons force a hole with atLeast; n - 1 can be spread with at most atLeast - 1 each.
        expect(Math.ceil(n / holes)).toBeGreaterThanOrEqual(atLeast);
        expect(Math.ceil((n - 1) / holes)).toBeLessThan(atLeast);
      } else throw new Error(`unchecked kind ${kind}: ${problem.prompt}`);
    }
    expect([...seen].sort()).toEqual(["Combinations", "Factorial", "Permutations", "Pigeonhole"]);
  });

  it("orders difficulty: no pigeonhole early, no bare factorial late", () => {
    const early = new Set(Array.from({ length: 40 }, (_, s) => kindOf(sample("combinatorics", 0, s))));
    const late = new Set(Array.from({ length: 40 }, (_, s) => kindOf(sample("combinatorics", 20, s))));
    expect(early.has("Pigeonhole")).toBe(false);
    expect(late.has("Factorial")).toBe(false);
  });
});

describe("discrete math answers", () => {
  it("matches set sizes, graph edge counts, modular arithmetic and Boolean values", () => {
    const seen = new Set<string>();
    for (const problem of allProblems("discrete-math")) {
      const kind = kindOf(problem);
      seen.add(kind);
      const g = given(problem);
      const ans = problem.answer as number;
      switch (kind) {
        case "Set union": {
          const [a, b, both] = g as [number, number, number];
          expect(both).toBeLessThanOrEqual(Math.min(a, b));
          expect(ans).toBe(a + b - both);
          break;
        }
        case "Set difference":
          expect(g[1]!).toBeLessThanOrEqual(g[0]!);
          expect(ans).toBe(g[0]! - g[1]!);
          break;
        case "Power set":
          expect(ans).toBe(2 ** g[0]!);
          break;
        case "Complete graph":
          expect(ans).toBe(choose(g[0]!, 2));
          break;
        case "Handshaking":
          expect(graphical(g), `degree list ${g.join(",")} is not a simple graph`).toBe(true);
          expect(ans).toBe(g.reduce((s, x) => s + x, 0) / 2);
          break;
        case "Mod sum":
          expect(ans).toBe((g[0]! + g[1]!) % g[2]!);
          break;
        case "Mod product":
          expect(ans).toBe((g[0]! * g[1]!) % g[2]!);
          break;
        case "Boolean AND":
          expect(ans).toBe(g[0]! && g[1]! ? 1 : 0);
          break;
        case "Boolean OR":
          expect(ans).toBe(g[0]! || g[1]! ? 1 : 0);
          break;
        case "Boolean NOT":
          expect(ans).toBe(g[0]! ? 0 : 1);
          break;
        default:
          throw new Error(`unchecked kind ${kind}: ${problem.prompt}`);
      }
      if (kind.startsWith("Mod")) expect(g[2]!).toBeGreaterThanOrEqual(2);
    }
    for (const kind of ["Set union", "Complete graph", "Handshaking", "Mod sum", "Boolean AND"]) expect(seen).toContain(kind);
  });

  it("never emits an odd degree sum, even with five vertices", () => {
    for (let seed = 0; seed < 2000; seed += 1) {
      const problem = sample("discrete-math", 8, seed);
      if (kindOf(problem) !== "Handshaking") continue;
      expect(Number.isInteger(problem.answer), problem.prompt).toBe(true);
    }
  });
});

describe("differential geometry answers", () => {
  it("matches curvature, speed, normal and Frenet facts", () => {
    const seen = new Set<string>();
    for (const problem of allProblems("differential-geometry")) {
      const kind = kindOf(problem);
      seen.add(kind);
      const g = given(problem);
      const ans = problem.answer as number;
      switch (kind) {
        case "Curvature ratio": // kappa = 1/r, so kappa_A / kappa_B = r_B / r_A
          expect(ans).toBe(g[1]! / g[0]!);
          break;
        case "Osculating radius":
          expect(ans).toBe(g[0]!);
          break;
        case "Speed":
          expect(ans * ans).toBe(g[0]! ** 2 + g[1]! ** 2);
          break;
        case "Normal": {
          const [a, b] = g as [number, number];
          expect(a * a + b * b, `zero tangent in ${problem.prompt}`).toBeGreaterThan(0);
          expect(ans).toBe(-b); // CCW rotation (a, b) -> (-b, a)
          break;
        }
        case "Curvature derivative": {
          const [kappa, nx, ny] = g as [number, number, number];
          expect(nx * nx + ny * ny, `N = (${nx}, ${ny}) is called a unit normal`).toBe(1);
          expect(ans).toBe(kappa * ny);
          break;
        }
        case "Torsion":
        case "Frenet dot":
          expect(ans).toBe(0);
          break;
        case "Unit tangent":
          expect(ans).toBe(1);
          break;
        case "Frenet count":
          expect(ans).toBe(2);
          break;
        default:
          throw new Error(`unchecked kind ${kind}: ${problem.prompt}`);
      }
    }
    for (const kind of ["Curvature ratio", "Osculating radius", "Speed", "Normal", "Curvature derivative"]) {
      expect(seen).toContain(kind);
    }
  });
});

describe("complex analysis answers", () => {
  function power(re: number, im: number, n: number): [number, number] {
    let [a, b] = [1, 0];
    for (let i = 0; i < n; i += 1) [a, b] = [a * re - b * im, a * im + b * re];
    return [a, b];
  }

  it("matches complex arithmetic, modulus, conjugates and De Moivre", () => {
    const seen = new Set<string>();
    for (const problem of allProblems("complex-analysis")) {
      const kind = kindOf(problem);
      seen.add(kind);
      const g = given(problem);
      const ans = problem.answer as number;
      switch (kind) {
        case "Sum real":
          expect(ans).toBe(g[0]! + g[2]!);
          break;
        case "Sum imag":
          expect(ans).toBe(g[1]! + g[3]!);
          break;
        case "Conjugate":
          expect(ans + g[1]!).toBe(0);
          break;
        case "Modulus":
          expect(ans * ans).toBe(g[0]! ** 2 + g[1]! ** 2);
          break;
        case "Modulus squared":
          expect(ans).toBe(g[0]! ** 2 + g[1]! ** 2);
          break;
        case "Product real":
          expect(ans).toBe(g[0]! * g[2]! - g[1]! * g[3]!);
          break;
        case "Product imag":
          expect(ans).toBe(g[0]! * g[3]! + g[1]! * g[2]!);
          break;
        case "De Moivre":
          expect(ans).toBe(g[0]! ** g[1]!);
          break;
        case "Power real":
          expect(ans).toBe(power(1, 1, g[0]!)[0]);
          break;
        case "Cauchy":
          expect(ans).toBe(0);
          break;
        case "Winding": {
          const [inside, times] = g as [number, number];
          expect(ans).toBe(inside ? times : 0);
          if (!inside) expect(problem.prompt, "a curve cannot travel around a point outside it").not.toMatch(/around an exterior point/);
          break;
        }
        default:
          throw new Error(`unchecked kind ${kind}: ${problem.prompt}`);
      }
    }
    for (const kind of ["Sum real", "Conjugate", "Modulus", "Product real", "De Moivre", "Power real"]) expect(seen).toContain(kind);
  });
});
