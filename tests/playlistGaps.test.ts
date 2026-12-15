import katex from "katex";
import { describe, expect, it } from "vitest";

import { gradeAnswer } from "../web/src/check";
import { makeProblem } from "../web/src/generators";
import { mulberry32 } from "../web/src/rng";
import { tierById } from "../web/src/state/progression";
import type { Problem, TierId } from "../web/src/types";

const BANDS = [0, 8, 20] as const;

function problem(id: TierId, solved: number, seed: number): Problem {
  return makeProblem(id, mulberry32(seed * 97 + solved * 13 + 3), { solved });
}

function problems(id: TierId, solved: number, count: number): Problem[] {
  return Array.from({ length: count }, (_, seed) => problem(id, solved, seed));
}

function render(problem: Problem): void {
  expect(problem.prompt).not.toMatch(/\\[a-zA-Z]/);
  expect(problem.tex).toBeTruthy();
  for (const line of (problem.tex ?? "").split("\n")) {
    expect(line.trim().length).toBeGreaterThan(0);
    expect(() => katex.renderToString(line, { throwOnError: true, displayMode: true })).not.toThrow();
  }
}

function values(problem: Problem): number[] {
  return Array.isArray(problem.answer) ? problem.answer : [problem.answer];
}

function smallestSet(given: readonly number[]): string {
  const family = given[0];
  if (family === 0) return "natural";
  if (family === 1) return "whole";
  if (family === 4) return given[1] === 0 ? "whole" : "natural";
  if (family === 2) return "integer";
  if (family === 3 || family === 7) return "irrational";
  if (family === 5) return given[1] === 9 ? "natural" : "rational";
  if (family === 6) return "rational";
  if (family === 8) return "complex";
  throw new Error(`unknown number-set family ${family}`);
}

describe("number sets", () => {
  it("sits after number foundations and before roots", () => {
    const sets = tierById("number-sets");
    expect(sets.level).toBe(3);
    expect(sets.level).toBe(tierById("number-foundations").level + 1);
    expect(tierById("roots").level).toBe(sets.level + 1);
    expect(sets.summary).toMatch(/natural/);
    expect(sets.summary).toMatch(/irrational/);
    expect(sets.summary).toMatch(/complex/);
  });

  it("classifies from the given numbers and keeps the seven set names as choices", () => {
    const seen = new Set<string>();
    const prompts: string[] = [];
    for (const solved of BANDS) {
      for (const item of problems("number-sets", solved, 700)) {
        render(item);
        expect(item.choice, item.prompt).toBeTruthy();
        const names = item.choice?.options.map((option) => option.token) ?? [];
        expect(names).toEqual(["natural", "whole", "integer", "rational", "irrational", "real", "complex"]);
        const letters = item.choice?.options.map((option) => option.letter);
        expect(new Set(letters).size).toBe(letters?.length);
        const correct = smallestSet(item.given ?? []);
        expect(item.choice?.correct).toBe(correct);
        expect(gradeAnswer(item, correct)).toBe("correct");
        const letter = item.choice?.options.find((option) => option.token === correct)?.letter ?? "";
        expect(gradeAnswer(item, letter)).toBe("correct");
        expect(gradeAnswer(item, "real")).toBe(correct === "real" ? "correct" : "incorrect");
        expect(gradeAnswer(item, "banana")).toBe("invalid");
        seen.add(`${solved < 8 ? "early" : solved < 20 ? "mid" : "late"}:${correct}`);
        prompts.push(item.prompt);
      }
    }
    for (const token of ["natural", "whole", "integer", "rational", "irrational", "complex"]) {
      expect([...seen].some((label) => label.endsWith(token)), token).toBe(true);
    }
    expect(prompts.some((prompt) => prompt.includes("√2"))).toBe(true);
    expect(prompts.some((prompt) => prompt.includes("√3"))).toBe(true);
    expect(prompts.some((prompt) => prompt.includes("contains -5?"))).toBe(true);
    expect(prompts.some((prompt) => prompt.includes("contains -7?"))).toBe(true);
    expect(prompts.some((prompt) => prompt.includes("0.333..."))).toBe(true);
    expect(prompts.some((prompt) => prompt.includes("0.999..."))).toBe(true);
    expect(prompts.some((prompt) => prompt.includes("22/7"))).toBe(true);
    expect(prompts.some((prompt) => prompt.includes("√4") || prompt.includes("√9"))).toBe(true);
  });
});

function checkAnalysis(item: Problem): boolean {
  if (!item.prompt.startsWith("For y =")) return false;
  const [num, den, b, c, ask] = item.given ?? [];
  expect(den, item.prompt).toBeGreaterThan(0);
  const h = (-b! * den!) / (2 * num!);
  const k = (num! * h * h) / den! + b! * h + c!;
  expect(Number.isInteger(h), item.prompt).toBe(true);
  expect(Number.isInteger(k), item.prompt).toBe(true);
  if (ask === 0) {
    expect(item.answer).toEqual([h, k]);
    expect(gradeAnswer(item, `${h}, ${k}`)).toBe("correct");
  } else if (ask === 1) {
    expect(item.answer).toBe(c);
    expect(gradeAnswer(item, String(c))).toBe("correct");
  } else if (ask === 2) {
    expect(item.answer).toBe(h);
    expect(gradeAnswer(item, String(h))).toBe("correct");
  } else {
    expect(item.choice?.correct).toBe(num! > 0 ? "up" : "down");
    expect(gradeAnswer(item, num! > 0 ? "u" : "d")).toBe("correct");
    expect(gradeAnswer(item, num! > 0 ? "down" : "up")).toBe("incorrect");
  }
  return true;
}

describe("algebra 2 quadratic analysis", () => {
  it("keeps vertices, intercepts, axes, and direction on exact numbers", () => {
    expect(tierById("algebra-2").summary).toMatch(/vertices/);
    const asks = new Set<number>();
    let earlyFraction = 0;
    let lateUnit = 0;
    let sawDown = false;
    let sawAnalysis = 0;
    for (const solved of BANDS) {
      for (const item of problems("algebra-2", solved, 240)) {
        if (!item.prompt.startsWith("For y =")) continue;
        render(item);
        sawAnalysis += 1;
        const [num, den, , , ask] = item.given ?? [];
        asks.add(ask!);
        if (solved < 8) expect([num, den]).toEqual([1, 1]);
        if (solved >= 20 && den === 1) lateUnit += 1;
        if (solved < 8 && den !== 1) earlyFraction += 1;
        if (num! < 0) sawDown = true;
        expect(checkAnalysis(item)).toBe(true);
        for (const value of values(item)) expect(Number.isInteger(value)).toBe(true);
      }
    }
    expect(sawAnalysis).toBeGreaterThan(40);
    expect(asks).toEqual(new Set([0, 1, 2, 3]));
    expect(earlyFraction).toBe(0);
    expect(lateUnit).toBe(0);
    expect(sawDown).toBe(true);
  });
});

function powI(n: number): [number, number] {
  const cycle = n % 4;
  return [cycle === 0 ? 1 : cycle === 2 ? -1 : 0, cycle === 1 ? 1 : cycle === 3 ? -1 : 0];
}

function gaussianPow(re: number, im: number, n: number): [number, number] {
  let ar = 1;
  let ai = 0;
  for (let step = 0; step < n; step += 1) {
    const nextReal = ar * re - ai * im;
    const nextImag = ar * im + ai * re;
    ar = nextReal;
    ai = nextImag;
  }
  return [ar, ai];
}

function checkComplex(item: Problem): string | null {
  const prompt = item.prompt;
  const given = item.given ?? [];
  if (prompt.startsWith("Powers of i")) {
    expect(item.answer).toEqual(powI(given[0]!));
    expect(gradeAnswer(item, (item.answer as number[]).join(", "))).toBe("correct");
    return "power";
  }
  if (prompt.startsWith("Modulus")) {
    const [re, im] = given;
    const answer = item.answer as number;
    expect(re! * re! + im! * im!).toBe(answer * answer);
    expect(gradeAnswer(item, String(answer))).toBe("correct");
    return "modulus";
  }
  if (prompt.startsWith("Multiply")) {
    const [a, b, c, d] = given;
    expect(item.answer).toEqual([a! * c! - b! * d!, a! * d! + b! * c!]);
    return "multiply";
  }
  if (prompt.startsWith("Divide")) {
    const [a, b, c, d] = given;
    const den = c! * c! + d! * d!;
    const real = (a! * c! + b! * d!) / den;
    const imag = (b! * c! - a! * d!) / den;
    expect(Number.isInteger(real)).toBe(true);
    expect(Number.isInteger(imag)).toBe(true);
    expect(item.answer).toEqual([real, imag]);
    return "divide";
  }
  if (prompt.startsWith("Rectangular to polar")) {
    const [re, im] = given;
    const deg = item.answer as number;
    const radius = Math.hypot(re!, im!);
    const rad = (deg * Math.PI) / 180;
    expect(Math.abs(Math.cos(rad) * radius - re!)).toBeLessThan(1e-9);
    expect(Math.abs(Math.sin(rad) * radius - im!)).toBeLessThan(1e-9);
    expect(deg).toBeGreaterThanOrEqual(0);
    expect(deg).toBeLessThan(360);
    return "argument";
  }
  if (prompt.startsWith("Polar to rectangular")) {
    const [r, deg] = given;
    const exact: Record<number, [number, number]> = {
      0: [r!, 0],
      90: [0, r!],
      180: [-r!, 0],
      270: [0, -r!],
    };
    expect(item.answer).toEqual(exact[deg!]);
    return "polar";
  }
  if (prompt.startsWith("De Moivre") && prompt.includes("real and imaginary")) {
    const [re, im, n] = given;
    expect(item.answer).toEqual(gaussianPow(re!, im!, n!));
    return "demoivre-parts";
  }
  if (prompt.startsWith("De Moivre") && prompt.includes("argument")) {
    const [, theta, n] = given;
    expect(item.answer).toBe((theta! * n!) % 360);
    return "demoivre-argument";
  }
  return null;
}

describe("precalculus complex numbers", () => {
  it("adds powers, products, quotients, polar form, and De Moivre by band", () => {
    expect(tierById("precalculus").summary).toMatch(/complex/);
    const seen = new Set<string>();
    for (const solved of BANDS) {
      const band = solved < 8 ? "early" : solved < 20 ? "mid" : "late";
      for (const item of problems("precalculus", solved, 320)) {
        const kind = checkComplex(item);
        if (!kind) continue;
        render(item);
        for (const value of values(item)) {
          expect(Number.isFinite(value), item.prompt).toBe(true);
          expect(Number.isInteger(value), item.prompt).toBe(true);
        }
        seen.add(`${band}:${kind}`);
      }
    }
    for (const kind of ["power", "modulus"]) expect(seen.has(`early:${kind}`), kind).toBe(true);
    for (const kind of ["multiply", "divide"]) expect(seen.has(`mid:${kind}`), kind).toBe(true);
    for (const kind of ["argument", "polar", "demoivre-parts", "demoivre-argument"]) {
      expect(seen.has(`late:${kind}`), kind).toBe(true);
    }
    expect(seen.has("late:power")).toBe(true);
    expect([...seen].some((label) => label.startsWith("early:"))).toBe(true);
  });
});

function conicName(a: number, b: number, c: number): string {
  if (b === 0 && a === c && a !== 0) return "circle";
  const discriminant = b * b - 4 * a * c;
  if (discriminant < 0) return "ellipse";
  if (discriminant === 0) return "parabola";
  return "hyperbola";
}

function checkConic(item: Problem): string | null {
  const given = item.given ?? [];
  const family = given[0];
  if (item.prompt.startsWith("Conic.")) {
    const [, a, b, c] = given;
    const discriminant = b! * b! - 4 * a! * c!;
    const kind = conicName(a!, b!, c!);
    expect(item.choice?.correct, item.prompt).toBe(kind);
    expect(gradeAnswer(item, kind)).toBe("correct");
    const letter = item.choice?.options.find((option) => option.token === kind)?.letter ?? "";
    expect(gradeAnswer(item, letter)).toBe("correct");
    expect(gradeAnswer(item, "square")).toBe("invalid");
    if (kind === "circle" || kind === "ellipse") expect(discriminant).toBeLessThan(0);
    if (kind === "parabola") expect(discriminant).toBe(0);
    if (kind === "hyperbola") expect(discriminant).toBeGreaterThan(0);
    return `identify:${kind}`;
  }
  if (family === 1 && item.prompt.startsWith("Circle.")) {
    const [, h, k, radius, ask] = given;
    expect(radius! > 1).toBe(true);
    if (ask === 0) {
      expect(item.answer).toEqual([h, k]);
      expect(gradeAnswer(item, `${h}, ${k}`)).toBe("correct");
      return "center";
    }
    expect(item.answer).toBe(radius);
    expect(gradeAnswer(item, String(radius))).toBe("correct");
    return "radius";
  }
  if ((family === 2 || family === 3) && (item.prompt.startsWith("Ellipse.") || item.prompt.startsWith("Hyperbola."))) {
    const [, h, k, a, b, focus, horizontal, ask] = given;
    if (family === 2) expect(a! * a! - b! * b!).toBe(focus! * focus!);
    else expect(a! * a! + b! * b!).toBe(focus! * focus!);
    if (ask === 0) {
      expect(item.answer).toEqual([h, k]);
      return "center";
    }
    if (ask === 1) {
      expect(item.answer).toBe(a);
      return "vertex-distance";
    }
    if (ask === 2) {
      expect(item.answer).toBe(focus);
      return "focus-distance";
    }
    expect(item.answer).toEqual(horizontal === 1 ? [h! + a!, k] : [h, k! + a!]);
    expect(gradeAnswer(item, (item.answer as number[]).join(", "))).toBe("correct");
    return "vertex";
  }
  if (family === 4 && item.prompt.startsWith("Parabola.")) {
    const [, h, k, p, vertical, ask] = given;
    expect(p).not.toBe(0);
    if (ask === 0) {
      expect(item.answer).toEqual([h, k]);
      return "vertex";
    }
    if (ask === 1) {
      expect(item.answer).toEqual(vertical === 1 ? [h, k! + p!] : [h! + p!, k]);
      expect(gradeAnswer(item, (item.answer as number[]).join(", "))).toBe("correct");
      return "focus";
    }
    expect(item.answer).toBe(vertical === 1 ? k! - p! : h! - p!);
    expect(gradeAnswer(item, String(item.answer))).toBe("correct");
    return "directrix";
  }
  return null;
}

describe("precalculus conic sections", () => {
  it("identifies from the discriminant first, then extracts integer parameters", () => {
    expect(tierById("precalculus").summary).toMatch(/conic/);
    const seen = new Set<string>();
    let earlyRotated = 0;
    let lateRotated = 0;
    for (const solved of BANDS) {
      const band = solved < 8 ? "early" : solved < 20 ? "mid" : "late";
      for (const item of problems("precalculus", solved, 480)) {
        const kind = checkConic(item);
        if (!kind) continue;
        render(item);
        if (!item.choice) {
          for (const value of values(item)) expect(Number.isInteger(value), item.prompt).toBe(true);
        }
        const b = item.given?.[2];
        if (kind.startsWith("identify") && band === "early" && b !== 0) earlyRotated += 1;
        if (kind.startsWith("identify") && band === "late" && b !== 0) lateRotated += 1;
        if (band === "early") expect(kind.startsWith("identify"), item.prompt).toBe(true);
        seen.add(`${band}:${kind}`);
      }
    }
    for (const name of ["circle", "ellipse", "parabola", "hyperbola"]) {
      expect(seen.has(`early:identify:${name}`), name).toBe(true);
    }
    expect(earlyRotated).toBe(0);
    expect(lateRotated).toBeGreaterThan(0);
    expect(seen.has("mid:radius")).toBe(true);
    expect(seen.has("mid:center")).toBe(true);
    expect(seen.has("late:focus-distance")).toBe(true);
    expect(seen.has("late:vertex")).toBe(true);
    expect(seen.has("late:focus")).toBe(true);
    expect(seen.has("late:directrix")).toBe(true);
  });
});

function lineParabolaCount(given: readonly number[]): number {
  const disc = (given[2]! - given[4]!) ** 2 - 4 * given[1]! * (given[3]! - given[5]!);
  if (disc < 0) return 0;
  if (disc === 0) return 1;
  return 2;
}

/** Quadratic formula on u = x^2 for y = x^2 and x^2 + (y - k)^2 = r^2. */
function circleParabolaOracle(k: number, radius: number): number {
  const linear = 1 - 2 * k;
  const constant = k * k - radius * radius;
  const disc = linear * linear - 4 * constant;
  if (disc < 0) return 0;
  const add = (u: number) => (u < -1e-9 ? 0 : u < 1e-9 ? 1 : 2);
  const root = Math.sqrt(disc);
  if (disc === 0) return add((-linear) / 2);
  return add((-linear - root) / 2) + add((-linear + root) / 2);
}

function circleLineCount(given: readonly number[]): number {
  const dist = given[4] === 1 ? Math.abs(given[5]! - given[1]!) : Math.abs(given[5]! - given[2]!);
  if (dist > given[3]!) return 0;
  if (dist === given[3]!) return 1;
  return 2;
}

function twoCircleCount(given: readonly number[]): number {
  const apart = (given[4]! - given[1]!) ** 2 + (given[5]! - given[2]!) ** 2;
  const sum = given[3]! + given[6]!;
  const diff = Math.abs(given[3]! - given[6]!);
  if (apart > sum * sum) return 0;
  if (apart === sum * sum) return 1;
  if (apart < diff * diff) return 0;
  if (apart === diff * diff) return 1;
  return 2;
}

describe("algebra 2 nonlinear systems", () => {
  it("counts intersection points, from obvious line-parabola cases to circles", () => {
    expect(tierById("algebra-2").summary).toMatch(/vertices/);
    expect(tierById("algebra-2").summary).toMatch(/nonlinear/);
    const seen = new Set<string>();
    for (const solved of BANDS) {
      const band = solved < 8 ? "early" : solved < 20 ? "mid" : "late";
      for (const item of problems("algebra-2", solved, 420)) {
        if (!item.prompt.startsWith("Intersection.")) continue;
        render(item);
        expect(item.choice, item.prompt).toBeUndefined();
        expect(item.visual, item.prompt).toBeUndefined();
        expect(item.answer, item.prompt).toEqual(expect.any(Number));
        const given = item.given ?? [];
        const family = given[0];
        const count =
          family === 0
            ? lineParabolaCount(given)
            : family === 1
              ? circleLineCount(given)
              : family === 2
                ? circleParabolaOracle(given[1]!, given[2]!)
                : twoCircleCount(given);
        expect(item.answer, item.prompt).toBe(count);
        expect(gradeAnswer(item, String(count))).toBe("correct");
        expect(gradeAnswer(item, String(count + 1))).toBe("incorrect");
        if (family === 2) expect(count).toBeGreaterThanOrEqual(0);
        expect(count).toBeLessThanOrEqual(family === 2 ? 4 : 2);
        if (band === "early") {
          expect(family).toBe(0);
          expect(given[2]).toBe(0);
          expect(given[4]).toBe(0);
          expect([1, -1]).toContain(given[1]);
          expect(count).not.toBe(1);
        }
        if (band === "mid") expect(family).toBe(0);
        if (band === "late") expect(family).not.toBe(0);
        seen.add(`${band}:${family}:${count}`);
      }
    }
    expect(seen.has("early:0:0")).toBe(true);
    expect(seen.has("early:0:2")).toBe(true);
    expect(seen.has("mid:0:0")).toBe(true);
    expect(seen.has("mid:0:1")).toBe(true);
    expect(seen.has("mid:0:2")).toBe(true);
    for (const count of [0, 1, 2]) {
      expect(seen.has(`late:1:${count}`), `circle-line ${count}`).toBe(true);
      expect(seen.has(`late:3:${count}`), `two circles ${count}`).toBe(true);
    }
    for (const count of [0, 1, 2, 3, 4]) expect(seen.has(`late:2:${count}`), `circle-parabola ${count}`).toBe(true);
  });
});

function continuityLabel(given: readonly number[]): string {
  if (given[0] === 0) return "yes";
  if (given[0] === 1) {
    const point = given[1]!;
    const left = given[2]! * point + given[3]!;
    const right = given[4]! * point + given[5]!;
    const value = given[6]!;
    const ask = given[7]!;
    const continuous = left === right && value === left;
    if (ask === 0) return continuous ? "yes" : "no";
    if (ask === 2) return `where:${point}`;
    return left === right ? "removable" : "jump";
  }
  const point = given[1]!;
  const ask = given[3]!;
  const at = given[4]!;
  if (ask === 0) return at === point ? "no" : "yes";
  if (ask === 2) return `where:${point}`;
  return "infinite";
}

describe("calculus continuity", () => {
  it("starts with obvious continuous functions, then piecewise and infinite breaks", () => {
    expect(tierById("calculus").summary).toMatch(/continuity/);
    expect(tierById("calculus").summary).toMatch(/integrals/);
    const seen = new Set<string>();
    for (const solved of BANDS) {
      const band = solved < 8 ? "early" : solved < 20 ? "mid" : "late";
      for (const item of problems("calculus", solved, 3000)) {
        if (!item.prompt.startsWith("Continuity.")) continue;
        render(item);
        const given = item.given ?? [];
        const label = continuityLabel(given);
        if (label.startsWith("where:")) {
          const where = Number(label.slice(6));
          expect(item.choice, item.prompt).toBeUndefined();
          expect(item.answer).toBe(where);
          expect(gradeAnswer(item, String(where))).toBe("correct");
          expect(gradeAnswer(item, String(where + 1))).toBe("incorrect");
        } else {
          expect(item.answer).toEqual([]);
          expect(item.choice?.correct).toBe(label);
          expect(gradeAnswer(item, label)).toBe("correct");
          const letter = item.choice?.options.find((option) => option.token === label)?.letter ?? "";
          expect(gradeAnswer(item, letter)).toBe("correct");
          expect(gradeAnswer(item, "square")).toBe("invalid");
        }
        if (band === "early") {
          expect(given[0]).toBe(0);
          expect(label).toBe("yes");
        }
        if (band === "mid") {
          expect(given[0]).toBe(1);
          expect(given[7]).toBe(0);
        }
        if (band === "late") expect(given[0]).not.toBe(0);
        seen.add(`${band}:${label}`);
      }
    }
    expect(seen.has("early:yes")).toBe(true);
    expect(seen.has("mid:yes")).toBe(true);
    expect(seen.has("mid:no")).toBe(true);
    expect(seen.has("late:removable")).toBe(true);
    expect(seen.has("late:jump")).toBe(true);
    expect(seen.has("late:infinite")).toBe(true);
    expect([...seen].some((label) => label.startsWith("late:where:"))).toBe(true);
  });
});

function symmetryLabel(given: readonly number[]): string {
  const kind = given[1];
  const parity = (power: number) => (power % 2 === 0 ? "even" : "odd");
  const combine = (left: string, right: string) => (left === right ? left : "neither");
  if (kind === 0) return parity(given[3]!);
  if (kind === 1) return combine(parity(given[3]!), parity(given[5]!));
  if (kind === 2) return given[2] === 0 ? parity(given[4]!) : combine(parity(given[4]!), parity(given[6]!));
  if (kind === 3) {
    if (given[2] !== 0 && given[3] !== 0) return "neither";
    return given[2] !== 0 ? "odd" : "even";
  }
  if (kind === 4) {
    const power = parity(given[2]!);
    const trig = given[3] === 0 ? "odd" : "even";
    return power === trig ? "even" : "odd";
  }
  return combine(given[2] === 0 ? "odd" : "even", parity(given[3]!));
}

function relatedRate(given: readonly number[]): number {
  const degrees = given[1]!;
  const along = given[2]!;
  const across = given[3]!;
  const east = given[4]!;
  const north = given[5]!;
  if (degrees === 90) {
    const distance = Math.round(Math.sqrt(along * along + across * across));
    return (along * east + across * north) / distance;
  }
  const square = degrees === 60
    ? along * along + across * across - along * across
    : along * along + across * across + along * across;
  const distance = Math.round(Math.sqrt(square));
  const twice = degrees === 60
    ? east * (2 * along - across) + north * (2 * across - along)
    : east * (2 * along + across) + north * (2 * across + along);
  return twice / 2 / distance;
}

describe("calculus symmetry and related rates", () => {
  it("classifies even, odd, and neither, then differentiates distance along perpendicular and angled paths", () => {
    expect(tierById("calculus").summary).toMatch(/symmetry/);
    expect(tierById("calculus").summary).toMatch(/related rates/);
    const seen = new Set<string>();
    for (const solved of BANDS) {
      const band = solved < 8 ? "early" : solved < 20 ? "mid" : "late";
      for (const item of problems("calculus", solved, 2400)) {
        if (item.prompt.startsWith("Symmetry.")) {
          render(item);
          const label = symmetryLabel(item.given ?? []);
          expect(item.choice?.correct, item.prompt).toBe(label);
          expect(gradeAnswer(item, label)).toBe("correct");
          const letter = item.choice?.options.find((option) => option.token === label)?.letter ?? "";
          expect(gradeAnswer(item, letter)).toBe("correct");
          expect(gradeAnswer(item, "square")).toBe("invalid");
          if (band === "early") expect(item.given?.[1]).toBeLessThan(2);
          if (band === "mid") expect(item.given?.[1]).toBe(2);
          if (band === "late") expect(item.given?.[1]).toBeGreaterThan(2);
          seen.add(`${band}:symmetry:${label}`);
        }
        if (!item.prompt.startsWith("Related rates.")) continue;
        render(item);
        const given = item.given ?? [];
        const rate = relatedRate(given);
        expect(Number.isInteger(rate), item.prompt).toBe(true);
        expect(item.answer).toBe(rate);
        expect(gradeAnswer(item, String(rate))).toBe("correct");
        expect(gradeAnswer(item, String(rate + 3))).toBe("incorrect");
        if (band === "early") {
          expect(given[1]).toBe(90);
          expect(given[4]).toBeGreaterThan(0);
          expect(given[5]).toBeGreaterThan(0);
          expect(rate).toBeGreaterThan(0);
        }
        if (band === "mid") {
          expect(given[1]).toBe(90);
          expect(given[4]! < 0 || given[5]! < 0).toBe(true);
        }
        seen.add(`${band}:rate:${given[1]}:${rate > 0 ? "up" : "down"}`);
      }
    }
    for (const label of ["even", "odd", "neither"]) {
      expect(seen.has(`early:symmetry:${label}`), label).toBe(true);
      expect(seen.has(`mid:symmetry:${label}`), label).toBe(true);
      expect(seen.has(`late:symmetry:${label}`), label).toBe(true);
    }
    expect(seen.has("early:rate:90:up")).toBe(true);
    expect(seen.has("mid:rate:90:up")).toBe(true);
    expect(seen.has("mid:rate:90:down")).toBe(true);
    expect([...seen].some((label) => label.startsWith("late:rate:60:"))).toBe(true);
    expect([...seen].some((label) => label.startsWith("late:rate:120:"))).toBe(true);
  });
});

function parsePoly(text: string): Map<number, number> {
  const normalized = text.replace(/⁴/g, "^4").replace(/³/g, "^3").replace(/²/g, "^2").replace(/\s+/g, "");
  const terms = normalized.replace(/-/g, "+-").split("+").filter((part) => part.length > 0);
  const coeffs = new Map<number, number>();
  for (const term of terms) {
    const power = term.match(/x\^(\d+)/);
    const exp = power ? Number(power[1]) : /x$/.test(term) ? 1 : 0;
    const coeffText = term.replace(/x(\^\d+)?/, "");
    const coeff = coeffText === "" ? 1 : coeffText === "-" ? -1 : Number(coeffText);
    coeffs.set(exp, (coeffs.get(exp) ?? 0) + coeff);
  }
  return coeffs;
}

function polyKey(coeffs: Map<number, number>): string {
  return [...coeffs.entries()]
    .filter(([, coeff]) => coeff !== 0)
    .sort((left, right) => right[0] - left[0])
    .map(([exp, coeff]) => `${exp}:${coeff}`)
    .join(",");
}

function expectPoly(coeffs: Map<number, number>, pairs: readonly (readonly [number, number])[]): void {
  const expected = new Map<number, number>();
  for (const [exp, coeff] of pairs) if (coeff !== 0) expected.set(exp, coeff);
  expect(polyKey(coeffs)).toBe(polyKey(expected));
}

function quadRoots(a: number, b: number, c: number): [number, number] {
  const disc = b * b - 4 * a * c;
  const root = Math.round(Math.sqrt(disc));
  expect(root * root).toBe(disc);
  const denom = 2 * a;
  const first = (-b - root) / denom;
  const second = (-b + root) / denom;
  const lo = real(Math.min(first, second));
  const hi = real(Math.max(first, second));
  expect(lo).toBe(Math.round(lo));
  expect(hi).toBe(Math.round(hi));
  expect(lo).toBeLessThan(hi);
  return [lo, hi];
}

function formulaOf(prompt: string): { derivative: boolean; coeffs: Map<number, number> } {
  const match = prompt.match(/Let (f'\(x\)|f\(x\)) = (.+?)\./);
  expect(match, prompt).toBeTruthy();
  return { derivative: match?.[1] === "f'(x)", coeffs: parsePoly(match?.[2] ?? "") };
}

function real(value: number): number {
  return value === 0 ? 0 : value;
}

function cubeRoot(value: number): number {
  for (let root = 1; root <= 20; root += 1) if (root ** 3 === value) return root;
  throw new Error(`not a cube: ${value}`);
}

function optimizationValue(prompt: string): number {
  const wall = prompt.match(/three sides use (\d+) feet/);
  if (wall) return Number(wall[1]) ** 2 / 8;
  const full = prompt.match(/four sides with (\d+) feet/);
  if (full) {
    const quarter = Number(full[1]) / 4;
    return quarter * quarter;
  }
  const sheet = prompt.match(/(\d+)-inch square/);
  if (sheet) return (2 * Number(sheet[1]) ** 3) / 27;
  const halls = prompt.match(/One is (\d+) feet wide and the other is (\d+) feet wide/);
  expect(halls, prompt).toBeTruthy();
  const across = cubeRoot(Number(halls?.[1]));
  const along = cubeRoot(Number(halls?.[2]));
  const scale = Math.round(Math.sqrt(across * across + along * along));
  expect(scale * scale).toBe(across * across + along * along);
  return scale ** 3;
}

describe("calculus optimization, concavity, and monotonicity", () => {
  it("asks for a maximum or minimum, then concavity and increasing intervals", () => {
    const summary = tierById("calculus").summary;
    expect(summary).toMatch(/optimization/);
    expect(summary).toMatch(/concavity/);
    expect(summary).toMatch(/increasing/);
    expect(summary).toMatch(/integrals/);
    const seen = new Set<string>();
    for (const solved of BANDS) {
      const band = solved < 8 ? "early" : solved < 20 ? "mid" : "late";
      for (const item of problems("calculus", solved, 3600)) {
        const prompt = item.prompt;
        if (prompt.startsWith("Optimization.")) {
          render(item);
          const value = optimizationValue(prompt);
          expect(Number.isInteger(value), prompt).toBe(true);
          expect(item.answer).toBe(value);
          expect(gradeAnswer(item, String(value))).toBe("correct");
          expect(gradeAnswer(item, String(value + 3))).toBe("incorrect");
          const given = item.given ?? [];
          expect(given[0]).toBe(5);
          if (band === "early") {
            expect(given[1]).toBe(0);
            const fence = given[3]!;
            expect(fence % 4).toBe(0);
            expect(prompt.includes("three sides") ? 0 : 1).toBe(given[2]);
            seen.add(`early:opt:${given[2] === 0 ? "wall" : "full"}`);
          }
          if (band === "mid") {
            expect(given[1]).toBe(1);
            expect(given[2]! % 6).toBe(0);
            seen.add("mid:opt:box");
          }
          if (band === "late") {
            expect(given[1]).toBe(2);
            expect(given[2]! ** 3).toBe(Number(prompt.match(/One is (\d+)/)?.[1]));
            expect(given[3]! ** 3).toBe(Number(prompt.match(/other is (\d+)/)?.[1]));
            seen.add("late:opt:ladder");
          }
        }
        if (prompt.startsWith("Concavity.")) {
          render(item);
          const { derivative, coeffs } = formulaOf(prompt);
          const given = item.given ?? [];
          expect(given[0]).toBe(6);
          if (band === "early") {
            expect(given[1]).toBe(0);
            expect(derivative).toBe(false);
            expectPoly(coeffs, [[2, given[2]!], [1, given[3]!], [0, given[4]!]]);
            const sign = (coeffs.get(2) ?? 0) > 0 ? 1 : -1;
            expect(item.answer).toBe(sign);
            expect(gradeAnswer(item, String(sign))).toBe("correct");
            expect(gradeAnswer(item, String(-sign))).toBe("incorrect");
            seen.add(`early:concavity:${sign}`);
          }
          if (band === "mid") {
            expect(given[1]).toBe(1);
            const leading = given[3]!;
            const quadratic = given[4]!;
            if (given[2] === 0) expectPoly(coeffs, [[3, leading], [2, quadratic], [1, given[5]!], [0, given[6]!]]);
            else expectPoly(coeffs, [[2, 3 * leading], [1, 2 * quadratic], [0, given[5]!]]);
            const root = real(derivative ? -(coeffs.get(1) ?? 0) / (2 * (coeffs.get(2) ?? 1)) : -(coeffs.get(2) ?? 0) / (3 * (coeffs.get(3) ?? 1)));
            expect(root).toBe(Math.round(root));
            expect(real(item.answer as number)).toBe(root);
            expect(gradeAnswer(item, String(root))).toBe("correct");
            expect(gradeAnswer(item, String(root + 2))).toBe("incorrect");
            seen.add(`mid:concavity:${derivative ? "fprime" : "f"}`);
          }
          if (band === "late") {
            expect(given[1]).toBe(2);
            if (given[2] === 0) {
              expect(derivative).toBe(false);
              expectPoly(coeffs, [[4, given[3]!], [3, given[4]!], [2, given[5]!], [1, given[6]!], [0, given[7]!]]);
            } else {
              expect(derivative).toBe(true);
              expect(given[3]).toBe(0);
              expectPoly(coeffs, [[3, given[4]!], [2, given[5]!], [1, given[6]!], [0, given[7]!]]);
            }
            const degree = Math.max(...coeffs.keys());
            const [lo, hi] = degree === 4
              ? quadRoots(12 * (coeffs.get(4) ?? 0), 6 * (coeffs.get(3) ?? 0), 2 * (coeffs.get(2) ?? 0))
              : quadRoots(3 * (coeffs.get(3) ?? 0), 2 * (coeffs.get(2) ?? 0), coeffs.get(1) ?? 0);
            const secondLeading = degree === 4 ? 12 * (coeffs.get(4) ?? 0) : 3 * (coeffs.get(3) ?? 0);
            const downInside = /concave down is \(a, b\)/.test(prompt);
            const upInside = /concave up is \(a, b\)/.test(prompt);
            const upOutside = /concave up on \(-∞, a\)/.test(prompt);
            expect(Number(downInside) + Number(upInside) + Number(upOutside)).toBe(1);
            expect(secondLeading > 0).toBe(downInside || upOutside);
            expect(item.answer).toEqual([lo, hi]);
            expect(gradeAnswer(item, `${lo}, ${hi}`)).toBe("correct");
            expect(gradeAnswer(item, `${hi}, ${lo}`)).toBe("incorrect");
            seen.add(`late:concavity:${downInside ? "down-inside" : upInside ? "up-inside" : "up-outside"}`);
            seen.add(`late:concavity:${derivative ? "fprime" : "f"}`);
          }
        }
        if (!prompt.startsWith("Increasing and decreasing.")) continue;
        render(item);
        const { derivative, coeffs } = formulaOf(prompt);
        const given = item.given ?? [];
        expect(given[0]).toBe(7);
        if (band === "early") {
          expect(given[1]).toBe(0);
          if (given[2] === 1) expectPoly(coeffs, [[1, given[3]!], [0, given[4]!]]);
          else expectPoly(coeffs, [[2, given[3]!], [1, given[4]!], [0, given[5]!]]);
          const degree = Math.max(...coeffs.keys());
          const leading = coeffs.get(degree) ?? 0;
          const slope = degree === 1 ? (coeffs.get(0) ?? 0) : (coeffs.get(1) ?? 0);
          const point = real(degree === 1 ? -slope / leading : -slope / (2 * leading));
          const risingRight = leading > 0;
          expect(prompt.includes("increasing on (a, ∞)")).toBe(risingRight);
          expect(prompt.includes("increasing on (-∞, a)")).toBe(!risingRight);
          expect(point).toBe(Math.round(point));
          expect(real(item.answer as number)).toBe(point);
          expect(gradeAnswer(item, String(point))).toBe("correct");
          expect(gradeAnswer(item, String(point + 1))).toBe("incorrect");
          seen.add(`early:mono:${risingRight ? "right" : "left"}`);
          seen.add(`early:mono:${derivative ? "fprime" : "f"}`);
        }
        if (band === "mid") {
          expect(given[1]).toBe(1);
          expect(derivative).toBe(true);
          expectPoly(coeffs, [[2, given[2]!], [1, given[3]!], [0, given[4]!]]);
        }
        if (band === "late") {
          expect(given[1]).toBe(2);
          expect(derivative).toBe(false);
          expectPoly(coeffs, [[3, given[2]!], [2, given[3]!], [1, given[4]!], [0, given[5]!]]);
        }
        if (band === "early") continue;
        const degree = Math.max(...coeffs.keys());
        const [lo, hi] = degree === 2
          ? quadRoots(coeffs.get(2) ?? 0, coeffs.get(1) ?? 0, coeffs.get(0) ?? 0)
          : quadRoots(3 * (coeffs.get(3) ?? 0), 2 * (coeffs.get(2) ?? 0), coeffs.get(1) ?? 0);
        const slopeLead = degree === 2 ? (coeffs.get(2) ?? 0) : 3 * (coeffs.get(3) ?? 0);
        const downInside = /is decreasing is \(a, b\)/.test(prompt);
        const upInside = /is increasing is \(a, b\)/.test(prompt);
        const upOutside = /increasing on \(-∞, a\) and on \(b, ∞\)/.test(prompt);
        const downOutside = /decreasing on \(-∞, a\) and on \(b, ∞\)/.test(prompt);
        expect(Number(downInside) + Number(upInside) + Number(upOutside) + Number(downOutside)).toBe(1);
        expect(slopeLead > 0).toBe(downInside || upOutside);
        expect(item.answer).toEqual([lo, hi]);
        expect(gradeAnswer(item, `${lo}, ${hi}`)).toBe("correct");
        expect(gradeAnswer(item, `${lo} ${hi + 1}`)).toBe("incorrect");
        const shape = downInside ? "down-inside" : upInside ? "up-inside" : upOutside ? "up-outside" : "down-outside";
        seen.add(`${band}:mono:${shape}`);
      }
    }
    expect(seen.has("early:opt:wall")).toBe(true);
    expect(seen.has("early:opt:full")).toBe(true);
    expect(seen.has("mid:opt:box")).toBe(true);
    expect(seen.has("late:opt:ladder")).toBe(true);
    expect(seen.has("early:concavity:1")).toBe(true);
    expect(seen.has("early:concavity:-1")).toBe(true);
    expect(seen.has("mid:concavity:f")).toBe(true);
    expect(seen.has("mid:concavity:fprime")).toBe(true);
    for (const shape of ["down-inside", "up-inside", "up-outside"]) {
      expect(seen.has(`late:concavity:${shape}`), shape).toBe(true);
    }
    expect(seen.has("late:concavity:f")).toBe(true);
    expect(seen.has("late:concavity:fprime")).toBe(true);
    expect(seen.has("early:mono:right")).toBe(true);
    expect(seen.has("early:mono:left")).toBe(true);
    expect(seen.has("early:mono:f")).toBe(true);
    expect(seen.has("early:mono:fprime")).toBe(true);
    for (const band of ["mid", "late"]) {
      for (const shape of ["down-inside", "up-inside", "up-outside", "down-outside"]) {
        expect(seen.has(`${band}:mono:${shape}`), `${band}:${shape}`).toBe(true);
      }
    }
  });
});
