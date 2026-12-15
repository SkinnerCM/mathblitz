/**
 * Independent checks for the playlist expansions kept by the operator on issue #325.
 * Every answer is recomputed from given[] or from the numbers printed in the prompt,
 * never from the generator's own helpers.
 */
import { describe, expect, it } from "vitest";

import { gradeAnswer } from "../web/src/check";
import { makeProblem } from "../web/src/generators";
import { mulberry32 } from "../web/src/rng";
import { TIERS } from "../web/src/state/progression";
import type { Problem, TierId } from "../web/src/types";

const BANDS = [0, 8, 20] as const;

function sampleAll(id: TierId, prefix: RegExp, perBand = 300): Problem[] {
  const out: Problem[] = [];
  for (const solved of BANDS) {
    for (let seed = 0; seed < perBand; seed += 1) {
      const problem = makeProblem(id, mulberry32(seed * 7919 + solved * 104729 + 11), { solved });
      if (prefix.test(problem.prompt)) out.push(problem);
    }
  }
  return out;
}

function bandsOf(id: TierId, prefix: RegExp, perBand = 300): Map<number, Problem[]> {
  const out = new Map<number, Problem[]>();
  for (const solved of BANDS) {
    const list: Problem[] = [];
    for (let seed = 0; seed < perBand; seed += 1) {
      const problem = makeProblem(id, mulberry32(seed * 7919 + solved * 104729 + 11), { solved });
      if (prefix.test(problem.prompt)) list.push(problem);
    }
    out.set(solved, list);
  }
  return out;
}

function values(problem: Problem): number[] {
  return Array.isArray(problem.answer) ? problem.answer : [problem.answer];
}

function given(problem: Problem): number[] {
  expect(problem.given, problem.prompt).toBeDefined();
  return [...(problem.given ?? [])];
}

function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}

function squareFree(n: number): boolean {
  for (let k = 2; k * k <= n; k += 1) if (n % (k * k) === 0) return false;
  return true;
}

/** Grade the stored answer the way a player would type it. */
function expectStoredAnswerGrades(problem: Problem): void {
  if (problem.choice) {
    expect(gradeAnswer(problem, problem.choice.correct), problem.prompt).toBe("correct");
    return;
  }
  const typed = problem.accept?.[0] ?? values(problem).join(", ");
  expect(gradeAnswer(problem, typed), problem.prompt).toBe("correct");
}

const RAD = Math.PI / 180;
const trig = { sin: Math.sin, cos: Math.cos, tan: Math.tan } as const;
type Fn = keyof typeof trig;

/* ------------------------------------------------------------------ */
/* Algebra 2: remainder theorem and synthetic division                 */
/* ------------------------------------------------------------------ */

describe("algebra 2 remainder theorem", () => {
  const items = sampleAll("algebra-2", /^(Remainder|Synthetic division)\./);

  it("appears, in both phrasings", () => {
    expect(items.some((p) => p.prompt.startsWith("Remainder."))).toBe(true);
    expect(items.some((p) => p.prompt.startsWith("Synthetic division."))).toBe(true);
  });

  it("answers p(c) for a monic polynomial divided by (x - c)", () => {
    for (const problem of items) {
      const [c, ...coeffs] = given(problem) as [number, ...number[]];
      expect(coeffs[0], problem.prompt).toBe(1);
      // Synthetic division, done longhand: bring down, multiply by c, add.
      let carry = 0;
      for (const k of coeffs) carry = carry * c + k;
      expect(problem.answer, problem.prompt).toBe(carry);
      expect(problem.tolerance).toBe(0);
      expectStoredAnswerGrades(problem);
      expect(gradeAnswer(problem, String(carry + 1))).toBe("incorrect");
    }
  });

  it("raises the degree from quadratic to quartic across the bands", () => {
    const bands = bandsOf("algebra-2", /^(Remainder|Synthetic division)\./);
    const maxDegree = (solved: number) =>
      Math.max(...(bands.get(solved) ?? []).map((p) => given(p).length - 2));
    expect(maxDegree(0)).toBe(2);
    expect(maxDegree(8)).toBe(3);
    expect(maxDegree(20)).toBe(4);
  });
});

/* ------------------------------------------------------------------ */
/* Algebra 2: nonlinear systems, counted exactly                       */
/* ------------------------------------------------------------------ */

describe("algebra 2 nonlinear intersection counts", () => {
  const items = sampleAll("algebra-2", /^Intersection\./, 600);

  /** Number of real roots of a t² + b t + c = 0 (a ≠ 0), with each root's value. */
  function quadRoots(a: number, b: number, c: number): number[] {
    const disc = b * b - 4 * a * c;
    if (disc < 0) return [];
    if (disc === 0) return [-b / (2 * a)];
    const s = Math.sqrt(disc);
    return [(-b - s) / (2 * a), (-b + s) / (2 * a)];
  }

  function count(g: number[], prompt: string): number {
    const kind = g[0];
    if (kind === 0) {
      // y = a x² + b x + c meets y = m x + k.
      const [, a, b, c, m, k] = g as number[];
      return quadRoots(a!, b! - m!, c! - k!).length;
    }
    if (kind === 1) {
      // (x - h)² + (y - k)² = r² meets a vertical or horizontal line.
      const [, h, k, r, vertical, v] = g as number[];
      expect(prompt, prompt).toContain(vertical === 1 ? `x = ${v}` : `y = ${v}`);
      const d = Math.abs(vertical === 1 ? v! - h! : v! - k!);
      return d > r! ? 0 : d === r! ? 1 : 2;
    }
    if (kind === 2) {
      // y = x² meets x² + (y - k)² = r²: substitute x² = y, then each y > 0 gives ±x.
      const [, k, r] = g as number[];
      return quadRoots(1, 1 - 2 * k!, k! * k! - r! * r!).reduce((n, y) => n + (y > 1e-12 ? 2 : Math.abs(y) <= 1e-12 ? 1 : 0), 0);
    }
    if (kind === 3) {
      const [, h1, k1, r1, h2, k2, r2] = g as number[];
      const d2 = (h1! - h2!) ** 2 + (k1! - k2!) ** 2;
      const sum2 = (r1! + r2!) ** 2;
      const diff2 = (r1! - r2!) ** 2;
      expect(d2 === 0 && r1 === r2, `identical circles in ${prompt}`).toBe(false);
      if (d2 > sum2 || d2 < diff2) return 0;
      if (d2 === sum2 || d2 === diff2) return 1;
      return 2;
    }
    throw new Error(`unknown intersection kind ${kind}: ${prompt}`);
  }

  it("counts intersection points exactly for every curve pair", () => {
    const kinds = new Set<number>();
    const answers = new Set<number>();
    for (const problem of items) {
      const g = given(problem);
      kinds.add(g[0]!);
      const want = count(g, problem.prompt);
      answers.add(want);
      expect(problem.answer, `${problem.prompt} given=${g}`).toBe(want);
      expectStoredAnswerGrades(problem);
    }
    expect([...kinds].sort()).toEqual([0, 1, 2, 3]);
    for (const n of [0, 1, 2, 3, 4]) expect(answers, `count ${n} never generated`).toContain(n);
  });

  it("keeps early items to a clear miss or two crossings, and adds tangents later", () => {
    const bands = bandsOf("algebra-2", /^Intersection\./, 600);
    const early = new Set((bands.get(0) ?? []).map((p) => p.answer as number));
    expect([...early].sort()).toEqual([0, 2]);
    expect((bands.get(8) ?? []).some((p) => p.answer === 1)).toBe(true);
    for (const p of bands.get(0) ?? []) expect(given(p)[0]).toBe(0);
  });
});

/* ------------------------------------------------------------------ */
/* Calculus: continuity, recomputed from the printed formula           */
/* ------------------------------------------------------------------ */

describe("calculus continuity", () => {
  const items = sampleAll("calculus", /^Continuity\./, 2400);

  /** Parse "ax + b", "-3", "x", "-2x - 4" into [slope, intercept]. */
  function linear(text: string): [number, number] {
    const t = text.replace(/\s+/g, "");
    const m = t.match(/^(-?\d*)x([+-]\d+)?$/);
    if (m) {
      const slope = m[1] === "" ? 1 : m[1] === "-" ? -1 : Number(m[1]);
      return [slope, m[2] ? Number(m[2]) : 0];
    }
    expect(t, `unparsed piece "${text}"`).toMatch(/^-?\d+$/);
    return [0, Number(t)];
  }

  type Verdict = { continuous: boolean; kind?: "removable" | "jump" | "infinite"; at?: number };

  function analyse(prompt: string): Verdict {
    const pw = prompt.match(
      /f\(x\) = (.+?) when x < (-?\d+)\. f\((-?\d+)\) = (-?\d+)\. f\(x\) = (.+?) when x > (-?\d+)\./,
    );
    if (pw) {
      const c = Number(pw[2]);
      expect(Number(pw[3])).toBe(c);
      expect(Number(pw[6])).toBe(c);
      const [m1, b1] = linear(pw[1]!);
      const [m2, b2] = linear(pw[5]!);
      const left = m1 * c + b1;
      const right = m2 * c + b2;
      const value = Number(pw[4]);
      if (left !== right) return { continuous: false, kind: "jump", at: c };
      if (left !== value) return { continuous: false, kind: "removable", at: c };
      return { continuous: true };
    }
    const rec = prompt.match(/f\(x\) = 1\/(?:\(x ([+-]) (\d+)\)|x)(²)?/);
    if (rec) {
      const pole = rec[2] === undefined ? 0 : rec[1] === "-" ? Number(rec[2]) : -Number(rec[2]);
      const asked = prompt.match(/at x = (-?\d+)\?/);
      if (asked && Number(asked[1]) !== pole) return { continuous: true };
      return { continuous: false, kind: "infinite", at: pole };
    }
    // Polynomials and absolute values are continuous everywhere.
    expect(prompt, prompt).toMatch(/Let f\(x\) = [-\dx²³|+ ]+\./);
    return { continuous: true };
  }

  it("answers continuity, type and break location correctly", () => {
    const asked = { yesno: 0, kind: 0, at: 0 };
    const kinds = new Set<string>();
    for (const problem of items) {
      const verdict = analyse(problem.prompt);
      if (/Is f continuous at/.test(problem.prompt)) {
        asked.yesno += 1;
        expect(problem.choice?.correct, problem.prompt).toBe(verdict.continuous ? "yes" : "no");
      } else if (/What kind of discontinuity/.test(problem.prompt)) {
        asked.kind += 1;
        expect(verdict.continuous, problem.prompt).toBe(false);
        kinds.add(verdict.kind!);
        expect(problem.choice?.correct, problem.prompt).toBe(verdict.kind);
      } else {
        expect(problem.prompt).toMatch(/At which x-value is f discontinuous\?/);
        asked.at += 1;
        expect(verdict.continuous, problem.prompt).toBe(false);
        expect(problem.answer, problem.prompt).toBe(verdict.at);
      }
      expectStoredAnswerGrades(problem);
      // The card must not give the type away.
      expect(problem.prompt).not.toMatch(/\b(removable|jump|infinite) discontinuity\b/i);
    }
    expect(asked.yesno).toBeGreaterThan(0);
    expect(asked.kind).toBeGreaterThan(0);
    expect(asked.at).toBeGreaterThan(0);
    expect([...kinds].sort()).toEqual(["infinite", "jump", "removable"]);
  });

  it("asks yes/no with both answers by the middle band", () => {
    const bands = bandsOf("calculus", /^Continuity\./, 800);
    const mid = (bands.get(8) ?? []).filter((p) => p.choice?.options.some((o) => o.token === "yes"));
    expect(mid.some((p) => p.choice?.correct === "yes")).toBe(true);
    expect(mid.some((p) => p.choice?.correct === "no")).toBe(true);
  });
});

/* ------------------------------------------------------------------ */
/* Calculus: even / odd symmetry, checked numerically                  */
/* ------------------------------------------------------------------ */

describe("calculus even/odd symmetry", () => {
  const items = sampleAll("calculus", /^Symmetry\./, 900);

  /** Turn the printed formula into a JS function of x. */
  function compile(formula: string): (x: number) => number {
    const js = formula
      .replace(/²/g, "^2")
      .replace(/³/g, "^3")
      .replace(/sin x/g, "S(x)")
      .replace(/cos x/g, "C(x)")
      .replace(/x\^(\d+)/g, "(x**$1)")
      .replace(/(\d)\s*(\(|x|S|C)/g, "$1*$2")
      .replace(/\)\s*(\(|x|S|C)/g, ")*$1")
      .replace(/x\s*(S|C|\()/g, "x*$1");
    const raw = new Function("x", "S", "C", `return ${js};`) as (x: number, s: typeof Math.sin, c: typeof Math.cos) => number;
    return (x) => raw(x, Math.sin, Math.cos);
  }

  it("names the symmetry that f(-x) actually has", () => {
    const seen = new Set<string>();
    for (const problem of items) {
      const formula = problem.prompt.match(/Is f\(x\) = (.+) even, odd, or neither\?/)?.[1];
      expect(formula, problem.prompt).toBeDefined();
      const f = compile(formula!);
      const xs = [0.3, 0.7, 1.1, 1.9, 2.6];
      expect(xs.every((x) => Number.isFinite(f(x))), formula).toBe(true);
      const even = xs.every((x) => Math.abs(f(-x) - f(x)) < 1e-9);
      const odd = xs.every((x) => Math.abs(f(-x) + f(x)) < 1e-9);
      expect(even && odd, `${formula} is identically zero`).toBe(false);
      const want = even ? "even" : odd ? "odd" : "neither";
      seen.add(want);
      expect(problem.choice?.correct, problem.prompt).toBe(want);
      expectStoredAnswerGrades(problem);
    }
    expect([...seen].sort()).toEqual(["even", "neither", "odd"]);
  });

  it("moves from polynomials to rational functions to trig", () => {
    const bands = bandsOf("calculus", /^Symmetry\./, 900);
    for (const p of bands.get(0) ?? []) expect(p.prompt).not.toMatch(/\/|sin|cos/);
    expect((bands.get(8) ?? []).some((p) => p.prompt.includes("/"))).toBe(true);
    expect((bands.get(20) ?? []).some((p) => /sin|cos/.test(p.prompt))).toBe(true);
  });
});

/* ------------------------------------------------------------------ */
/* Calculus: related rates, from the law of cosines                    */
/* ------------------------------------------------------------------ */

describe("calculus related rates", () => {
  const items = sampleAll("calculus", /^Related rates\./, 900);

  /** Read each mover's distance and signed speed (positive = moving away). */
  function movers(prompt: string): { angle: number; a: number; b: number; da: number; db: number } {
    const angle = /perpendicular|eastbound track and a northbound/.test(prompt)
      ? 90
      : Number(prompt.match(/courses (\d+) degrees apart/)![1]);
    const parts = [...prompt.matchAll(/is (\d+) miles? (?:east|north|from)[^.]*?(?:moving|sailing) ([a-z ]+?) at (\d+) miles? per hour/g)];
    expect(parts, prompt).toHaveLength(2);
    const signed = (dir: string, speed: number) => {
      if (/^(east|north|away from the buoy)$/.test(dir)) return speed;
      if (/^(west|south|back toward the buoy)$/.test(dir)) return -speed;
      throw new Error(`unknown heading "${dir}" in ${prompt}`);
    };
    return {
      angle,
      a: Number(parts[0]![1]),
      b: Number(parts[1]![1]),
      da: signed(parts[0]![2]!, Number(parts[0]![3])),
      db: signed(parts[1]![2]!, Number(parts[1]![3])),
    };
  }

  it("differentiates D² = a² + b² − 2ab cos θ exactly", () => {
    const angles = new Set<number>();
    let decreasing = 0;
    for (const problem of items) {
      const { angle, a, b, da, db } = movers(problem.prompt);
      angles.add(angle);
      const cos = Math.round(Math.cos(angle * RAD) * 2) / 2; // 0, ±1/2
      const D = Math.sqrt(a * a + b * b - 2 * a * b * cos);
      expect(Number.isInteger(D), `distance ${D} in ${problem.prompt}`).toBe(true);
      const rate = (a * da + b * db - cos * (a * db + b * da)) / D;
      expect(problem.answer, problem.prompt).toBe(rate);
      expect(Number.isInteger(problem.answer)).toBe(true);
      if (rate < 0) decreasing += 1;
      expectStoredAnswerGrades(problem);
    }
    expect([...angles].sort((x, y) => x - y)).toEqual([60, 90, 120]);
    expect(decreasing).toBeGreaterThan(0);
  });

  it("keeps early trains both heading away from the station", () => {
    const bands = bandsOf("calculus", /^Related rates\./, 900);
    for (const p of bands.get(0) ?? []) {
      const m = movers(p.prompt);
      expect(m.angle).toBe(90);
      expect(m.da > 0 && m.db > 0, p.prompt).toBe(true);
    }
  });
});

/* ------------------------------------------------------------------ */
/* Calculus: increasing/decreasing, concavity, optimization            */
/* ------------------------------------------------------------------ */

/** Parse a printed polynomial such as "-2x³ + 12x² + 3x + 3" into coefficients by power. */
function parsePoly(text: string): number[] {
  const t = text.replace(/²/g, "^2").replace(/³/g, "^3").replace(/⁴/g, "^4").replace(/\s+/g, "");
  const coeffs: number[] = [];
  for (const term of t.match(/[+-]?[^+-]+/g) ?? []) {
    const m = term.match(/^([+-]?)(\d*)(x(?:\^(\d+))?)?$/);
    expect(m, `unparsed term "${term}" in "${text}"`).toBeTruthy();
    const sign = m![1] === "-" ? -1 : 1;
    const power = m![3] ? (m![4] ? Number(m![4]) : 1) : 0;
    const k = m![2] === "" ? 1 : Number(m![2]);
    coeffs[power] = (coeffs[power] ?? 0) + sign * k;
  }
  return Array.from(coeffs, (c) => c ?? 0);
}

const derive = (p: number[]): number[] => p.slice(1).map((c, i) => c * (i + 1));
const evalPoly = (p: number[], x: number): number => p.reduceRight((acc, c) => acc * x + c, 0);

/** Integer points where p changes sign (the generators keep roots integral). */
function signChanges(p: number[]): number[] {
  const out: number[] = [];
  for (let k = -80; k <= 80; k += 1) {
    if (Math.sign(evalPoly(p, k - 0.5)) * Math.sign(evalPoly(p, k + 0.5)) < 0) out.push(k);
  }
  return out;
}

/** Maximal open intervals where sign(p) === s, with ±Infinity ends. */
function regions(p: number[], s: 1 | -1): Array<[number, number]> {
  const cuts = [-Infinity, ...signChanges(p), Infinity];
  const out: Array<[number, number]> = [];
  for (let i = 0; i + 1 < cuts.length; i += 1) {
    const lo = cuts[i]!;
    const hi = cuts[i + 1]!;
    const mid = lo === -Infinity ? hi - 1000 : hi === Infinity ? lo + 1000 : (lo + hi) / 2;
    if (Math.sign(evalPoly(p, Number.isFinite(mid) ? mid : 0)) === s) out.push([lo, hi]);
  }
  return out;
}

/** Answer an interval question about where sign(p) === s, from the prompt's wording. */
function intervalAnswer(prompt: string, p: number[], s: 1 | -1): number | number[] {
  const rs = regions(p, s);
  if (/on \(-∞, a\) and on \(b, ∞\)/.test(prompt)) {
    expect(rs.length, prompt).toBe(2);
    return [rs[0]![1], rs[1]![0]];
  }
  if (/on \(-∞, a\)/.test(prompt)) {
    expect(rs, prompt).toHaveLength(1);
    expect(rs[0]![0]).toBe(-Infinity);
    return rs[0]![1];
  }
  if (/on \(a, ∞\)/.test(prompt)) {
    expect(rs, prompt).toHaveLength(1);
    expect(rs[0]![1]).toBe(Infinity);
    return rs[0]![0];
  }
  expect(prompt).toMatch(/largest open interval .* is \(a, b\)/);
  const bounded = rs.filter(([lo, hi]) => Number.isFinite(lo) && Number.isFinite(hi));
  expect(bounded, prompt).toHaveLength(1);
  return [...bounded[0]!];
}

/** f or f' as printed; returns f'. */
function firstDerivative(prompt: string): number[] {
  const fp = prompt.match(/Let f'\(x\) = (.+?)\./);
  if (fp) return parsePoly(fp[1]!);
  return derive(parsePoly(prompt.match(/Let f\(x\) = (.+?)\./)![1]!));
}

describe("calculus increasing and decreasing", () => {
  const items = sampleAll("calculus", /^Increasing and decreasing\./, 3000);

  it("reads the intervals off the sign of f'", () => {
    const forms = new Set<string>();
    for (const problem of items) {
      const s = /f is increasing|on which f is increasing/.test(problem.prompt) ? 1 : -1;
      expect(problem.prompt).toMatch(s === 1 ? /increasing/ : /decreasing/);
      const want = intervalAnswer(problem.prompt, firstDerivative(problem.prompt), s);
      forms.add(Array.isArray(want) ? `pair${s}` : `end${s}`);
      expect(problem.answer, problem.prompt).toEqual(want);
      expectStoredAnswerGrades(problem);
    }
    expect(forms.size, [...forms].join(",")).toBeGreaterThanOrEqual(3);
  });
});

describe("calculus concavity", () => {
  const items = sampleAll("calculus", /^Concavity\./, 3000);

  it("reads concavity and inflection points off the sign of f''", () => {
    const forms = new Set<string>();
    for (const problem of items) {
      const f2 = derive(firstDerivative(problem.prompt));
      if (/concave up for every real x, or concave down/.test(problem.prompt)) {
        forms.add("everywhere");
        expect(signChanges(f2), problem.prompt).toEqual([]);
        expect(problem.answer, problem.prompt).toBe(Math.sign(evalPoly(f2, 0)));
      } else if (/inflection point/.test(problem.prompt)) {
        forms.add("inflection");
        const roots = signChanges(f2);
        expect(roots, problem.prompt).toHaveLength(1);
        expect(problem.answer, problem.prompt).toBe(roots[0]);
      } else {
        forms.add("interval");
        const s = /concave up/.test(problem.prompt) ? 1 : -1;
        expect(problem.prompt).toMatch(s === 1 ? /concave up/ : /concave down/);
        expect(problem.answer, problem.prompt).toEqual(intervalAnswer(problem.prompt, f2, s));
      }
      expectStoredAnswerGrades(problem);
    }
    expect([...forms].sort()).toEqual(["everywhere", "inflection", "interval"]);
  });
});

describe("calculus optimization", () => {
  const items = sampleAll("calculus", /^Optimization\./, 3000);

  /** Brute-force the extreme of f over (lo, hi). */
  function extreme(f: (x: number) => number, lo: number, hi: number, kind: "max" | "min"): number {
    let best = kind === "max" ? -Infinity : Infinity;
    const steps = 200_000;
    for (let i = 1; i < steps; i += 1) {
      const v = f(lo + ((hi - lo) * i) / steps);
      best = kind === "max" ? Math.max(best, v) : Math.min(best, v);
    }
    return best;
  }

  it("matches a brute-force search for every scenario", () => {
    const scenarios = new Set<string>();
    for (const problem of items) {
      const nums = [...problem.prompt.matchAll(/(\d+)[- ](?:feet|inch)/g)].map((m) => Number(m[1]));
      let want: number;
      if (/long wall as one side/.test(problem.prompt)) {
        scenarios.add("wall");
        const P = nums[0]!;
        want = extreme((x) => x * (P - 2 * x), 0, P / 2, "max");
      } else if (/all four sides/.test(problem.prompt)) {
        scenarios.add("rectangle");
        const P = nums[0]!;
        want = extreme((x) => x * (P / 2 - x), 0, P / 2, "max");
      } else if (/open box/.test(problem.prompt)) {
        scenarios.add("box");
        const S = nums[0]!;
        want = extreme((x) => x * (S - 2 * x) ** 2, 0, S / 2, "max");
      } else {
        expect(problem.prompt).toMatch(/hallways meet at a right angle/);
        scenarios.add("ladder");
        const [a, b] = nums as [number, number];
        // The ladder through the corner at angle t has length a/sin t + b/cos t; the shortest that fits is its minimum.
        want = extreme((t) => a / Math.sin(t) + b / Math.cos(t), 0, Math.PI / 2, "min");
      }
      expect(Number.isInteger(problem.answer), problem.prompt).toBe(true);
      expect(Math.abs((problem.answer as number) - want), `${problem.prompt} want≈${want}`).toBeLessThan(1e-3 * Math.max(1, want));
      expectStoredAnswerGrades(problem);
    }
    expect([...scenarios].sort()).toEqual(["box", "ladder", "rectangle", "wall"]);
  });
});

/* ------------------------------------------------------------------ */
/* Algebra 1: how many solutions does a two-line system have?          */
/* ------------------------------------------------------------------ */

describe("algebra 1 system solution counts", () => {
  const items = sampleAll("algebra-1", /^System\./);

  function classify(g: number[]): "one" | "none" | "infinite" {
    const [a1, b1, c1, a2, b2, c2] = g as [number, number, number, number, number, number];
    if (a1 * b2 - a2 * b1 !== 0) return "one";
    // Parallel normals: the same line exactly when the constants scale the same way.
    return a1 * c2 - a2 * c1 === 0 && b1 * c2 - b2 * c1 === 0 ? "infinite" : "none";
  }

  it("classifies one / none / infinite from the coefficients", () => {
    const tally = { one: 0, none: 0, infinite: 0 };
    for (const problem of items) {
      expect(problem.choice, problem.prompt).toBeDefined();
      const want = classify(given(problem));
      tally[want] += 1;
      expect(problem.choice?.correct, `${problem.prompt} given=${problem.given}`).toBe(want);
      expectStoredAnswerGrades(problem);
      const wrong = problem.choice?.options.find((o) => o.token !== want);
      expect(gradeAnswer(problem, wrong?.label ?? "")).toBe("incorrect");
    }
    expect(tally.one).toBeGreaterThan(0);
    expect(tally.none).toBeGreaterThan(0);
    expect(tally.infinite).toBeGreaterThan(0);
  });

  it("starts slope-intercept only and ends standard form only", () => {
    const bands = bandsOf("algebra-1", /^System\./);
    // A slope-intercept line starts with "y = "; a standard-form line has x and y on the left.
    const slopeIntercept = /(^|\n)\s*y = /m;
    const standard = /(^|\n)\s*-?\d*x [+-] \d*y = /m;
    for (const p of bands.get(0) ?? []) expect(p.prompt, p.prompt).not.toMatch(standard);
    for (const p of bands.get(20) ?? []) expect(p.prompt, p.prompt).not.toMatch(slopeIntercept);
    expect((bands.get(8) ?? []).some((p) => slopeIntercept.test(p.prompt) && standard.test(p.prompt))).toBe(true);
  });
});

/* ------------------------------------------------------------------ */
/* Roots & exponents                                                   */
/* ------------------------------------------------------------------ */

describe("roots and exponents expansions", () => {
  it("Power: b^(p/q) is the integer (q-th root of b)^p", () => {
    const items = sampleAll("roots", /^Power\./);
    expect(items.length).toBeGreaterThan(10);
    for (const problem of items) {
      const [base, p, q] = given(problem) as [number, number, number];
      const root = Math.round(base ** (1 / q));
      expect(root ** q, `${base} is not a perfect ${q}-th power`).toBe(base);
      expect(problem.answer, problem.prompt).toBe(root ** p);
      expectStoredAnswerGrades(problem);
    }
  });

  it("Rewrite: radical <-> fractional exponent, reduced to lowest terms", () => {
    const items = sampleAll("roots", /^Rewrite\./);
    let toRoot = 0;
    let toFraction = 0;
    for (const problem of items) {
      const [num, den] = given(problem) as [number, number];
      const g = gcd(num, den);
      const [n, d] = [num / g, den / g];
      if (/Enter the root index/.test(problem.prompt)) {
        toRoot += 1;
        expect(problem.answer, problem.prompt).toEqual([d, n]); // x^(n/d) = d-th root of x^n
      } else {
        toFraction += 1;
        expect(problem.prompt).toMatch(/Enter the numerator/);
        expect(problem.answer, problem.prompt).toEqual([n, d]);
      }
      expectStoredAnswerGrades(problem);
    }
    expect(toRoot).toBeGreaterThan(0);
    expect(toFraction).toBeGreaterThan(0);
  });

  it("Negative: b^(-k) is the unit fraction 1/b^k", () => {
    const items = sampleAll("roots", /^Negative\./);
    expect(items.length).toBeGreaterThan(10);
    for (const problem of items) {
      const [base, exp] = given(problem) as [number, number];
      expect(exp).toBeLessThan(0);
      expect(problem.answer as number, problem.prompt).toBeCloseTo(1 / base ** -exp, 12);
      expect(gradeAnswer(problem, `1/${base ** -exp}`), problem.prompt).toBe("correct");
    }
  });

  it("Simplify: sqrt(n) = k sqrt(m) with m square-free", () => {
    const items = sampleAll("roots", /^Simplify\./);
    expect(items.length).toBeGreaterThan(10);
    for (const problem of items) {
      const [n] = given(problem) as [number];
      const [k, m] = values(problem) as [number, number];
      expect(k * k * m, problem.prompt).toBe(n);
      expect(squareFree(m), `${m} still has a square factor`).toBe(true);
      expect(k).toBeGreaterThan(1);
      expectStoredAnswerGrades(problem);
    }
  });

  it("Add: simplify each radical, then add like terms", () => {
    const items = sampleAll("roots", /^Add\./);
    expect(items.length).toBeGreaterThan(10);
    for (const problem of items) {
      // Prompt is "What is [a]√n1 + [b]√n2?"; recompute from the printed terms.
      const terms = [...problem.prompt.matchAll(/(\d*)√(\d+)/g)].map((m) => ({
        coef: m[1] ? Number(m[1]) : 1,
        radicand: Number(m[2]),
      }));
      expect(terms, problem.prompt).toHaveLength(2);
      const simplified = terms.map(({ coef, radicand }) => {
        let k = 1;
        let m = radicand;
        for (let f = 2; f * f <= m; f += 1) while (m % (f * f) === 0) [k, m] = [k * f, m / (f * f)];
        return { coef: coef * k, m };
      });
      expect(simplified[0]!.m, `unlike radicals in ${problem.prompt}`).toBe(simplified[1]!.m);
      expect(problem.answer, problem.prompt).toEqual([simplified[0]!.coef + simplified[1]!.coef, simplified[0]!.m]);
      expectStoredAnswerGrades(problem);
    }
  });
});

/* ------------------------------------------------------------------ */
/* Number sets                                                         */
/* ------------------------------------------------------------------ */

describe("number sets: smallest containing set", () => {
  const ORDER = ["natural", "whole", "integer", "rational", "irrational", "real", "complex"];

  function integerSet(n: number): string {
    return n > 0 ? "natural" : n === 0 ? "whole" : "integer";
  }

  /** Classify the number printed between "contains" and "?". */
  function smallest(text: string): string {
    const t = text.replace(/^the number\s+/, "").trim();
    if (/i\b/.test(t)) return "complex";
    if (/π|pi\b|\be\b/.test(t)) return "irrational";
    const root = t.match(/^(-?)√\(?(\d+)\)?$/);
    if (root) {
      const n = Number(root[2]);
      const r = Math.round(Math.sqrt(n));
      if (r * r !== n) return "irrational";
      return integerSet(root[1] ? -r : r);
    }
    const frac = t.match(/^(-?\d+)\/(\d+)$/);
    if (frac) {
      const [a, b] = [Number(frac[1]), Number(frac[2])];
      return a % b === 0 ? integerSet(a / b) : "rational";
    }
    const repeating = t.match(/^(-?\d+\.\d*)(?:\.\.\.|…)?\s*(?:with (\d) repeating)?$/);
    if (repeating && (repeating[2] || /\.\.\.|…/.test(t))) {
      // A tail of repeating 9s equals the next terminating number: 0.999... = 1.
      if (repeating[2] === "9") {
        const n = Number(repeating[1]);
        const up = Math.sign(n) * Math.ceil(Math.abs(n));
        return Number.isInteger(up) && /\.9+$/.test(repeating[1]!) ? integerSet(up) : "rational";
      }
      return "rational";
    }
    if (/^-?\d+\.\d+$/.test(t)) return Number.isInteger(Number(t)) ? integerSet(Number(t)) : "rational";
    if (/^-?\d+$/.test(t)) return integerSet(Number(t));
    throw new Error(`unrecognised number "${t}"`);
  }

  it("names the smallest standard set for every generated number", () => {
    const items = sampleAll("number-sets", /./, 200);
    const seen = new Set<string>();
    for (const problem of items) {
      expect(problem.choice, problem.prompt).toBeDefined();
      const shown = problem.prompt.match(/contains (.+?)\?/)?.[1];
      expect(shown, problem.prompt).toBeDefined();
      const want = smallest(shown!);
      seen.add(want);
      expect(problem.choice?.correct, problem.prompt).toBe(want);
      expect(problem.choice?.options.map((o) => o.token).sort()).toEqual([...ORDER].sort());
      expectStoredAnswerGrades(problem);
    }
    for (const kind of ["natural", "whole", "integer", "rational", "irrational", "complex"]) expect(seen).toContain(kind);
  });
});

/* ------------------------------------------------------------------ */
/* Trigonometry: value checks the upgrade tests leave out              */
/* ------------------------------------------------------------------ */

describe("trigonometry values", () => {
  it("half-angle and unit-circle exact values equal the true trig values", () => {
    const items = sampleAll("trigonometry", /half-angle|On the unit circle/);
    expect(items.length).toBeGreaterThan(10);
    for (const problem of items) {
      const m = problem.prompt.match(/(sin|cos|tan)\(([\d.]+)°\)/);
      expect(m, problem.prompt).toBeTruthy();
      const want = trig[m![1] as Fn](Number(m![2]) * RAD);
      expect(problem.answer as number, problem.prompt).toBeCloseTo(want, 10);
      expectStoredAnswerGrades(problem);
    }
  });

  it("trig equations list every solution in [0, 2π), smallest first", () => {
    const items = sampleAll("trigonometry", /^Solve (sin|cos|tan)\(x\)/);
    expect(items.length).toBeGreaterThan(5);
    for (const problem of items) {
      const fn = problem.prompt.match(/^Solve (sin|cos|tan)/)![1] as Fn;
      const target = given(problem)[1]!;
      const sols = values(problem);
      // Brute force: sample [0, 2π) on the standard angles (multiples of π/12).
      const expected: number[] = [];
      for (let k = 0; k < 24; k += 1) {
        const x = (k * Math.PI) / 12;
        if (fn === "tan" && Math.abs(Math.cos(x)) < 1e-9) continue;
        if (Math.abs(trig[fn](x) - target) < 1e-9) expected.push(x);
      }
      expect(sols.length, problem.prompt).toBe(expected.length);
      sols.forEach((x, i) => expect(x, problem.prompt).toBeCloseTo(expected[i]!, 10));
      expectStoredAnswerGrades(problem);
    }
  });

  it("law of cosines sides satisfy c² = a² + b² − 2ab cos C", () => {
    const items = sampleAll("trigonometry", /law of cosines/);
    expect(items.length).toBeGreaterThan(3);
    for (const problem of items) {
      const [a, b, angle] = given(problem) as [number, number, number];
      const c = Math.sqrt(a * a + b * b - 2 * a * b * Math.cos(angle * RAD));
      expect(problem.answer as number, problem.prompt).toBeCloseTo(c, 9);
      expect(Number.isInteger(problem.answer)).toBe(true);
    }
  });

  it("sum-to-product and product-to-sum values match direct evaluation", () => {
    const items = sampleAll("trigonometry", /sum-to-product|product-to-sum/);
    expect(items.length).toBeGreaterThan(3);
    for (const problem of items) {
      const m = problem.prompt.match(/What is (sin|cos)\((\d+)°\)\s*([+-]?)\s*(sin|cos)\((\d+)°\)\?/);
      expect(m, problem.prompt).toBeTruthy();
      const left = trig[m![1] as Fn](Number(m![2]) * RAD);
      const right = trig[m![4] as Fn](Number(m![5]) * RAD);
      const want = m![3] === "+" ? left + right : m![3] === "-" ? left - right : left * right;
      expect(problem.answer as number, problem.prompt).toBeCloseTo(want, 10);
      expectStoredAnswerGrades(problem);
    }
  });
});

/* ------------------------------------------------------------------ */
/* Pre-calculus: complex numbers and conics                            */
/* ------------------------------------------------------------------ */

describe("pre-calculus complex numbers", () => {
  it("multiplies and divides complex numbers exactly", () => {
    const items = sampleAll("precalculus", /^(Multiply|Divide) \(/);
    expect(items.length).toBeGreaterThan(5);
    for (const problem of items) {
      const [a, b, c, d] = given(problem) as [number, number, number, number];
      let want: [number, number];
      if (problem.prompt.startsWith("Multiply")) want = [a * c - b * d, a * d + b * c];
      else {
        const den = c * c + d * d;
        want = [(a * c + b * d) / den, (b * c - a * d) / den];
      }
      expect(values(problem), problem.prompt).toEqual(want);
      expectStoredAnswerGrades(problem);
    }
  });

  it("cycles powers of i with period 4", () => {
    const items = sampleAll("precalculus", /^Powers of i\./);
    expect(items.length).toBeGreaterThan(3);
    const cycle = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    for (const problem of items) {
      const [n] = given(problem) as [number];
      expect(values(problem), problem.prompt).toEqual(cycle[n % 4]);
    }
  });
});

describe("pre-calculus conics", () => {
  it("identifies the conic from B² − 4AC and the squared terms", () => {
    const items = sampleAll("precalculus", /^Conic\./);
    expect(items.length).toBeGreaterThan(5);
    for (const problem of items) {
      // given = [form, A, B, C, D, E, F] for Ax² + Bxy + Cy² + Dx + Ey + F = 0
      const [, A, B, C] = given(problem) as [number, number, number, number];
      const disc = B * B - 4 * A * C;
      const want = disc < 0 ? (A === C && B === 0 ? "circle" : "ellipse") : disc === 0 ? "parabola" : "hyperbola";
      expect(problem.choice?.correct, problem.prompt).toBe(want);
    }
  });

  it("uses consistent focal distances: ellipse c² = a² − b², hyperbola c² = a² + b²", () => {
    const items = sampleAll("precalculus", /^(Ellipse|Hyperbola)\./);
    expect(items.length).toBeGreaterThan(3);
    for (const problem of items) {
      const [kind, , , a, b, c] = given(problem) as [number, number, number, number, number, number];
      if (kind === 2) expect(c * c, problem.prompt).toBe(a * a - b * b);
      else expect(c * c, problem.prompt).toBe(a * a + b * b);
      // The printed denominators are the squares of a and b.
      const dens = [...problem.prompt.matchAll(/\/(\d+)/g)].map((m) => Number(m[1])).sort((x, y) => x - y);
      expect(dens, problem.prompt).toEqual([a * a, b * b].sort((x, y) => x - y));
    }
  });
});

function printedRows(problem: Problem): number[][] {
  const match = problem.prompt.match(/rows \((-?\d+), (-?\d+)\) and \((-?\d+), (-?\d+)\)/);
  expect(match, problem.prompt).toBeTruthy();
  return [
    [Number(match![1]), Number(match![2])],
    [Number(match![3]), Number(match![4])],
  ];
}

function symmetricEigenvalues(rows: number[][]): [number, number] {
  const a = rows[0]![0]!;
  const b = rows[0]![1]!;
  const c = rows[1]![0]!;
  const d = rows[1]![1]!;
  const trace = a + d;
  const det = a * d - b * c;
  const disc = trace * trace - 4 * det;
  const root = Math.round(Math.sqrt(disc));
  expect(root * root, disc).toBe(disc);
  const low = (trace - root) / 2;
  const high = (trace + root) / 2;
  expect(Number.isInteger(low)).toBe(true);
  expect(Number.isInteger(high)).toBe(true);
  return [low, high];
}

function integerSqrt(value: number): number {
  const root = Math.round(Math.sqrt(value));
  expect(root * root).toBe(value);
  return root;
}

function singularsOf(rows: number[][]): number[] {
  const a = rows[0]![0]!;
  const b = rows[0]![1]!;
  const c = rows[1]![0]!;
  const d = rows[1]![1]!;
  const gram = [
    [a * a + c * c, a * b + c * d],
    [a * b + c * d, b * b + d * d],
  ];
  return symmetricEigenvalues(gram).map(integerSqrt).sort((left, right) => left - right);
}

function times(rows: number[][], vector: number[]): number[] {
  return [
    rows[0]![0]! * vector[0]! + rows[0]![1]! * vector[1]!,
    rows[1]![0]! * vector[0]! + rows[1]![1]! * vector[1]!,
  ];
}

function transpose(rows: number[][]): number[][] {
  return [
    [rows[0]![0]!, rows[1]![0]!],
    [rows[0]![1]!, rows[1]![1]!],
  ];
}

function product(left: number[][], right: number[][]): number[][] {
  return [times(left, [right[0]![0]!, right[1]![0]!]), times(left, [right[0]![1]!, right[1]![1]!] )].map((column, index, columns) => {
    if (index === 0) return [columns[0]![0]!, columns[1]![0]!];
    return [columns[0]![1]!, columns[1]![1]!];
  });
}

function isIdentity(rows: number[][]): boolean {
  return rows.every((row, index) => row.every((value, column) => value === (index === column ? 1 : 0)));
}

describe("linear algebra singular values, orthogonal matrices, and projections", () => {
  it("names the new topics in the linear algebra summary", () => {
    const summary = TIERS.find((tier) => tier.id === "linear-algebra")?.summary ?? "";
    expect(summary).toMatch(/singular values/);
    expect(summary).toMatch(/orthogonal/);
    expect(summary).toMatch(/projections/);
  });

  it("recomputes singular values from A transpose A, including rank", () => {
    const grouped = bandsOf("linear-algebra", /^Singular values\./, 2200);
    const ranks = new Set<number>();
    let sawZero = false;
    for (const [solved, items] of grouped) {
      expect(items.length, `band ${solved}`).toBeGreaterThan(8);
      for (const problem of items) {
        expect(problem.prompt).not.toMatch(/\\[a-zA-Z]/);
        expect(problem.tex).toMatch(/\?/);
        const rows = printedRows(problem);
        const sigmas = singularsOf(rows);
        if (problem.prompt.includes("What is the rank")) {
          expect(solved).toBe(20);
          expect(problem.answer).toBe(sigmas.filter((value) => value !== 0).length);
          ranks.add(problem.answer as number);
        } else {
          expect(values(problem)).toEqual(sigmas);
          if (sigmas.includes(0)) sawZero = true;
        }
        expect(given(problem).slice(0, 4)).toEqual(rows.flat());
        expectStoredAnswerGrades(problem);
      }
    }
    expect(ranks).toEqual(new Set([0, 1, 2]));
    expect(sawZero).toBe(true);
  });

  it("checks singular vectors against the printed eigenvalue", () => {
    const grouped = bandsOf("linear-algebra", /^Singular vector\./, 2200);
    const sources = new Set<string>();
    for (const [solved, items] of grouped) {
      expect(items.length, `band ${solved}`).toBeGreaterThan(8);
      for (const problem of items) {
        const rows = printedRows(problem);
        const lambda = Number(problem.prompt.match(/eigenvalue (-?\d+)/)?.[1]);
        const [low, high] = symmetricEigenvalues(rows);
        expect([low, high]).toContain(lambda);
        if (problem.prompt.includes("larger eigenvalue")) expect(lambda).toBe(Math.max(low, high));
        const vector = values(problem);
        expect(times(rows, vector)).toEqual(vector.map((entry) => lambda * entry));
        expect(vector.some((entry) => entry !== 0)).toBe(true);
        expect(gradeAnswer(problem, vector.map((entry) => entry * 2).join(", "))).toBe("correct");
        expect(gradeAnswer(problem, "0, 0")).toBe("incorrect");
        expectStoredAnswerGrades(problem);
        if (solved === 20) sources.add(problem.prompt.includes("A A transpose") ? "left" : "right");
      }
    }
    expect(sources).toEqual(new Set(["left", "right"]));
  });

  it("accepts an orthogonal matrix only when Q transpose Q is the identity", () => {
    const grouped = bandsOf("linear-algebra", /^Orthogonal\./, 2200);
    const answers = new Set<string>();
    const dets = new Set<number>();
    for (const [solved, items] of grouped) {
      expect(items.length, `band ${solved}`).toBeGreaterThan(8);
      for (const problem of items) {
        const rows = printedRows(problem);
        const gram = product(transpose(rows), rows);
        const orthogonal = isIdentity(gram);
        if (problem.choice) {
          expect(problem.choice.correct).toBe(orthogonal ? "yes" : "no");
          answers.add(problem.choice.correct);
        } else {
          expect(orthogonal, problem.prompt).toBe(true);
          expect(problem.answer).toBe(rows[0]![0]! * rows[1]![1]! - rows[0]![1]! * rows[1]![0]!);
          dets.add(problem.answer as number);
        }
        expectStoredAnswerGrades(problem);
      }
    }
    expect(answers).toEqual(new Set(["yes", "no"]));
    expect(dets).toEqual(new Set([1, -1]));
  });

  it("checks projections by squaring, applying, or fixing a line vector", () => {
    const grouped = bandsOf("linear-algebra", /^Projection\./, 2200);
    const checks = new Set<string>();
    for (const [solved, items] of grouped) {
      expect(items.length, `band ${solved}`).toBeGreaterThan(8);
      for (const problem of items) {
        const rows = printedRows(problem);
        const squared = product(rows, rows);
        const projects = squared[0]![0] === rows[0]![0] && squared[0]![1] === rows[0]![1] && squared[1]![0] === rows[1]![0] && squared[1]![1] === rows[1]![1];
        if (problem.choice) {
          expect(solved).toBe(0);
          expect(problem.choice.correct).toBe(projects ? "yes" : "no");
          checks.add(problem.choice.correct);
        } else if (problem.prompt.includes("Apply P")) {
          expect(solved).toBe(8);
          const match = problem.prompt.match(/<(-?\d+), (-?\d+)>/);
          expect(match, problem.prompt).toBeTruthy();
          const vector = [Number(match![1]), Number(match![2])];
          expect(values(problem)).toEqual(times(rows, vector));
          checks.add("apply");
        } else {
          expect(solved).toBe(20);
          expect(projects).toBe(true);
          const vector = values(problem);
          expect(times(rows, vector)).toEqual(vector);
          expect(vector.some((entry) => entry !== 0)).toBe(true);
          expect(gradeAnswer(problem, vector.map((entry) => entry * -3).join(", "))).toBe("correct");
          checks.add(`${vector[0]},${vector[1]}`);
        }
        expectStoredAnswerGrades(problem);
      }
    }
    expect(checks.has("yes")).toBe(true);
    expect(checks.has("no")).toBe(true);
    expect(checks.has("apply")).toBe(true);
    expect(checks.has("1,0")).toBe(true);
    expect(checks.has("0,1")).toBe(true);
    expect(checks.has("1,1")).toBe(true);
  });
});

function pairsFrom(problem: Problem): [number, number][] {
  const found = [...problem.prompt.matchAll(/\((-?\d+), (-?\d+)\)/g)].map((match) => [Number(match[1]), Number(match[2])] as [number, number]);
  expect(found.length, problem.prompt).toBeGreaterThan(0);
  return found;
}

function pearson(points: readonly [number, number][]): number {
  const count = points.length;
  const meanX = points.reduce((sum, [x]) => sum + x, 0) / count;
  const meanY = points.reduce((sum, [, y]) => sum + y, 0) / count;
  let product = 0;
  let squareX = 0;
  let squareY = 0;
  for (const [x, y] of points) {
    product += (x - meanX) * (y - meanY);
    squareX += (x - meanX) ** 2;
    squareY += (y - meanY) ** 2;
  }
  return product / Math.sqrt(squareX * squareY);
}

function leastSquares(points: readonly [number, number][]): { slope: number; intercept: number } {
  const count = points.length;
  const meanX = points.reduce((sum, [x]) => sum + x, 0) / count;
  const meanY = points.reduce((sum, [, y]) => sum + y, 0) / count;
  let product = 0;
  let squareX = 0;
  for (const [x, y] of points) {
    product += (x - meanX) * (y - meanY);
    squareX += (x - meanX) ** 2;
  }
  const slope = product / squareX;
  return { slope, intercept: meanY - slope * meanX };
}

function strengthOf(value: number): string {
  if (value === 0) return "none";
  const size = Math.abs(value);
  const magnitude = size === 1 ? "strong" : size >= 0.5 ? "moderate" : "weak";
  return `${magnitude} ${value > 0 ? "positive" : "negative"}`;
}

describe("statistics correlation and regression", () => {
  it("names correlation and regression in the statistics summary", () => {
    const summary = TIERS.find((tier) => tier.id === "statistics")?.summary ?? "";
    expect(summary).toMatch(/correlation/);
    expect(summary).toMatch(/regression/);
  });

  it("recomputes r, including strength labels and summary sums", () => {
    const grouped = bandsOf("statistics", /^Correlation\./, 2200);
    const labels = new Set<string>();
    for (const [solved, items] of grouped) {
      expect(items.length, `band ${solved}`).toBeGreaterThan(8);
      for (const problem of items) {
        expect(problem.prompt).not.toMatch(/\\[a-zA-Z]/);
        expect(problem.tex).toMatch(/\?/);
        if (problem.choice) {
          expect(solved).toBe(20);
          const shown = problem.prompt.match(/r = (-?\d+(?:\/\d+)?)/);
          expect(shown, problem.prompt).toBeTruthy();
          const [top, bottom] = shown![1]!.split("/");
          const value = Number(top) / Number(bottom ?? 1);
          expect(problem.choice.correct).toBe(strengthOf(value));
          labels.add(problem.choice.correct);
        } else if (problem.prompt.includes("sum of products")) {
          const [product, xx, yy] = given(problem);
          expect(problem.answer).toBeCloseTo(product! / Math.sqrt(xx! * yy!), 12);
        } else {
          expect(problem.answer).toBeCloseTo(pearson(pairsFrom(problem)), 12);
        }
        expectStoredAnswerGrades(problem);
      }
    }
    expect(labels.has("strong positive")).toBe(true);
    expect(labels.has("strong negative")).toBe(true);
    expect(labels.has("moderate positive")).toBe(true);
    expect(labels.has("weak positive")).toBe(true);
    expect(labels.has("none")).toBe(true);
  });

  it("reads scatter direction from the points or the written pattern", () => {
    const grouped = bandsOf("statistics", /^Scatter\./, 2200);
    const labels = new Set<string>();
    for (const [solved, items] of grouped) {
      expect(items.length, `band ${solved}`).toBeGreaterThan(8);
      for (const problem of items) {
        if (solved === 20) {
          const sentence = problem.prompt.slice(0, problem.prompt.indexOf(" On a line means"));
          const want = sentence.includes("no linear pattern")
            ? "none"
            : `${sentence.includes("straight line") ? "strong" : sentence.includes("clear but not perfect") ? "moderate" : "weak"} ${sentence.includes("fall") ? "negative" : "positive"}`;
          expect(problem.choice?.correct, problem.prompt).toBe(want);
          labels.add(want);
        } else {
          const value = pearson(pairsFrom(problem));
          const want = value > 0 ? "positive" : value < 0 ? "negative" : "none";
          expect(problem.choice?.correct, problem.prompt).toBe(want);
          labels.add(want);
        }
        expectStoredAnswerGrades(problem);
      }
    }
    expect(labels.has("positive")).toBe(true);
    expect(labels.has("negative")).toBe(true);
    expect(labels.has("none")).toBe(true);
    expect(labels.has("strong positive")).toBe(true);
    expect(labels.has("moderate negative")).toBe(true);
    expect(labels.has("weak positive")).toBe(true);
  });

  it("recomputes least-squares slope and intercept", () => {
    const grouped = bandsOf("statistics", /^Regression\./, 2200);
    for (const [solved, items] of grouped) {
      expect(items.length, `band ${solved}`).toBeGreaterThan(8);
      for (const problem of items) {
        const fit = leastSquares(pairsFrom(problem));
        const got = values(problem);
        if (problem.prompt.includes("then the y-intercept")) {
          expect(solved).toBe(20);
          expect(got[0]).toBeCloseTo(fit.slope, 12);
          expect(got[1]).toBeCloseTo(fit.intercept, 12);
        } else if (problem.prompt.includes("slope")) {
          expect(got[0]).toBeCloseTo(fit.slope, 12);
        } else {
          expect(got[0]).toBeCloseTo(fit.intercept, 12);
        }
        expectStoredAnswerGrades(problem);
      }
    }
  });

  it("predicts from the printed line and subtracts to get the residual", () => {
    const predictions = bandsOf("statistics", /^Prediction\./, 1800);
    const residuals = bandsOf("statistics", /^Residual\./, 1800);
    for (const [solved, items] of predictions) {
      expect(items.length, `prediction ${solved}`).toBeGreaterThan(6);
      for (const problem of items) {
        const [numerator, denominator, intercept, x] = given(problem);
        expect(problem.answer).toBe((numerator! * x!) / denominator! + intercept!);
        expectStoredAnswerGrades(problem);
      }
    }
    for (const [solved, items] of residuals) {
      expect(items.length, `residual ${solved}`).toBeGreaterThan(6);
      for (const problem of items) {
        const [numerator, denominator, intercept, x, observed] = given(problem);
        const predicted = (numerator! * x!) / denominator! + intercept!;
        expect(problem.answer).toBe(observed! - predicted);
        expectStoredAnswerGrades(problem);
      }
    }
  });

  it("squares r and turns that fraction into a percent", () => {
    const grouped = bandsOf("statistics", /^R squared\./, 2200);
    let sawPercent = false;
    for (const [solved, items] of grouped) {
      expect(items.length, `band ${solved}`).toBeGreaterThan(6);
      for (const problem of items) {
        if (problem.prompt.includes("How many percent")) {
          expect(solved).toBe(20);
          const [numerator, denominator] = given(problem);
          expect(problem.answer).toBe((numerator! * 100) / denominator!);
          sawPercent = true;
        } else {
          const shown = problem.prompt.match(/r = (-?\d+(?:\/\d+)?)/);
          expect(shown, problem.prompt).toBeTruthy();
          const [top, bottom] = shown![1]!.split("/");
          const value = Number(top) / Number(bottom ?? 1);
          expect(problem.answer).toBeCloseTo(value * value, 12);
        }
        expectStoredAnswerGrades(problem);
      }
    }
    expect(sawPercent).toBe(true);
  });
});

describe("statistics degrees of freedom", () => {
  it("names degrees of freedom in the statistics summary", () => {
    const summary = TIERS.find((tier) => tier.id === "statistics")?.summary ?? "";
    expect(summary).toMatch(/degrees of freedom/);
  });

  it("asks for n - 1 on one sample and n1 + n2 - 2 on two samples", () => {
    const grouped = bandsOf("statistics", /^Degrees of freedom\./, 2400);
    let sawVariance = false;
    let sawChi = false;
    for (const [solved, items] of grouped) {
      expect(items.length, `band ${solved}`).toBeGreaterThan(8);
      for (const problem of items) {
        expect(problem.prompt).not.toMatch(/\\[a-zA-Z]/);
        expect(problem.tex).toMatch(/\?/);
        expect(problem.answer).toEqual(expect.any(Number));
        expect(Number.isInteger(problem.answer)).toBe(true);
        const nums = given(problem);
        if (solved === 20) {
          expect(problem.prompt).toContain("two-sample");
          expect(nums).toHaveLength(2);
          expect(problem.answer).toBe(nums[0]! + nums[1]! - 2);
        } else {
          expect(problem.prompt).not.toContain("two-sample");
          expect(nums).toHaveLength(1);
          expect(problem.answer).toBe(nums[0]! - 1);
          if (solved === 0) expect(problem.prompt).toContain("mean");
          if (solved === 8 && problem.prompt.includes("chi-square")) sawChi = true;
          if (solved === 8 && problem.prompt.includes("used for a variance")) sawVariance = true;
        }
        expectStoredAnswerGrades(problem);
      }
    }
    expect(sawVariance).toBe(true);
    expect(sawChi).toBe(true);
  });
});

describe("tensor calculus", () => {
  it("slots after tensors and before matrix calculus", () => {
    const level = (id: string) => TIERS.find((tier) => tier.id === id)?.level;
    expect(level("tensors")).toBe(25);
    expect(level("tensor-calculus")).toBe(26);
    expect(level("matrix-calculus")).toBe(27);
    expect(level("abstract-algebra-groups")).toBe(31);
    const summary = TIERS.find((tier) => tier.id === "tensor-calculus")?.summary ?? "";
    expect(summary).toMatch(/Christoffel/);
    expect(summary).toMatch(/divergence/);
  });

  it("lowers and raises an index from the printed metric", () => {
    const lowered = bandsOf("tensor-calculus", /^Lower index\./, 1600);
    const raised = bandsOf("tensor-calculus", /^Raise index\./, 1600);
    let sawDiagonal = false;
    let sawFull = false;
    expect(lowered.get(20)?.length ?? 0).toBe(0);
    expect(raised.get(0)?.length ?? 0).toBe(0);
    for (const [solved, items] of lowered) {
      if (solved === 20) continue;
      expect(items.length, `lower ${solved}`).toBeGreaterThan(8);
      for (const problem of items) {
        expect(problem.prompt).not.toMatch(/\\[a-zA-Z]/);
        expect(problem.tex).toMatch(/\?/);
        if (problem.prompt.includes("diagonal")) {
          expect(solved).toBe(0);
          sawDiagonal = true;
          const shown = problem.prompt.match(/entries (-?\d+) and (-?\d+)\. The vector components are (-?\d+) and (-?\d+)/);
          expect(shown, problem.prompt).toBeTruthy();
          const g1 = Number(shown![1]);
          const g2 = Number(shown![2]);
          const v1 = Number(shown![3]);
          const v2 = Number(shown![4]);
          const index = problem.prompt.includes("first") ? 1 : 2;
          expect(problem.answer).toBe(index === 1 ? g1 * v1 : g2 * v2);
        } else {
          expect(solved).toBe(8);
          sawFull = true;
          const shown = problem.prompt.match(/rows \((-?\d+), (-?\d+)\) and \((-?\d+), (-?\d+)\)\. The vector components are (-?\d+) and (-?\d+)/);
          expect(shown, problem.prompt).toBeTruthy();
          const g11 = Number(shown![1]);
          const g12 = Number(shown![2]);
          const g22 = Number(shown![4]);
          const v1 = Number(shown![5]);
          const v2 = Number(shown![6]);
          const index = problem.prompt.includes("first") ? 1 : 2;
          expect(problem.answer).toBe(index === 1 ? g11 * v1 + g12 * v2 : g12 * v1 + g22 * v2);
        }
        expectStoredAnswerGrades(problem);
      }
    }
    for (const [solved, items] of raised) {
      if (solved === 0) continue;
      expect(items.length, `raise ${solved}`).toBeGreaterThan(8);
      expect(solved).toBeGreaterThan(0);
      for (const problem of items) {
        const shown = problem.prompt.match(/entries (-?\d+) and (-?\d+)\. The lowered components are (-?\d+) and (-?\d+)/);
        expect(shown, problem.prompt).toBeTruthy();
        const g1 = Number(shown![1]);
        const g2 = Number(shown![2]);
        const w1 = Number(shown![3]);
        const w2 = Number(shown![4]);
        const index = problem.prompt.includes("first") ? 1 : 2;
        expect(g1).not.toBe(0);
        expect(g2).not.toBe(0);
        expect(problem.answer).toBe(index === 1 ? w1 / g1 : w2 / g2);
        expectStoredAnswerGrades(problem);
      }
    }
    expect(sawDiagonal).toBe(true);
    expect(sawFull).toBe(true);
  });

  it("evaluates Christoffel symbols and one covariant derivative", () => {
    const symbols = bandsOf("tensor-calculus", /^Christoffel\./, 1600);
    const derivatives = bandsOf("tensor-calculus", /^Covariant derivative\./, 1600);
    let sawFlat = false;
    let sawPolar = false;
    for (const [solved, items] of symbols) {
      expect(items.length, `christoffel ${solved}`).toBeGreaterThan(8);
      for (const problem of items) {
        if (problem.prompt.includes("constant diagonal")) {
          expect(solved).toBe(0);
          expect(problem.answer).toBe(0);
          sawFlat = true;
        } else {
          expect(solved).toBeGreaterThan(0);
          const shown = problem.prompt.match(/At r = (-?\d+)/);
          expect(shown, problem.prompt).toBeTruthy();
          expect(problem.answer).toBe(-Number(shown![1]));
          sawPolar = true;
        }
        expectStoredAnswerGrades(problem);
      }
    }
    expect(derivatives.get(8)?.length ?? 0).toBe(0);
    for (const [solved, items] of derivatives) {
      if (solved === 8) continue;
      expect(items.length, `covariant ${solved}`).toBeGreaterThan(8);
      for (const problem of items) {
        if (problem.prompt.includes("Cartesian")) {
          expect(solved).toBe(0);
          const shown = problem.prompt.match(/equals (-?\d+) times x/);
          expect(shown, problem.prompt).toBeTruthy();
          expect(problem.answer).toBe(Number(shown![1]));
        } else {
          expect(solved).toBe(20);
          const radius = problem.prompt.match(/At r = (-?\d+)/);
          const theta = problem.prompt.match(/v theta equals (-?\d+)/);
          expect(radius, problem.prompt).toBeTruthy();
          expect(theta, problem.prompt).toBeTruthy();
          expect(problem.answer).toBe(-Number(radius![1]) * Number(theta![1]));
        }
        expectStoredAnswerGrades(problem);
      }
    }
    expect(sawFlat).toBe(true);
    expect(sawPolar).toBe(true);
  });

  it("computes a Ricci scalar and a divergence-theorem flux", () => {
    const curvature = bandsOf("tensor-calculus", /^Ricci scalar\./, 1600);
    const flux = bandsOf("tensor-calculus", /^Divergence\./, 1600);
    let sawPlane = false;
    let sawSphere = false;
    let sawFactor = false;
    for (const [solved, items] of curvature) {
      expect(items.length, `ricci ${solved}`).toBeGreaterThan(8);
      for (const problem of items) {
        if (problem.prompt.includes("flat plane")) {
          expect(solved).toBe(0);
          expect(problem.answer).toBe(0);
          sawPlane = true;
        } else if (problem.prompt.includes("a squared times")) {
          expect(solved).toBe(8);
          const shown = problem.prompt.match(/a = (-?\d+)/);
          expect(shown, problem.prompt).toBeTruthy();
          expect(Number(shown![1])).toBeGreaterThan(0);
          expect(problem.answer).toBe(2);
          sawFactor = true;
        } else {
          expect(solved).toBe(20);
          const shown = problem.prompt.match(/a = (-?\d+)/);
          expect(shown, problem.prompt).toBeTruthy();
          const radius = Number(shown![1]);
          expect(problem.answer).toBe(2 / (radius * radius));
          sawSphere = true;
        }
        expectStoredAnswerGrades(problem);
      }
    }
    for (const [solved, items] of flux) {
      expect(items.length, `divergence ${solved}`).toBeGreaterThan(8);
      for (const problem of items) {
        if (problem.prompt.includes("constant vector")) {
          expect(solved).toBe(0);
          expect(problem.answer).toBe(0);
        } else if (problem.prompt.includes("divergence is 1")) {
          expect(solved).toBe(8);
          const shown = problem.prompt.match(/width (-?\d+) and height (-?\d+)/);
          expect(shown, problem.prompt).toBeTruthy();
          expect(problem.answer).toBe(Number(shown![1]) * Number(shown![2]));
        } else {
          expect(solved).toBe(20);
          const coeffs = problem.prompt.match(/v x equals (-?\d+) times x and v y equals (-?\d+) times y/);
          const size = problem.prompt.match(/width (-?\d+) and height (-?\d+)/);
          expect(coeffs, problem.prompt).toBeTruthy();
          expect(size, problem.prompt).toBeTruthy();
          const divergence = Number(coeffs![1]) + Number(coeffs![2]);
          expect(problem.answer).toBe(divergence * Number(size![1]) * Number(size![2]));
        }
        expectStoredAnswerGrades(problem);
      }
    }
    expect(sawPlane).toBe(true);
    expect(sawFactor).toBe(true);
    expect(sawSphere).toBe(true);
  });
});

function parseSets(list: string): number[][] {
  return list.replace(/\band\b/g, ",").split(",").map((part) => part.trim()).filter(Boolean).map((cleaned) => {
    if (cleaned === "empty") return [];
    return cleaned.split(/\s+/).map(Number);
  });
}

function setKey(set: readonly number[]): string {
  return [...set].sort((a, b) => a - b).join(" ");
}

function hasSet(opens: readonly number[][], set: readonly number[]): boolean {
  const key = setKey(set);
  return opens.some((open) => setKey(open) === key);
}

function pointList(opens: readonly number[][]): number[] {
  return [...new Set(opens.flat())].sort((a, b) => a - b);
}

function separates(opens: readonly number[][], axiom: string): boolean {
  const points = pointList(opens);
  for (let i = 0; i < points.length; i += 1) {
    for (let j = i + 1; j < points.length; j += 1) {
      const left = points[i]!;
      const right = points[j]!;
      const leftOnly = opens.filter((open) => open.includes(left) && !open.includes(right));
      const rightOnly = opens.filter((open) => open.includes(right) && !open.includes(left));
      if (axiom === "T0") {
        if (leftOnly.length + rightOnly.length === 0) return false;
      } else if (axiom === "T1") {
        if (leftOnly.length === 0 || rightOnly.length === 0) return false;
      } else {
        const disjoint = leftOnly.some((nearLeft) => rightOnly.some((nearRight) => nearLeft.every((point) => !nearRight.includes(point))));
        if (!disjoint) return false;
      }
    }
  }
  return true;
}

function relationOf(left: readonly number[][], right: readonly number[][]): string {
  const leftHasRight = right.every((set) => hasSet(left, set));
  const rightHasLeft = left.every((set) => hasSet(right, set));
  if (leftHasRight && rightHasLeft) return "equal";
  if (leftHasRight) return "finer";
  if (rightHasLeft) return "coarser";
  return "neither";
}

function productOpens(left: readonly number[][], right: readonly number[][]): number {
  const masks: number[] = [];
  for (const across of left) {
    for (const down of right) {
      let mask = 0;
      for (const i of across) for (const j of down) mask |= 1 << ((i - 1) * 2 + (j - 1));
      masks.push(mask);
    }
  }
  const open = new Set<number>([0]);
  const queue = [0];
  while (queue.length > 0) {
    const current = queue.pop() ?? 0;
    for (const mask of masks) {
      const next = current | mask;
      if (!open.has(next)) {
        open.add(next);
        queue.push(next);
      }
    }
  }
  return open.size;
}

function generatedCount(blocks: readonly number[][], subbasis: boolean): number {
  const points = [1, 2];
  let source = blocks;
  if (subbasis) {
    const found: number[][] = [points];
    const count = 1 << blocks.length;
    for (let mask = 1; mask < count; mask += 1) {
      let current = [...points];
      blocks.forEach((block, index) => {
        if ((mask & (1 << index)) === 0) return;
        current = current.filter((point) => block.includes(point));
      });
      if (!found.some((set) => setKey(set) === setKey(current))) found.push(current);
    }
    source = found;
  }
  const unions: number[][] = [[]];
  const count = 1 << source.length;
  for (let mask = 1; mask < count; mask += 1) {
    const merged = new Set<number>();
    source.forEach((block, index) => {
      if ((mask & (1 << index)) === 0) return;
      for (const point of block) merged.add(point);
    });
    const set = [...merged];
    if (!unions.some((item) => setKey(item) === setKey(set))) unions.push(set);
  }
  return unions.length;
}

describe("general topology", () => {
  it("slots after point-set topology", () => {
    const level = (id: string) => TIERS.find((tier) => tier.id === id)?.level;
    expect(level("point-set-topology")).toBe(28);
    expect(level("general-topology")).toBe(29);
    expect(level("differential-topology")).toBe(30);
    expect(level("abstract-algebra-groups")).toBe(31);
  });

  it("checks separation, comparison, products, maps, and bases from the printed sets", () => {
    const grouped = bandsOf("general-topology", /^(Hausdorff|T1|T0|Compare|Product|Basis|Subbasis|Continuous|Open map|Closed map)\./, 2000);
    const saw = new Set<string>();
    for (const [solved, items] of grouped) {
      expect(items.length, `band ${solved}`).toBeGreaterThan(20);
      for (const problem of items) {
        expect(problem.prompt).not.toMatch(/\\[a-zA-Z]/);
        expect(problem.tex).toMatch(/\?/);
        const prefix = problem.prompt.slice(0, problem.prompt.indexOf("."));
        saw.add(`${solved}:${prefix}`);
        if (prefix === "Hausdorff" || prefix === "T1" || prefix === "T0") {
          const opens = parseSets(problem.prompt.match(/Open sets are ([^.]+)\./)![1]!);
          expect(problem.choice?.correct).toBe(separates(opens, prefix) ? "yes" : "no");
        } else if (prefix === "Compare") {
          const left = parseSets(problem.prompt.match(/Topology A has open sets ([^.]+)\./)![1]!);
          const right = parseSets(problem.prompt.match(/Topology B has open sets ([^.]+)\./)![1]!);
          expect(problem.choice?.correct).toBe(relationOf(left, right));
        } else if (prefix === "Product") {
          const left = parseSets(problem.prompt.match(/first space has points 1, 2 and open sets ([^.]+)\./)![1]!);
          const right = parseSets(problem.prompt.match(/second space has points 1, 2 and open sets ([^.]+)\./)![1]!);
          expect(problem.answer).toBe(productOpens(left, right));
        } else if (prefix === "Basis" || prefix === "Subbasis") {
          const blocks = parseSets(problem.prompt.match(prefix === "Basis" ? /The blocks are ([^.]+)\./ : /The sets are ([^.]+)\./)![1]!);
          expect(problem.answer).toBe(generatedCount(blocks, prefix === "Subbasis"));
        } else {
          const domain = parseSets(problem.prompt.match(/Domain open sets are ([^.]+)\./)![1]!);
          const codomain = parseSets(problem.prompt.match(/Codomain open sets are ([^.]+)\./)![1]!);
          const map = [...problem.prompt.matchAll(/(\d+) to (\d+)/g)].map((item) => Number(item[2]));
          const preimage = (target: number[]) => map.flatMap((image, index) => (target.includes(image) ? [index + 1] : []));
          const image = (source: number[]) => [...new Set(source.map((point) => map[point - 1]!))].sort((a, b) => a - b);
          if (prefix === "Continuous") {
            expect(problem.choice?.correct).toBe(codomain.every((open) => hasSet(domain, preimage(open))) ? "yes" : "no");
          } else if (prefix === "Open map") {
            expect(problem.choice?.correct).toBe(domain.every((open) => hasSet(codomain, image(open))) ? "yes" : "no");
          } else {
            const domainPoints = pointList(domain);
            const codomainPoints = pointList(codomain);
            const domainClosed = domain.map((open) => domainPoints.filter((point) => !open.includes(point)));
            const codomainClosed = codomain.map((open) => codomainPoints.filter((point) => !open.includes(point)));
            expect(problem.choice?.correct).toBe(domainClosed.every((closed) => hasSet(codomainClosed, image(closed))) ? "yes" : "no");
          }
        }
        expectStoredAnswerGrades(problem);
      }
    }
    expect(saw.has("0:Hausdorff")).toBe(true);
    expect(saw.has("8:T1")).toBe(true);
    expect(saw.has("20:T0")).toBe(true);
    expect(saw.has("20:Subbasis")).toBe(true);
    expect(saw.has("8:Open map")).toBe(true);
    expect(saw.has("20:Closed map")).toBe(true);
  });
});

describe("differential topology", () => {
  it("computes tangents, Hessians, height, regularity, degree, and zeros", () => {
    const grouped = bandsOf("differential-topology", /^(Tangent|Critical point|Height|Regularity|Degree|Vector field)\./, 1600);
    const saw = new Set<string>();
    for (const [solved, items] of grouped) {
      expect(items.length, `band ${solved}`).toBeGreaterThan(20);
      for (const problem of items) {
        expect(problem.prompt).not.toMatch(/\\[a-zA-Z]/);
        expect(problem.tex).toMatch(/\?/);
        const prefix = problem.prompt.slice(0, problem.prompt.indexOf("."));
        saw.add(`${solved}:${prefix}`);
        if (prefix === "Tangent") {
          if (problem.prompt.includes("u v")) {
            const shown = problem.prompt.match(/u = (-?\d+) and v = (-?\d+)/);
            expect(shown, problem.prompt).toBeTruthy();
            const alongU = problem.prompt.includes("respect to u");
            expect(problem.answer).toBe(alongU ? Number(shown![2]) : Number(shown![1]));
          } else if (problem.prompt.includes("u^2")) {
            const scale = problem.prompt.match(/\(u, v, (-?\d+) u\^2\)/);
            const at = problem.prompt.match(/At u = (-?\d+)/);
            expect(scale, problem.prompt).toBeTruthy();
            expect(at, problem.prompt).toBeTruthy();
            expect(problem.answer).toBe(2 * Number(scale![1]) * Number(at![1]));
          } else {
            const shown = problem.prompt.match(/r\(u, v\) = \((-?\d+) u/);
            expect(shown, problem.prompt).toBeTruthy();
            expect(problem.answer).toBe(Number(shown![1]));
          }
        } else if (prefix === "Critical point") {
          const shown = problem.prompt.match(/f xx = (-?\d+), f yy = (-?\d+), and f xy = (-?\d+)/);
          expect(shown, problem.prompt).toBeTruthy();
          const fxx = Number(shown![1]);
          const fyy = Number(shown![2]);
          const fxy = Number(shown![3]);
          const determinant = fxx * fyy - fxy * fxy;
          const kind = determinant < 0 ? "saddle" : fxx > 0 ? "min" : "max";
          expect(problem.choice?.correct).toBe(kind);
        } else if (prefix === "Height") {
          if (problem.prompt.includes("circle")) expect(problem.answer).toBe(2);
          else if (problem.prompt.includes("sphere")) expect(problem.answer).toBe(2);
          else expect(problem.answer).toBe(4);
        } else if (prefix === "Regularity") {
          if (problem.prompt.includes("|x|") && !problem.prompt.includes("x|x|")) expect(problem.choice?.correct).toBe("continuous");
          else if (problem.prompt.includes("x|x|")) expect(problem.choice?.correct).toBe("c1");
          else expect(problem.choice?.correct).toBe("smooth");
        } else if (prefix === "Degree") {
          if (problem.prompt.includes("composition")) {
            const shown = problem.prompt.match(/degree (-?\d+) is followed by a circle map of degree (-?\d+)/);
            expect(shown, problem.prompt).toBeTruthy();
            expect(problem.answer).toBe(Number(shown![1]) * Number(shown![2]));
          } else {
            const shown = problem.prompt.match(/to (-?\d+) t/);
            expect(shown, problem.prompt).toBeTruthy();
            expect(problem.answer).toBe(Number(shown![1]));
          }
        } else if (problem.prompt.includes("On the plane")) {
          expect(problem.answer).toBe(problem.prompt.includes(", y)") ? 0 : 1);
        } else if (problem.prompt.includes("x^2 + 1")) {
          expect(problem.answer).toBe(0);
        } else if (problem.prompt.includes(")^2")) {
          expect(problem.answer).toBe(1);
        } else if (problem.prompt.includes(")(")) {
          expect(problem.answer).toBe(2);
        } else if (problem.prompt.includes(" x + ") || problem.prompt.includes(" x - ")) {
          expect(problem.answer).toBe(1);
        } else {
          expect(problem.answer).toBe(0);
        }
        expectStoredAnswerGrades(problem);
      }
    }
    expect(saw.has("0:Tangent")).toBe(true);
    expect(saw.has("20:Critical point")).toBe(true);
    expect(saw.has("20:Height")).toBe(true);
    expect(saw.has("8:Regularity")).toBe(true);
    expect(saw.has("20:Degree")).toBe(true);
    expect(saw.has("20:Vector field")).toBe(true);
  });
});

function powersOf(token: string): { x: number; y: number } {
  const xMatch = token.match(/x\^(\d+)/);
  const yMatch = token.match(/y\^(\d+)/);
  return {
    x: xMatch ? Number(xMatch[1]) : token.includes("x") ? 1 : 0,
    y: yMatch ? Number(yMatch[1]) : token.includes("y") ? 1 : 0,
  };
}

function termDegree(token: string): number {
  const powers = powersOf(token);
  return powers.x + powers.y;
}

function polynomialDegree(text: string): number {
  const body = text.replace(/\s/g, "");
  const pieces = body.replace(/-/g, "+-").split("+").filter(Boolean);
  return pieces.reduce((best, piece) => Math.max(best, termDegree(piece.replace(/^-/, ""))), 0);
}

function evalAt(text: string, x: number, yForX: boolean): { constant: number; slope: number } {
  const compact = text.replace(/\s/g, "");
  const pieces = compact.replace(/-/g, "+-").split("+").filter(Boolean);
  let constant = 0;
  let slope = 0;
  for (const piece of pieces) {
    const negative = piece.startsWith("-");
    const body = piece.replace(/^-/, "");
    const coeffMatch = body.match(/^(\d+)/);
    const coeff = (coeffMatch ? Number(coeffMatch[1]) : 1) * (negative ? -1 : 1);
    const powers = powersOf(body);
    const xPart = x ** powers.x;
    if (yForX) {
      constant += coeff * x ** (powers.x + powers.y);
    } else if (powers.y === 0) constant += coeff * xPart;
    else slope += coeff * xPart;
  }
  return { constant, slope };
}

describe("algebraic geometry", () => {
  it("is the tier after groups", () => {
    const level = (id: string) => TIERS.find((tier) => tier.id === id)?.level;
    expect(level("abstract-algebra-groups")).toBe(31);
    expect(level("algebraic-geometry")).toBe(32);
  });

  it("checks points, degree, ideals, Bezout, and singular points from the prompt", () => {
    const grouped = bandsOf("algebraic-geometry", /^(On the curve|Degree|Ideal|Bezout|Singular)\./, 1600);
    const saw = new Set<string>();
    for (const [solved, items] of grouped) {
      expect(items.length, `band ${solved}`).toBeGreaterThan(20);
      for (const problem of items) {
        expect(problem.prompt).not.toMatch(/\\[a-zA-Z]/);
        expect(problem.tex).toMatch(/\?/);
        const prefix = problem.prompt.slice(0, problem.prompt.indexOf("."));
        saw.add(`${solved}:${prefix}`);
        if (prefix === "On the curve") {
          const point = problem.prompt.match(/\((-?\d+), (-?\d+)\)/);
          expect(point, problem.prompt).toBeTruthy();
          const x = Number(point![1]);
          const y = Number(point![2]);
          let on = false;
          if (problem.prompt.includes("y = x^2")) on = y === x * x;
          else if (problem.prompt.includes("y^2 = x^3 - x")) on = y * y === x * x * x - x;
          else {
            const radius = problem.prompt.match(/x\^2 \+ y\^2 = (-?\d+)/);
            expect(radius, problem.prompt).toBeTruthy();
            on = x * x + y * y === Number(radius![1]);
          }
          expect(problem.choice?.correct).toBe(on ? "yes" : "no");
        } else if (prefix === "Degree") {
          const equation = problem.prompt.match(/The curve is (.+) = 0/)![1]!;
          expect(problem.answer).toBe(polynomialDegree(equation));
        } else if (prefix === "Ideal") {
          if (problem.prompt.includes("A monomial")) {
            const generator = powersOf(problem.prompt.match(/generated by ([^.]+)\./)![1]!);
            const member = powersOf(problem.prompt.match(/The polynomial is ([^.]+)\./)![1]!);
            const yes = member.x >= generator.x && member.y >= generator.y;
            expect(problem.choice?.correct).toBe(yes ? "yes" : "no");
          } else if (problem.prompt.includes("y - x")) {
            const poly = problem.prompt.match(/The polynomial is ([^.]+)\./)![1]!;
            const value = evalAt(poly, 3, true);
            expect(problem.choice?.correct).toBe(value.constant === 0 && value.slope === 0 ? "yes" : "no");
          } else {
            const rootText = problem.prompt.match(/generated by ([^.]+)\./)![1]!;
            const root = rootText === "x" ? 0 : rootText.includes("+") ? -Number(rootText.match(/(\d+)/)![1]) : Number(rootText.match(/(\d+)/)![1]);
            const poly = problem.prompt.match(/The polynomial is ([^.]+)\./)![1]!;
            const value = evalAt(poly, root, false);
            expect(problem.choice?.correct).toBe(value.constant === 0 && value.slope === 0 ? "yes" : "no");
          }
        } else if (prefix === "Bezout") {
          const curves = problem.prompt.match(/The curves are (.+) and (.+)\. They/)!;
          expect(problem.answer).toBe(polynomialDegree(curves[1]!.replace(" = 0", "")) * polynomialDegree(curves[2]!.replace(" = 0", "")));
        } else if (problem.prompt.includes("How many")) {
          expect(problem.answer).toBe(problem.prompt.includes("y - x^2") ? 0 : 1);
        } else if (problem.prompt.includes("y^2 = x^3")) {
          expect(problem.answer).toEqual([0, 0]);
        } else {
          const yPart = problem.prompt.match(/\(y(?: ([+-]) (\d+))?\)\^2/);
          const xPart = problem.prompt.match(/\(x(?: ([+-]) (\d+))?\)\^3/);
          const y = !yPart?.[1] ? 0 : yPart[1] === "-" ? Number(yPart[2]) : -Number(yPart[2]);
          const x = !xPart?.[1] ? 0 : xPart[1] === "-" ? Number(xPart[2]) : -Number(xPart[2]);
          expect(problem.answer).toEqual([x, y]);
        }
        expectStoredAnswerGrades(problem);
      }
    }
    expect(saw.has("0:On the curve")).toBe(true);
    expect(saw.has("8:Ideal")).toBe(true);
    expect(saw.has("20:Bezout")).toBe(true);
    expect(saw.has("20:Singular")).toBe(true);
    expect(saw.has("0:Degree")).toBe(true);
  });
});

function binomial(n: number, k: number): number {
  let value = 1;
  for (let i = 1; i <= k; i += 1) value = (value * (n - k + i)) / i;
  return value;
}

describe("stochastic processes", () => {
  it("sits after statistics and before tensors", () => {
    const level = (id: string) => TIERS.find((tier) => tier.id === id)?.level;
    expect(level("statistics")).toBe(23);
    expect(level("stochastic-processes")).toBe(24);
    expect(level("tensors")).toBe(25);
  });

  it("recomputes transitions, steady states, absorption, walks, Poisson counts, and martingales", () => {
    const grouped = bandsOf(
      "stochastic-processes",
      /^(Transition|Steady state|Absorption|Random walk|Poisson|Martingale)\./,
      1600,
    );
    const saw = new Set<string>();
    for (const [solved, items] of grouped) {
      expect(items.length, `band ${solved}`).toBeGreaterThan(20);
      for (const problem of items) {
        expect(problem.prompt).not.toMatch(/\\[a-zA-Z]/);
        expect(problem.tex).toMatch(/\?/);
        const prefix = problem.prompt.slice(0, problem.prompt.indexOf("."));
        saw.add(`${solved}:${prefix}`);
        if (prefix === "Transition") {
          const first = problem.prompt.match(/first row is (\d+)\/4, (\d+)\/4/);
          const second = problem.prompt.match(/second row is (\d+)\/4, (\d+)\/4/);
          expect(first, problem.prompt).toBeTruthy();
          expect(second, problem.prompt).toBeTruthy();
          const quarters = [Number(first![1]), Number(first![2]), Number(second![1]), Number(second![2])];
          const steps = Number(problem.prompt.match(/After (\d+) step/)![1]);
          const state = Number(problem.prompt.match(/probability of state (\d+)/)![1]);
          let at1 = 1;
          let at2 = 0;
          for (let step = 0; step < steps; step += 1) {
            const next1 = at1 * (quarters[0]! / 4) + at2 * (quarters[2]! / 4);
            const next2 = at1 * (quarters[1]! / 4) + at2 * (quarters[3]! / 4);
            at1 = next1;
            at2 = next2;
          }
          expect(problem.answer).toBe(state === 1 ? at1 : at2);
        } else if (prefix === "Steady state") {
          const leave1 = Number(problem.prompt.match(/State 1 sends (\d+)/)![1]);
          const leave2 = Number(problem.prompt.match(/State 2 sends (\d+)/)![1]);
          const state = Number(problem.prompt.match(/What is the steady-state probability of state (\d+)/)![1]);
          const answer = state === 1 ? leave2 / (leave1 + leave2) : leave1 / (leave1 + leave2);
          expect(problem.answer).toBe(answer);
        } else if (prefix === "Absorption") {
          if (problem.prompt.includes("State 1 stays")) {
            const stay = Number(problem.prompt.match(/probability (\d+)\/4/)![1]);
            expect(problem.answer).toBe(4 / (4 - stay));
          } else {
            const end = Number(problem.prompt.match(/States 0 and (\d+)/)![1]);
            const start = Number(problem.prompt.match(/Start at (\d+)/)![1]);
            expect(problem.answer).toBe(start * (end - start));
          }
        } else if (prefix === "Random walk") {
          if (problem.prompt.includes("being back at 0")) {
            const n = Number(problem.prompt.match(/after (\d+) steps/)![1]);
            expect(problem.answer).toBe(binomial(n, n / 2) / 2 ** n);
          } else if (problem.prompt.includes("/4")) {
            const right = Number(problem.prompt.match(/probability (\d+)\/4/)![1]);
            const n = Number(problem.prompt.match(/After (\d+) steps/)![1]);
            expect(problem.answer).toBe(n * (right / 4 - (4 - right) / 4));
          } else {
            const right = Number(problem.prompt.match(/probability (\d+)\/2/)![1]);
            const n = Number(problem.prompt.match(/After (\d+) steps/)![1]);
            expect(problem.answer).toBe(n * (right - 1));
          }
        } else if (prefix === "Poisson") {
          if (problem.prompt.includes("runs from")) {
            const rate = Number(problem.prompt.match(/rate is (\d+) events/)![1]);
            const start = Number(problem.prompt.match(/from time (\d+)/)![1]);
            const end = Number(problem.prompt.match(/to time (\d+)/)![1]);
            expect(problem.answer).toBe(rate * (end - start));
          } else if (problem.prompt.includes("/")) {
            const rate = problem.prompt.match(/rate is (\d+)\/(\d+)/)!;
            const length = Number(problem.prompt.match(/length (\d+)/)![1]);
            expect(problem.answer).toBe((Number(rate[1]) * length) / Number(rate[2]));
          } else {
            const rate = Number(problem.prompt.match(/rate is (\d+) events/)![1]);
            const length = Number(problem.prompt.match(/length (\d+)/)![1]);
            expect(problem.answer).toBe(rate * length);
          }
        } else {
          const probability = problem.prompt.match(/probability (\d+)\/(\d+)/)!;
          const num = Number(probability[1]);
          const den = Number(probability[2]);
          const scaled = problem.prompt.includes("multiplied by");
          const pattern = scaled ? /multiplied by (-?\d+)/g : /changes by (-?\d+)/g;
          const parts = [...problem.prompt.matchAll(pattern)].map((match) => Number(match[1]));
          expect(parts).toHaveLength(2);
          const mean = (num * parts[0]! + (den - num) * parts[1]!) / den;
          expect(problem.choice?.correct).toBe(mean === (scaled ? 1 : 0) ? "yes" : "no");
        }
        expectStoredAnswerGrades(problem);
      }
    }
    expect(saw.has("0:Transition")).toBe(true);
    expect(saw.has("8:Steady state")).toBe(true);
    expect(saw.has("20:Absorption")).toBe(true);
    expect(saw.has("0:Random walk")).toBe(true);
    expect(saw.has("8:Poisson")).toBe(true);
    expect(saw.has("20:Martingale")).toBe(true);
  });
});

function pauliSign(left: string, right: string): number {
  if (left === right) return 0;
  const cycle = "xyz";
  const step = (cycle.indexOf(right) - cycle.indexOf(left) + 3) % 3;
  return step === 1 ? 1 : -1;
}

describe("quantum mechanics", () => {
  it("is the tier after algebraic geometry", () => {
    const level = (id: string) => TIERS.find((tier) => tier.id === id)?.level;
    expect(level("algebraic-geometry")).toBe(32);
    expect(level("quantum-mechanics")).toBe(33);
  });

  it("recomputes norms, Pauli coefficients, expectations, eigenvalues, evolution, and spin probabilities", () => {
    const grouped = bandsOf(
      "quantum-mechanics",
      /^(State|Pauli|Expectation|Energy|Evolution|Spins)\./,
      1600,
    );
    const saw = new Set<string>();
    for (const [solved, items] of grouped) {
      expect(items.length, `band ${solved}`).toBeGreaterThan(20);
      for (const problem of items) {
        expect(problem.prompt).not.toMatch(/\\[a-zA-Z]/);
        expect(problem.tex).toMatch(/\?/);
        const prefix = problem.prompt.slice(0, problem.prompt.indexOf("."));
        saw.add(`${solved}:${prefix}`);
        if (prefix === "State") {
          const coords = problem.prompt.match(/The vector is \(([^)]+)\)/)![1]!.split(",").map((part) => Number(part.trim()));
          const sum = coords.reduce((total, value) => total + value * value, 0);
          if (problem.prompt.includes("its norm")) {
            expect(Number(problem.answer) * Number(problem.answer)).toBe(sum);
          } else {
            const index = Number(problem.prompt.match(/basis state (\d+)/)![1]);
            expect(problem.answer).toBe((coords[index - 1]! * coords[index - 1]) / sum);
          }
        } else if (prefix === "Pauli") {
          if (problem.prompt.includes("positive eigenvalue")) {
            const rows = [...problem.prompt.matchAll(/rows \((-?\d+), (-?\d+)\) and \((-?\d+), (-?\d+)\)/g)];
            if (rows.length === 1) {
              const a = Number(rows[0]![1]);
              const b = Number(rows[0]![2]);
              const c = Number(rows[0]![3]);
              const d = Number(rows[0]![4]);
              const trace = a + d;
              const disc = trace * trace - 4 * (a * d - b * c);
              expect(problem.answer).toBe((trace + Math.sqrt(disc)) / 2);
            } else {
              expect(problem.answer).toBe(1 / 2);
            }
          } else {
            const names = problem.prompt.match(/of (sigma|spin) ([xyz]) with (?:sigma|spin) ([xyz])/)!;
            const scale = names[1] === "sigma" ? 2 : 1;
            expect(problem.answer).toBe(pauliSign(names[2]!, names[3]!) * scale);
          }
        } else if (prefix === "Expectation") {
          const vector = problem.prompt.match(/vector is \((-?\d+), (-?\d+)\)/)!;
          const entries = problem.prompt.match(/entries (-?\d+) and (-?\d+)/)!;
          const first = Number(vector[1]);
          const second = Number(vector[2]);
          const e1 = Number(entries[1]);
          const e2 = Number(entries[2]);
          expect(problem.answer).toBe((e1 * first * first + e2 * second * second) / (first * first + second * second));
        } else if (prefix === "Energy") {
          const rows = problem.prompt.match(/rows \((-?\d+), (-?\d+)\) and \((-?\d+), (-?\d+)\)/)!;
          const a = Number(rows[1]);
          const b = Number(rows[2]);
          const c = Number(rows[3]);
          const d = Number(rows[4]);
          const values = b === 0 && c === 0 ? [a, d] : [a - b, a + b];
          values.sort((left, right) => left - right);
          expect(problem.answer).toEqual(values);
        } else if (prefix === "Evolution") {
          const time = problem.prompt.match(/The time is (pi\/4|pi\/2|pi|0)/)![1];
          const basis = Number(problem.prompt.match(/basis state (\d+)/)![1]);
          const second = time === "pi/4" ? 1 / 2 : time === "pi/2" ? 1 : 0;
          expect(problem.answer).toBe(basis === 2 ? second : 1 - second);
        } else if (problem.prompt.includes("first spin is")) {
          const spins = problem.prompt.match(/first spin is (\d) and the second spin is (\d)/)!;
          const outcome = problem.prompt.match(/measuring (\d)(\d)/)!;
          const yes = spins[1] === outcome[1] && spins[2] === outcome[2];
          expect(problem.answer).toBe(yes ? 1 : 0);
        } else if (problem.prompt.includes("Each spin")) {
          expect(problem.answer).toBe(1 / 4);
        } else if (problem.prompt.includes("measured to be")) {
          const bit = problem.prompt.match(/measured to be (\d)/)![1];
          const other = problem.prompt.match(/second qubit is (\d)/)![1];
          expect(problem.answer).toBe(bit === other ? 1 : 0);
        } else if (problem.prompt.includes("qubit")) {
          const qubit = Number(problem.prompt.match(/qubit (\d)/)![1]);
          expect(problem.answer).toBe(qubit === 1 ? 1 / 2 : 1);
        } else {
          const outcome = problem.prompt.match(/measuring (\d\d)/)![1];
          const bell = problem.prompt.includes("00 and 11");
          const hit = bell ? outcome === "00" || outcome === "11" : outcome === "00" || outcome === "10";
          expect(problem.answer).toBe(hit ? 1 / 2 : 0);
        }
        expectStoredAnswerGrades(problem);
      }
    }
    expect(saw.has("0:State")).toBe(true);
    expect(saw.has("8:Pauli")).toBe(true);
    expect(saw.has("20:Energy")).toBe(true);
    expect(saw.has("0:Evolution")).toBe(true);
    expect(saw.has("20:Spins")).toBe(true);
    expect(saw.has("8:Expectation")).toBe(true);
  });
});

describe("algebraic topology", () => {
  it("is the tier after quantum mechanics", () => {
    const level = (id: string) => TIERS.find((tier) => tier.id === id)?.level;
    expect(level("quantum-mechanics")).toBe(33);
    expect(level("algebraic-topology")).toBe(34);
  });

  it("recomputes Betti numbers, Euler characteristics, ranks, Jones values, and sheet counts", () => {
    const grouped = bandsOf(
      "algebraic-topology",
      /^(Homology|Euler|Boundary|Fundamental|Jones|Covering)\./,
      1600,
    );
    const saw = new Set<string>();
    for (const [solved, items] of grouped) {
      expect(items.length, `band ${solved}`).toBeGreaterThan(20);
      for (const problem of items) {
        expect(problem.prompt).not.toMatch(/\\[a-zA-Z]/);
        expect(problem.tex).toMatch(/\?/);
        const prefix = problem.prompt.slice(0, problem.prompt.indexOf("."));
        saw.add(`${solved}:${prefix}`);
        if (prefix === "Homology") {
          if (problem.prompt.includes("real projective plane")) {
            if (problem.prompt.includes("order m")) {
              expect(problem.answer).toBe(2);
            } else {
              const degree = Number(problem.prompt.match(/Betti number b(\d+)/)![1]);
              expect(problem.answer).toBe(degree === 0 ? 1 : 0);
            }
          } else {
            const counts = problem.prompt.match(/The counts are ([^.]+)\./)![1]!.match(/-?\d+/g)!.map(Number);
            if (problem.prompt.includes("Enter b0")) {
              expect(problem.answer).toEqual(counts);
            } else {
              const degree = Number(problem.prompt.match(/What is b(\d+)/)![1]);
              expect(problem.answer).toBe(counts[degree] ?? 0);
            }
          }
        } else if (prefix === "Euler") {
          const counts = problem.prompt.match(/are ([^.]+)\./)![1]!.match(/-?\d+/g)!.map(Number);
          expect(counts[0], problem.prompt).toBeGreaterThan(0);
          const chi = counts.reduce((sum, value, index) => sum + (index % 2 === 0 ? value : -value), 0);
          expect(problem.answer).toBe(chi);
        } else if (prefix === "Boundary") {
          const rows = [...problem.prompt.matchAll(/\(([^)]+)\)/g)].map((match) => match[1]!.split(",").map((part) => Number(part.trim())));
          const columns = rows[0]?.length ?? 0;
          const image = rows.filter((row) => row.some((value) => value !== 0)).length;
          const kernel = columns - image;
          expect(problem.answer).toBe(problem.prompt.includes("What is the kernel rank") ? kernel : image);
        } else if (prefix === "Fundamental") {
          const circles = Number(problem.prompt.match(/wedge is (\d+)/)![1]);
          expect(problem.answer).toBe(circles);
        } else if (prefix === "Jones") {
          if (problem.prompt.includes("unknot")) {
            expect(problem.answer).toBe(1);
          } else {
            const point = Number(problem.prompt.match(/The value of t is (-?\d+)/)![1]);
            expect(problem.answer).toBe(point + point ** 3 - point ** 4);
          }
        } else if (problem.prompt.includes("multiplies angles")) {
          const sheets = Number(problem.prompt.match(/by (\d+)/)![1]);
          expect(problem.answer).toBe(sheets);
        } else {
          const base = Number(problem.prompt.match(/base vertex count is (\d+)/)![1]);
          const cover = Number(problem.prompt.match(/cover vertex count is (\d+)/)![1]);
          expect(problem.answer).toBe(cover / base);
        }
        expectStoredAnswerGrades(problem);
      }
    }
    expect(saw.has("0:Homology")).toBe(true);
    expect(saw.has("8:Euler")).toBe(true);
    expect(saw.has("20:Boundary")).toBe(true);
    expect(saw.has("0:Fundamental")).toBe(true);
    expect(saw.has("8:Jones")).toBe(true);
    expect(saw.has("20:Covering")).toBe(true);
  });
});

describe("rings and fields", () => {
  it("stays on the groups tier", () => {
    const groups = TIERS.find((tier) => tier.id === "abstract-algebra-groups");
    expect(groups?.level).toBe(31);
    expect(groups?.summary).toMatch(/rings/);
    expect(groups?.summary).toMatch(/fields/);
  });

  it("recomputes ring axioms, units, polynomials, and ideal checks", () => {
    const grouped = bandsOf(
      "abstract-algebra-groups",
      /^(Ring|Zero divisors|Units|Irreducible|Field|Polynomial|Ideal)\./,
      1600,
    );
    const saw = new Set<string>();
    const mod = (value: number, modulus: number) => ((value % modulus) + modulus) % modulus;
    const isPrime = (value: number) => {
      if (value < 2) return false;
      for (let factor = 2; factor * factor <= value; factor += 1) if (value % factor === 0) return false;
      return true;
    };
    const combine = (kind: string, left: number, right: number, modulus: number) => {
      if (kind === "sum") return mod(left + right, modulus);
      if (kind === "product") return mod(left * right, modulus);
      if (kind === "difference") return mod(left - right, modulus);
      if (kind === "maximum") return Math.max(left, right);
      return Math.min(left, right);
    };
    for (const [solved, items] of grouped) {
      expect(items.length, `band ${solved}`).toBeGreaterThan(20);
      for (const problem of items) {
        expect(problem.prompt).not.toMatch(/\\[a-zA-Z]/);
        expect(problem.tex).toMatch(/\?/);
        const prefix = problem.prompt.slice(0, problem.prompt.indexOf("."));
        saw.add(`${solved}:${prefix}`);
        if (prefix === "Ring") {
          const set = problem.prompt.match(/The set is ([^.]+)\./)![1]!.split(",").map((part) => Number(part.trim()));
          const modulus = Number(problem.prompt.match(/The modulus is (\d+)/)![1]);
          const add = problem.prompt.match(/Addition is the (sum|maximum)/)![1]!;
          const mul = problem.prompt.match(/Multiplication is the (product|sum|difference|minimum)/)![1]!;
          const has = (value: number) => set.includes(value);
          const addOf = (left: number, right: number) => combine(add, left, right, modulus);
          const mulOf = (left: number, right: number) => combine(mul, left, right, modulus);
          let correct = "ring";
          if (!set.every((left) => set.every((right) => has(addOf(left, right)) && has(mulOf(left, right))))) correct = "closure";
          else {
            const associative = (op: (left: number, right: number) => number) =>
              set.every((a) => set.every((b) => set.every((c) => op(op(a, b), c) === op(a, op(b, c)))));
            if (!associative(addOf) || !associative(mulOf)) correct = "associativity";
            else {
              const zero = set.find((identity) => set.every((value) => addOf(identity, value) === value && addOf(value, identity) === value));
              const one = set.find((identity) => set.every((value) => mulOf(identity, value) === value && mulOf(value, identity) === value));
              if (zero === undefined || one === undefined) correct = "identity";
              else if (!set.every((value) => set.some((other) => addOf(value, other) === zero && addOf(other, value) === zero))) correct = "inverses";
              else if (!set.every((a) => set.every((b) => set.every((c) =>
                mulOf(a, addOf(b, c)) === addOf(mulOf(a, b), mulOf(a, c))
                && mulOf(addOf(b, c), a) === addOf(mulOf(b, a), mulOf(c, a)))))) correct = "distributivity";
            }
          }
          expect(problem.choice?.correct).toBe(correct);
        } else if (prefix === "Zero divisors" || prefix === "Field") {
          const modulus = Number(problem.prompt.match(/mod (\d+)/)![1]);
          const yes = prefix === "Field" ? isPrime(modulus) : !isPrime(modulus);
          expect(problem.choice?.correct).toBe(yes ? "yes" : "no");
        } else if (prefix === "Units") {
          const modulus = Number(problem.prompt.match(/mod (\d+)/)![1]);
          if (problem.prompt.includes("List every")) {
            const units: number[] = [];
            for (let value = 1; value < modulus; value += 1) if (gcd(value, modulus) === 1) units.push(value);
            expect(problem.answer).toEqual(units);
          } else {
            const element = Number(problem.prompt.match(/inverse of (\d+)/)![1]);
            let inverse = 0;
            for (let value = 1; value < modulus; value += 1) if ((element * value) % modulus === 1) inverse = value;
            expect(problem.answer).toBe(inverse);
          }
        } else if (prefix === "Irreducible") {
          const modulus = Number(problem.prompt.match(/mod (\d+)/)![1]);
          const cubic = problem.prompt.match(/x\^3 plus (-?\d+) x\^2 plus (-?\d+) x plus (-?\d+)/);
          const quadratic = problem.prompt.match(/x\^2 plus (-?\d+) x plus (-?\d+)/);
          const coeffs = (cubic ?? quadratic)!.slice(1).map(Number);
          let root = false;
          for (let point = 0; point < modulus; point += 1) {
            let value = 1;
            for (const coeff of coeffs) value = (value * point + coeff) % modulus;
            if (value === 0) root = true;
          }
          expect(problem.choice?.correct).toBe(root ? "no" : "yes");
        } else if (prefix === "Polynomial") {
          const modulus = Number(problem.prompt.match(/Modulus (\d+)/)![1]);
          if (problem.prompt.includes("Evaluate")) {
            const [, slope, intercept, point] = problem.prompt.match(/Evaluate (-?\d+) x \+ (-?\d+) at x = (-?\d+)/)!.map(Number);
            expect(problem.answer).toBe((slope! * point! + intercept!) % modulus);
          } else {
            const [, a, b, c, d] = problem.prompt.match(/Multiply (-?\d+) x \+ (-?\d+) by (-?\d+) x \+ (-?\d+)/)!.map(Number);
            const square = (a! * c!) % modulus;
            const linear = (a! * d! + b! * c!) % modulus;
            const constant = (b! * d!) % modulus;
            if (problem.prompt.includes("then the constant")) expect(problem.answer).toEqual([square, linear, constant]);
            else if (problem.prompt.includes("coefficient of x^2")) expect(problem.answer).toBe(square);
            else if (problem.prompt.includes("coefficient of x")) expect(problem.answer).toBe(linear);
            else expect(problem.answer).toBe(constant);
          }
        } else {
          const modulus = Number(problem.prompt.match(/The modulus is (\d+)/)![1]);
          const set = problem.prompt.match(/The subset is ([^.]+)\./)![1]!.split(",").map((part) => Number(part.trim()));
          const closed = set.includes(0)
            && set.every((left) => set.every((right) => set.includes((left + right) % modulus)))
            && set.every((value) => Array.from({ length: modulus }, (_, scalar) => scalar).every((scalar) => set.includes((scalar * value) % modulus)));
          expect(problem.choice?.correct).toBe(closed ? "yes" : "no");
        }
        expectStoredAnswerGrades(problem);
      }
    }
    for (const solved of [0, 8, 20]) {
      for (const prefix of ["Ring", "Zero divisors", "Units", "Irreducible", "Field", "Polynomial", "Ideal"]) {
        expect(saw.has(`${solved}:${prefix}`), `${solved}:${prefix}`).toBe(true);
      }
    }
  });
});

describe("fundamental theorem of calculus", () => {
  it("stays on the calculus tier", () => {
    const calculus = TIERS.find((tier) => tier.id === "calculus");
    expect(calculus?.level).toBe(13);
    expect(calculus?.summary).toMatch(/fundamental theorem/);
    expect(calculus?.summary).toMatch(/integrals/);
  });

  it("recomputes accumulation, derivatives, substitution, and the quarter circle", () => {
    const grouped = bandsOf("calculus", /^FTC\./, 2000);
    const saw = new Set<string>();
    const signed = (sign: string, digits: string) => (sign === "-" ? -1 : 1) * Number(digits);
    const reduce = (numerator: number, denominator: number) => {
      let a = Math.abs(numerator);
      let b = Math.abs(denominator);
      while (b !== 0) {
        const next = a % b;
        a = b;
        b = next;
      }
      const divisor = a || 1;
      return (numerator / divisor) / (denominator / divisor);
    };
    const quad = (prompt: string, variable: "t" | "x") => {
      const match = prompt.match(new RegExp(`of (-?\\d+) ${variable}\\^2\\s*([+-])\\s*(\\d+) ${variable}\\s*([+-])\\s*(\\d+)`))!;
      return [Number(match[1]), signed(match[2]!, match[3]!), signed(match[4]!, match[5]!)];
    };
    for (const [solved, items] of grouped) {
      expect(items.length, `band ${solved}`).toBeGreaterThan(15);
      for (const problem of items) {
        expect(problem.prompt).not.toMatch(/\\[a-zA-Z]/);
        expect(problem.tex).toMatch(/\?/);
        if (problem.prompt.includes("square root")) {
          saw.add(`${solved}:quarter`);
          const radius = Number(problem.prompt.match(/from 0 to (\d+) of the square root of (\d+)/)![1]);
          const area = Number(problem.prompt.match(/square root of (\d+)/)![1]);
          expect(area).toBe(radius * radius);
          expect(problem.answer).toBe((Math.PI * area) / 4);
        } else if (problem.prompt.includes("times")) {
          saw.add(`${solved}:substitution`);
          const upper = Number(problem.prompt.match(/from 0 to (\d+) of 2 x/)![1]);
          const shift = Number(problem.prompt.match(/x\^2 \+ (\d+)/)![1]);
          const inside = upper * upper + shift;
          const value = (inside * inside - shift * shift) / 2;
          expect(Number.isInteger(value)).toBe(true);
          expect(problem.answer).toBe(value);
        } else if (problem.prompt.includes("to x^2")) {
          saw.add(`${solved}:chain`);
          const match = problem.prompt.match(/of (-?\d+) t\s*([+-])\s*(\d+)/)!;
          const slope = Number(match[1]);
          const intercept = signed(match[2]!, match[3]!);
          const point = Number(problem.prompt.match(/F'\((-?\d+)\)/)![1]);
          expect(problem.answer).toBe((slope * point * point + intercept) * 2 * point);
        } else if (problem.prompt.includes("What is the integral")) {
          saw.add(`${solved}:definite`);
          const limits = problem.prompt.match(/from (-?\d+) to (-?\d+) of/)!;
          const [a, b, c] = quad(problem.prompt, "x");
          const lo = Number(limits[1]);
          const hi = Number(limits[2]);
          const value = reduce(
            2 * a! * (hi ** 3 - lo ** 3) + 3 * b! * (hi ** 2 - lo ** 2) + 6 * c! * (hi - lo),
            6,
          );
          expect(problem.answer).toBe(value);
        } else if (problem.prompt.includes("from x to")) {
          saw.add(`${solved}:lower`);
          const [a, b, c] = quad(problem.prompt, "t");
          const point = Number(problem.prompt.match(/F'\((-?\d+)\)/)![1]);
          expect(problem.answer).toBe(-(a! * point * point + b! * point + c!));
        } else {
          saw.add(`${solved}:upper`);
          const limits = problem.prompt.match(/from (-?\d+) to x of/)!;
          const [a, b, c] = quad(problem.prompt, "t");
          const lo = Number(limits[1]);
          if (problem.prompt.includes("F'")) {
            const point = Number(problem.prompt.match(/F'\((-?\d+)\)/)![1]);
            expect(problem.answer).toBe(a! * point * point + b! * point + c!);
          } else {
            const hi = Number(problem.prompt.match(/What is F\((-?\d+)\)/)![1]);
            const value = reduce(
              2 * a! * (hi ** 3 - lo ** 3) + 3 * b! * (hi ** 2 - lo ** 2) + 6 * c! * (hi - lo),
              6,
            );
            expect(problem.answer).toBe(value);
          }
        }
        expectStoredAnswerGrades(problem);
      }
    }
    expect(saw.has("0:upper")).toBe(true);
    expect(saw.has("8:upper")).toBe(true);
    expect(saw.has("8:lower")).toBe(true);
    expect(saw.has("8:definite")).toBe(true);
    expect(saw.has("20:chain")).toBe(true);
    expect(saw.has("20:substitution")).toBe(true);
    expect(saw.has("20:quarter")).toBe(true);
    expect(saw.has("20:definite")).toBe(true);
  });
});

describe("epsilon-delta limits", () => {
  it("stays on the calculus tier", () => {
    const calculus = TIERS.find((tier) => tier.id === "calculus");
    expect(calculus?.level).toBe(13);
    expect(calculus?.summary).toMatch(/epsilon-delta/);
    expect(calculus?.summary).toMatch(/integrals/);
  });

  it("recomputes linear deltas, quadratic bounds, and sequence cutoffs", () => {
    const grouped = bandsOf("calculus", /^Epsilon\./, 2400);
    const saw = new Set<string>();
    const partsOf = (text: string): [number, number] => {
      const match = text.match(/^(-?\d+)(?:\/(\d+))?$/)!;
      return [Number(match[1]), match[2] ? Number(match[2]) : 1];
    };
    const reduced = (numerator: number, denominator: number) => {
      let a = Math.abs(numerator);
      let b = Math.abs(denominator);
      while (b !== 0) {
        const next = a % b;
        a = b;
        b = next;
      }
      const divisor = a || 1;
      return (numerator / divisor) / (denominator / divisor);
    };
    for (const [solved, items] of grouped) {
      expect(items.length, `band ${solved}`).toBeGreaterThan(15);
      for (const problem of items) {
        expect(problem.prompt).not.toMatch(/\\[a-zA-Z]/);
        expect(problem.tex).toMatch(/\?/);
        const [epsNum, epsDen] = partsOf(problem.prompt.match(/Epsilon is (-?\d+(?:\/\d+)?)\./)![1]!);
        if (problem.prompt.includes("sequence")) {
          saw.add(`${solved}:sequence`);
          const coefficient = Number(problem.prompt.match(/terms are (\d+)\/n/)![1]);
          const parts = Number(problem.prompt.match(/Epsilon is 1\/(\d+)/)![1]);
          expect(problem.prompt).toMatch(/for every n > N/);
          expect(problem.answer).toBe(coefficient * parts);
        } else if (problem.prompt.includes("minimum of 1")) {
          saw.add(`${solved}:quadratic`);
          const bound = Number(problem.prompt.match(/bound on the other factor is (\d+)/)![1]);
          expect(problem.answer).toBe(epsNum >= epsDen * bound ? 1 : reduced(epsNum, epsDen * bound));
        } else {
          const slope = Math.abs(Number(problem.prompt.match(/The slope is (-?\d+)\./)![1]));
          if (problem.prompt.includes("Does this delta work")) {
            saw.add(`${solved}:verify`);
            const [candNum, candDen] = partsOf(problem.prompt.match(/candidate delta is (-?\d+(?:\/\d+)?)\./)![1]!);
            const works = candNum * epsDen * slope <= epsNum * candDen;
            expect(problem.choice?.correct).toBe(works ? "yes" : "no");
          } else if (problem.prompt.includes("twice the absolute slope")) {
            saw.add(`${solved}:half`);
            expect(problem.answer).toBe(reduced(epsNum, epsDen * 2 * slope));
          } else {
            saw.add(`${solved}:largest`);
            expect(problem.answer).toBe(reduced(epsNum, epsDen * slope));
          }
        }
        expectStoredAnswerGrades(problem);
      }
    }
    expect(saw.has("0:largest")).toBe(true);
    expect(saw.has("0:verify")).toBe(true);
    expect(saw.has("8:half")).toBe(true);
    expect(saw.has("8:largest")).toBe(true);
    expect(saw.has("8:verify")).toBe(true);
    expect(saw.has("20:quadratic")).toBe(true);
    expect(saw.has("20:sequence")).toBe(true);
  });
});

describe("integral techniques", () => {
  it("stays on the calculus tier", () => {
    const calculus = TIERS.find((tier) => tier.id === "calculus");
    expect(calculus?.level).toBe(13);
    expect(calculus?.summary).toMatch(/trigonometric substitution/);
    expect(calculus?.summary).toMatch(/u-substitution/);
    expect(calculus?.summary).toMatch(/integrals/);
  });

  it("recomputes trig substitutions and u-substitutions", () => {
    const grouped = bandsOf("calculus", /^(Trig sub|U sub)\./, 2400);
    const saw = new Set<string>();
    const wholeRoot = (radicand: number) => {
      const root = Math.round(Math.sqrt(radicand));
      expect(root * root).toBe(radicand);
      return root;
    };
    for (const [solved, items] of grouped) {
      expect(items.length, `band ${solved}`).toBeGreaterThan(15);
      for (const problem of items) {
        expect(problem.prompt).not.toMatch(/\\[a-zA-Z]/);
        expect(problem.tex).toMatch(/\?/);
        const prompt = problem.prompt;
        if (prompt.includes("Which substitution")) {
          const square = /square root of \d+ - x\^2/.test(prompt);
          const minus = /square root of x\^2 - /.test(prompt);
          const plus = /square root of x\^2 \+ /.test(prompt);
          const over = /1 over \(/.test(prompt);
          const want = square ? "sin" : minus ? "sec" : "tan";
          expect(plus || over || square || minus).toBe(true);
          expect(problem.choice?.correct).toBe(want);
          if (square) saw.add(`${solved}:choice-sin`);
          else if (minus) saw.add(`${solved}:choice-sec`);
          else if (over) saw.add(`${solved}:choice-over`);
          else saw.add(`${solved}:choice-plus`);
        } else if (/square root of x\^2 - /.test(prompt)) {
          saw.add(`${solved}:minus`);
          const match = prompt.match(/from (\d+) to (\d+) of the square root of x\^2 - (\d+)/)!;
          const scale = Number(match[1]);
          const upper = Number(match[2]);
          expect(Number(match[3])).toBe(scale * scale);
          const root = wholeRoot(upper * upper - scale * scale);
          expect(problem.answer).toEqual([(upper * root) / 2, (upper + root) / scale]);
        } else if (/square root of x\^2 \+ /.test(prompt)) {
          saw.add(`${solved}:plus`);
          const match = prompt.match(/from 0 to (\d+) of the square root of x\^2 \+ (\d+)/)!;
          const upper = Number(match[1]);
          const square = Number(match[2]);
          const scale = wholeRoot(square);
          const root = wholeRoot(upper * upper + square);
          expect(problem.answer).toEqual([(upper * root) / 2, (upper + root) / scale]);
        } else if (/square root of \d+ - x\^2/.test(prompt)) {
          saw.add(`${solved}:quarter`);
          const match = prompt.match(/from 0 to (\d+) of the square root of (\d+)/)!;
          const scale = Number(match[1]);
          const square = Number(match[2]);
          expect(square).toBe(scale * scale);
          expect(problem.answer).toBe((Math.PI * square) / 4);
        } else if (/1 over \(/.test(prompt)) {
          saw.add(`${solved}:arctan`);
          const scale = Number(prompt.match(/from 0 to (\d+) of 1 over/)![1]);
          const square = Number(prompt.match(/1 over \((\d+) \+ x\^2\)/)![1]);
          expect(square).toBe(scale * scale);
          expect(problem.answer).toBe(Math.PI / (4 * scale));
        } else if (prompt.includes("e to the x^2")) {
          saw.add(`${solved}:uexp`);
          const factor = Number(prompt.match(/antiderivative of (?:(\d+) )?x e/)![1] ?? 1);
          expect(problem.answer).toBe(factor / 2);
        } else if (/sin\(x\)\^\d+/.test(prompt)) {
          saw.add(`${solved}:upower`);
          const exponent = Number(prompt.match(/sin\(x\)\^(\d+)/)![1]);
          expect(problem.answer).toBe(1 / (exponent + 1));
        } else if (prompt.includes("sin(x)") && prompt.includes("cos(x)")) {
          saw.add(`${solved}:usin`);
          const factor = Number(prompt.match(/of (?:(\d+) )?sin\(x\) cos\(x\)/)![1] ?? 1);
          expect(problem.answer).toBe(factor / 2);
        } else if (/\d x \(x\^2/.test(prompt)) {
          const match = prompt.match(/from 0 to (\d+) of (\d+) x \(x\^2 \+ (\d+)\)\^(\d+)/)!;
          const upper = Number(match[1]);
          const factor = Number(match[2]);
          const shift = Number(match[3]);
          const exponent = Number(match[4]);
          saw.add(`${solved}:upoly${exponent}`);
          expect(factor).toBe((exponent + 1) * 2);
          const base = upper * upper + shift;
          expect(problem.answer).toBe(base ** (exponent + 1) - shift ** (exponent + 1));
        } else if (prompt.includes("1/(1 + x)^2")) {
          saw.add(`${solved}:usquare`);
          const upper = Number(prompt.match(/from 0 to (\d+) of 1\//)![1]);
          expect(problem.answer).toBe(upper / (upper + 1));
        } else if (prompt.includes("natural log")) {
          saw.add(`${solved}:ulog`);
          const limits = prompt.match(/from (\d+) to (\d+) of 1\//)!;
          const lower = Number(limits[1]);
          const upper = Number(limits[2]);
          expect(problem.answer).toBe((1 + upper) / (1 + lower));
        } else {
          throw new Error(prompt);
        }
        expectStoredAnswerGrades(problem);
      }
    }
    for (const label of [
      "0:choice-sin",
      "0:choice-sec",
      "0:choice-over",
      "0:choice-plus",
      "0:quarter",
      "0:arctan",
      "8:quarter",
      "8:arctan",
      "20:minus",
      "20:plus",
      "0:upoly2",
      "0:usin",
      "0:ulog",
      "8:uexp",
      "8:usin",
      "8:usquare",
      "20:ulog",
      "20:upoly3",
      "20:upower",
    ]) {
      expect(saw.has(label), label).toBe(true);
    }
  });
});

describe("integration by parts", () => {
  it("stays on the calculus tier", () => {
    const calculus = TIERS.find((tier) => tier.id === "calculus");
    expect(calculus?.level).toBe(13);
    expect(calculus?.summary).toMatch(/integration by parts/);
    expect(calculus?.summary).toMatch(/integrals/);
  });

  it("recomputes one round, a definite value, and a second round", () => {
    const grouped = bandsOf("calculus", /^Parts\./, 2400);
    const saw = new Set<string>();
    const factorBefore = (prompt: string, tail: string) => {
      const match = prompt.match(new RegExp(`of (?:(\\d+) )?${tail}`));
      return match?.[1] ? Number(match[1]) : 1;
    };
    for (const [solved, items] of grouped) {
      expect(items.length, `band ${solved}`).toBeGreaterThan(15);
      for (const problem of items) {
        expect(problem.prompt).not.toMatch(/\\[a-zA-Z]/);
        expect(problem.tex).toMatch(/\?/);
        const prompt = problem.prompt;
        if (prompt.includes("quadratic at x")) {
          saw.add(`${solved}:quadratic`);
          const point = Number(prompt.match(/at x = (\d+)\?/)![1]);
          expect(problem.answer).toBe(point * point - 2 * point + 2);
        } else if (prompt.includes("coefficient of e")) {
          saw.add(`${solved}:repeat-exp`);
          const factor = factorBefore(prompt, "x\\^2 e");
          expect(problem.answer).toEqual([factor, 2 * factor]);
        } else if (prompt.includes("x^2") && prompt.includes("cos(x)")) {
          saw.add(`${solved}:repeat-cos`);
          const factor = factorBefore(prompt, "x\\^2 cos");
          expect(problem.answer).toBe(-2 * factor * Math.PI);
        } else if (prompt.includes("denominator")) {
          saw.add(`${solved}:log-den`);
          const powered = prompt.match(/of x\^(\d+) ln/);
          const power = powered ? Number(powered[1]) : 1;
          expect(problem.answer).toBe((power + 1) * (power + 1));
        } else if (prompt.includes("coefficient of pi")) {
          saw.add(`${solved}:cos-half`);
          const factor = Number(prompt.match(/of (\d+) x cos/)![1]);
          expect(problem.answer).toEqual([factor / 2, factor]);
        } else if (prompt.includes("from 0 to pi/2") && prompt.includes("sin(x)")) {
          saw.add(`${solved}:sin-half`);
          expect(problem.answer).toBe(factorBefore(prompt, "x sin"));
        } else if (prompt.includes("from 0 to pi") && prompt.includes("sin(x)")) {
          saw.add(`${solved}:sin-pi`);
          expect(problem.answer).toBe(factorBefore(prompt, "x sin") * Math.PI);
        } else if (prompt.includes("e to the x")) {
          saw.add(`${solved}:exp`);
          expect(problem.answer).toBe(factorBefore(prompt, "x e"));
        } else if (prompt.includes("cos(x)")) {
          saw.add(`${solved}:cos-pi`);
          expect(problem.answer).toBe(-2 * factorBefore(prompt, "x cos"));
        } else if (prompt.includes("ln(x)")) {
          saw.add(`${solved}:ln`);
          expect(problem.answer).toBe(factorBefore(prompt, "ln\\(x\\)"));
        } else {
          throw new Error(prompt);
        }
        expectStoredAnswerGrades(problem);
      }
    }
    for (const label of [
      "0:sin-half",
      "0:exp",
      "0:cos-pi",
      "0:ln",
      "8:sin-pi",
      "8:log-den",
      "8:cos-half",
      "20:repeat-cos",
      "20:repeat-exp",
      "20:quadratic",
    ]) {
      expect(saw.has(label), label).toBe(true);
    }
  });
});

const COUNTABLE_YES = new Set([0, 1, 2]);

describe("real analysis cardinality", () => {
  it("is the tier after algebraic topology", () => {
    const level = (id: string) => TIERS.find((tier) => tier.id === id)?.level;
    expect(level("algebraic-topology")).toBe(34);
    expect(level("real-analysis")).toBe(35);
    expect(level("calculus")).toBe(13);
    expect(level("linear-algebra")).toBe(14);
    const tier = TIERS.find((item) => item.id === "real-analysis");
    expect(tier?.summary).toMatch(/Countability/);
    expect(tier?.summary).toMatch(/power sets/);
  });

  it("recomputes countability, diagonal listings, bijections, power sets, and equinumerous sets", () => {
    const grouped = bandsOf(
      "real-analysis",
      /^(Countability|Diagonal|Bijection|Power set|Equinumerous)\./,
      700,
    );
    const saw = new Set<string>();
    for (const [solved, items] of grouped) {
      expect(items.length, `band ${solved}`).toBeGreaterThan(20);
      for (const problem of items) {
        expect(problem.prompt).not.toMatch(/\\[a-zA-Z]/);
        expect(problem.prompt).not.toMatch(/definite integral/);
        expect(problem.prompt).not.toMatch(/infinity/);
        expect(problem.visual).toBeUndefined();
        expect(problem.tex).toMatch(/\?/);
        const prefix = problem.prompt.slice(0, problem.prompt.indexOf("."));
        saw.add(`${solved}:${prefix}`);
        const nums = given(problem);
        if (prefix === "Countability") {
          const yes = COUNTABLE_YES.has(nums[0]!);
          expect(problem.choice?.correct).toBe(yes ? "yes" : "no");
          if (nums[0] === 3) expect(problem.prompt).toMatch(/real numbers/);
        } else if (prefix === "Diagonal") {
          const n = nums[0]!;
          const rows: number[][] = [];
          for (let row = 0; row < n; row += 1) rows.push(nums.slice(1 + row * n, 1 + (row + 1) * n));
          const candidate = nums.slice(1 + n * n);
          const differs = rows.every((row) => row.some((digit, index) => digit !== candidate[index]));
          expect(problem.choice?.correct).toBe(differs ? "yes" : "no");
        } else if (prefix === "Bijection") {
          if (nums[0] === 0) expect(problem.choice?.correct).toBe("yes");
          else if (nums[0] === 1) expect(problem.choice?.correct).toBe("yes");
          else expect(problem.choice?.correct).toBe(nums[1] === nums[2] ? "yes" : "no");
        } else if (prefix === "Power set") {
          const n = nums[0]!;
          expect(problem.answer).toEqual([2 ** n, n]);
          expect(problem.answer[0]).toBeGreaterThan(problem.answer[1] as number);
        } else {
          expect(problem.choice?.correct).toBe(nums[0] === nums[1] ? "yes" : "no");
        }
        expectStoredAnswerGrades(problem);
      }
    }
    for (const label of [
      "0:Countability",
      "0:Bijection",
      "0:Power set",
      "8:Countability",
      "8:Diagonal",
      "8:Equinumerous",
      "20:Countability",
      "20:Diagonal",
      "20:Bijection",
      "20:Power set",
      "20:Equinumerous",
    ]) {
      expect(saw.has(label), label).toBe(true);
    }
  });
});

function halfSine(mode: number): number {
  const turn = mode % 4;
  if (turn === 1) return 1;
  if (turn === 3) return -1;
  return 0;
}

describe("partial differential equations", () => {
  it("is the tier after real analysis", () => {
    const level = (id: string) => TIERS.find((tier) => tier.id === id)?.level;
    expect(level("real-analysis")).toBe(35);
    expect(level("partial-differential-equations")).toBe(36);
    expect(level("calculus")).toBe(13);
    expect(level("discrete-math")).toBe(11);
    expect(level("complex-analysis")).toBe(19);
    const tier = TIERS.find((item) => item.id === "partial-differential-equations");
    expect(tier?.summary).toMatch(/Laplace/);
    expect(tier?.summary).toMatch(/heat/);
  });

  it("recomputes type, sine coefficients, decay, frequency, and separation", () => {
    const grouped = bandsOf(
      "partial-differential-equations",
      /^(Classification|Laplace|Heat|Wave|Separation)\./,
      700,
    );
    const saw = new Set<string>();
    for (const [solved, items] of grouped) {
      expect(items.length, `band ${solved}`).toBeGreaterThan(20);
      for (const problem of items) {
        expect(problem.prompt).not.toMatch(/\\[a-zA-Z]/);
        expect(problem.prompt).not.toMatch(/definite integral/);
        expect(problem.prompt).not.toMatch(/finite difference/);
        expect(problem.visual).toBeUndefined();
        expect(problem.tex).toMatch(/\?/);
        const prefix = problem.prompt.slice(0, problem.prompt.indexOf("."));
        saw.add(`${solved}:${prefix}`);
        const nums = given(problem);
        if (prefix === "Classification") {
          const discriminant = nums[1]! * nums[1]! - 4 * nums[0]! * nums[2]!;
          const kind = discriminant > 0 ? "hyperbolic" : discriminant < 0 ? "elliptic" : "parabolic";
          expect(problem.choice?.correct).toBe(kind);
        } else if (prefix === "Laplace") {
          if (nums.length === 5) {
            const answer = (nums[4] === nums[1] ? nums[0]! : 0) + (nums[4] === nums[3] ? nums[2]! : 0);
            expect(problem.answer).toBe(answer);
          } else if (problem.prompt.includes("Halfway")) {
            expect(problem.answer).toBe(nums[0]! * halfSine(nums[1]!));
          } else {
            expect(problem.answer).toBe(nums[0]);
          }
        } else if (prefix === "Heat") {
          if (problem.prompt.includes("time 0")) expect(problem.answer).toBe(nums[0]! * halfSine(nums[1]!));
          else expect(problem.answer).toBe(nums[0]! * nums[1]! * nums[1]!);
        } else if (prefix === "Wave") {
          expect(problem.answer).toBe(nums.length === 1 ? nums[0] : nums[0]! * nums[1]!);
        } else if (problem.choice) {
          expect(problem.choice.correct).toBe(nums[1] === nums[0]! * nums[0]! ? "yes" : "no");
        } else {
          expect(problem.answer).toBe(nums[0]! * nums[0]!);
        }
        expectStoredAnswerGrades(problem);
      }
    }
    for (const label of [
      "0:Classification",
      "0:Laplace",
      "0:Heat",
      "8:Laplace",
      "8:Wave",
      "8:Separation",
      "20:Classification",
      "20:Laplace",
      "20:Heat",
      "20:Wave",
      "20:Separation",
    ]) {
      expect(saw.has(label), label).toBe(true);
    }
  });
});

const FOURIER_KIND = ["sine", "cosine", "cosine", "sine", "both", "both"] as const;

function gcdOf(left: number, right: number): number {
  let a = Math.abs(left);
  let b = Math.abs(right);
  while (b !== 0) {
    const rest = a % b;
    a = b;
    b = rest;
  }
  return a;
}

describe("Fourier series", () => {
  it("stays on differential equations", () => {
    const level = (id: string) => TIERS.find((tier) => tier.id === id)?.level;
    expect(level("differential-equations")).toBe(18);
    expect(level("calculus")).toBe(13);
    const tier = TIERS.find((item) => item.id === "differential-equations");
    expect(tier?.summary).toMatch(/Fourier/);
  });

  it("recomputes coefficients, values, frequencies, Parseval averages, and symmetry", () => {
    const grouped = bandsOf("differential-equations", /^(Coefficient|Evaluation|Frequency|Parseval|Symmetry)\./, 1600);
    const saw = new Set<string>();
    for (const [solved, items] of grouped) {
      expect(items.length, `band ${solved}`).toBeGreaterThan(15);
      for (const problem of items) {
        expect(problem.prompt).not.toMatch(/\\[a-zA-Z]/);
        expect(problem.prompt).not.toMatch(/definite integral/);
        expect(problem.visual).toBeUndefined();
        expect(problem.tex).toMatch(/\?/);
        const prefix = problem.prompt.slice(0, problem.prompt.indexOf("."));
        saw.add(`${solved}:${prefix}`);
        const nums = given(problem);
        if (prefix === "Coefficient") {
          const mode = nums[1]!;
          const sign = mode % 2 === 1 ? 1 : -1;
          if (nums[0] === 1) expect(problem.answer).toBe((2 * sign) / mode);
          else if (nums[0] === 2) expect(problem.answer).toBe(2 * sign);
          else expect(problem.answer).toBe(mode % 2 === 1 ? 4 : 0);
        } else if (prefix === "Evaluation") {
          const atHalf = nums[5] === 1;
          const cosine = atHalf ? halfSine(nums[2]! + 1) : 1;
          const sine = atHalf ? halfSine(nums[4]!) : 0;
          expect(problem.answer).toBe(nums[0]! + nums[1]! * cosine + nums[3]! * sine);
        } else if (prefix === "Frequency") {
          expect(problem.answer).toBe(nums[1] === 0 ? nums[0] : gcdOf(nums[0]!, nums[1]!));
        } else if (prefix === "Parseval") {
          expect(problem.answer).toBe(2 * nums[0]! * nums[0]! + nums[1]! * nums[1]! + nums[2]! * nums[2]!);
        } else {
          expect(problem.choice?.correct).toBe(FOURIER_KIND[nums[0]!]);
        }
        expectStoredAnswerGrades(problem);
      }
    }
    for (const label of [
      "0:Coefficient",
      "0:Evaluation",
      "0:Symmetry",
      "8:Coefficient",
      "8:Frequency",
      "8:Parseval",
      "20:Coefficient",
      "20:Evaluation",
      "20:Frequency",
      "20:Parseval",
      "20:Symmetry",
    ]) {
      expect(saw.has(label), label).toBe(true);
    }
  });
});
