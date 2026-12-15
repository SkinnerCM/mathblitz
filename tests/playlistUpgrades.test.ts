import katex from "katex";
import { describe, expect, it } from "vitest";

import { gradeAnswer } from "../web/src/check";
import { makeProblem } from "../web/src/generators";
import { mulberry32 } from "../web/src/rng";
import { tierById } from "../web/src/state/progression";
import type { Problem } from "../web/src/types";

function problem(id: "geometry" | "trigonometry", solved: number, seed: number): Problem {
  return makeProblem(id, mulberry32(seed + solved * 1000), { solved });
}

function problems(id: "geometry" | "trigonometry", solved: number, count = 60): Problem[] {
  return Array.from({ length: count }, (_, seed) => problem(id, solved, seed));
}

function exactSin(degrees: number): number {
  const sign = degrees < 0 ? -1 : 1;
  const table: Record<number, number> = {
    0: 0,
    30: 1 / 2,
    45: Math.SQRT2 / 2,
    60: Math.sqrt(3) / 2,
    90: 1,
  };
  return sign * (table[Math.abs(degrees)] ?? Number.NaN);
}

function exactCos(degrees: number): number {
  const table: Record<number, number> = {
    0: 1,
    30: Math.sqrt(3) / 2,
    45: Math.SQRT2 / 2,
    60: 1 / 2,
    90: 0,
    120: -1 / 2,
  };
  return table[Math.abs(degrees)] ?? Number.NaN;
}

/** family 0..2 are products, 3..6 are sums. Angles are degrees. */
function identityValue(family: number, left: number, right: number): number {
  if (family === 0) return (exactCos(left - right) - exactCos(left + right)) / 2;
  if (family === 1) return (exactCos(left - right) + exactCos(left + right)) / 2;
  if (family === 2) return (exactSin(left + right) + exactSin(left - right)) / 2;
  if (family === 3) return 2 * exactSin((left + right) / 2) * exactCos((left - right) / 2);
  if (family === 4) return 2 * exactCos((left + right) / 2) * exactCos((left - right) / 2);
  if (family === 5) return 2 * exactCos((left + right) / 2) * exactSin((left - right) / 2);
  return -2 * exactSin((left + right) / 2) * exactSin((left - right) / 2);
}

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

describe("geometry and trigonometry stay in lesson order", () => {
  it("keeps geometry just before trigonometry", () => {
    const geometry = tierById("geometry");
    const trigonometry = tierById("trigonometry");
    expect(geometry.level).toBe(8);
    expect(trigonometry.level).toBe(9);
    expect(trigonometry.level).toBe(geometry.level + 1);
    expect(geometry.level).toBe(tierById("algebra-2").level + 1);
    expect(tierById("precalculus").level).toBe(trigonometry.level + 1);
    expect(geometry.summary).toMatch(/transversal/);
    expect(trigonometry.summary).toMatch(/equations/);
    expect(trigonometry.summary).toMatch(/identities/);
  });
});

describe("parallel-line angles", () => {
  it("asks for a missing angle and builds the answer from the given measure", () => {
    const seen = new Set<number>();
    for (const solved of [0, 8, 20]) {
      const angled = problems("geometry", solved, 80).filter((item) => item.prompt.includes("parallel lines"));
      expect(angled.length, `solved ${solved}`).toBeGreaterThan(0);
      for (const item of angled) {
        const given = item.given ?? [];
        const measure = given[0] ?? 0;
        const code = given[1] ?? -1;
        seen.add(code);
        const answer = code === 3 || code === 4 ? 180 - measure : measure;
        expect(item.answer, item.prompt).toBe(answer);
        expect(item.tolerance).toBe(0);
        expect(item.prompt).toMatch(/\?/);
        expect(item.tex ?? "").toMatch(/\?/);
        expect(gradeAnswer(item, String(answer))).toBe("correct");
        expect(gradeAnswer(item, String(answer + 10))).toBe("incorrect");
      }
    }
    expect(seen.has(0) || seen.has(1)).toBe(true);
    expect(seen.has(2)).toBe(true);
    expect(seen.has(3)).toBe(true);
    expect(seen.has(4)).toBe(true);
  });
});

describe("trigonometry beyond repeated ratios", () => {
  it("recomputes co-function, radian, wave, identity, reference, and triangle answers", () => {
    const kinds = new Set<string>();
    for (const solved of [0, 8, 20]) {
      for (const item of problems("trigonometry", solved, 80)) {
        expect(item.tolerance).toBe(0);
        expect(item.prompt).toMatch(/\?/);
        expect(item.tex ?? "").toMatch(/\?/);
        for (const line of (item.tex ?? "").split("\n")) {
          if (!line.trim()) continue;
          expect(() => katex.renderToString(line, { throwOnError: true, displayMode: true }), item.prompt).not.toThrow();
        }
        const given = item.given ?? [];
        if (item.prompt.includes("equals cos") || item.prompt.includes("equals sin")) {
          kinds.add("cofunction");
          expect(item.answer).toBe(90 - (given[0] ?? 0));
          expect(gradeAnswer(item, String(item.answer))).toBe("correct");
        } else if (item.prompt.startsWith("How many degrees")) {
          kinds.add("radians");
          expect(item.answer).toBe(((given[0] ?? 0) / (given[1] ?? 1)) * 180);
          expect(gradeAnswer(item, String(item.answer))).toBe("correct");
        } else if (item.prompt.startsWith("For y =")) {
          kinds.add(item.prompt.includes("amplitude") ? "amplitude" : item.prompt.includes("period") ? "period" : item.prompt.includes("phase") ? "phase" : "shift");
          const [amplitude, frequency, phase, shift, which] = given;
          const expected =
            which === 0
              ? Math.abs(amplitude ?? 0)
              : which === 1
                ? (2 / (frequency ?? 1)) * Math.PI
                : which === 2
                  ? phase
                  : shift;
          expect(item.answer).toBe(expected);
          if (which === 1) expect(gradeAnswer(item, item.accept?.[0] ?? "")).toBe("correct");
          else expect(gradeAnswer(item, String(item.answer))).toBe("correct");
        } else if (item.prompt.includes("(2A)")) {
          kinds.add("double");
          const opposite = given[0] ?? 0;
          const adjacent = given[1] ?? 0;
          const hypotenuse = given[2] ?? 1;
          const raw = given[3] === 1 ? 2 * opposite * adjacent : adjacent * adjacent - opposite * opposite;
          const den = hypotenuse * hypotenuse;
          const shared = gcd(raw, den);
          expect(item.answer).toBe(raw / shared / (den / shared));
          expect(gradeAnswer(item, item.accept?.[0] ?? "")).toBe("correct");
        } else if (item.prompt.includes("Pythagorean")) {
          kinds.add("pythagorean");
          const opposite = given[0] ?? 0;
          const hypotenuse = given[1] ?? 1;
          const adjacent = Math.sqrt(hypotenuse * hypotenuse - opposite * opposite);
          expect(item.answer).toBe(adjacent / hypotenuse);
          expect(gradeAnswer(item, item.accept?.[0] ?? "")).toBe("correct");
        } else if (item.prompt.includes("reference angle")) {
          kinds.add("reference");
          const degrees = given[0] ?? 0;
          const answer = degrees <= 180 ? 180 - degrees : degrees <= 270 ? degrees - 180 : 360 - degrees;
          expect(item.answer).toBe(answer);
          expect(gradeAnswer(item, String(answer))).toBe("correct");
        } else if (item.prompt.includes("half-angle")) {
          kinds.add("half");
          expect(item.accept?.length ?? 0).toBeGreaterThan(0);
          expect(gradeAnswer(item, item.accept?.[0] ?? "")).toBe("correct");
          expect(gradeAnswer(item, item.answer.toFixed(2))).toBe("incorrect");
        } else if (item.prompt.includes("Angle B is 90")) {
          kinds.add("sines");
          const side = given[0] ?? 0;
          expect(item.answer).toBe(given[1] === 1 ? side * 2 : side);
          expect(gradeAnswer(item, String(item.answer))).toBe("correct");
        } else if (item.prompt.includes("law of cosines")) {
          kinds.add("cosines");
          const left = given[0] ?? 0;
          const right = given[1] ?? 0;
          const angle = given[2] ?? 0;
          const squared = angle === 90 ? left * left + right * right : angle === 60 ? left * left + right * right - left * right : left * left + right * right + left * right;
          expect(item.answer).toBe(Math.sqrt(squared));
          expect(gradeAnswer(item, String(item.answer))).toBe("correct");
        } else if (item.prompt.startsWith("Solve")) {
          kinds.add("equation");
          const fn = given[0] ?? 0;
          const target = given[1] ?? 0;
          const values = Array.isArray(item.answer) ? item.answer : [item.answer];
          expect(values.length).toBe(given[2]);
          let previous = -1;
          for (const solution of values) {
            expect(solution).toBeGreaterThanOrEqual(0);
            expect(solution).toBeLessThan(2 * Math.PI);
            expect(solution).toBeGreaterThan(previous);
            previous = solution;
            const got = fn === 0 ? Math.sin(solution) : fn === 1 ? Math.cos(solution) : Math.tan(solution);
            expect(Math.abs(got - target)).toBeLessThan(1e-9);
          }
          expect(gradeAnswer(item, item.accept?.[0] ?? "")).toBe("correct");
        } else if (item.prompt.includes("unit circle")) {
          kinds.add("unit");
          expect(item.accept?.length ?? 0).toBeGreaterThan(0);
          expect(gradeAnswer(item, item.accept?.[0] ?? "")).toBe("correct");
          expect(gradeAnswer(item, (item.answer as number).toFixed(2))).toBe("incorrect");
        } else if (item.prompt.includes("product-to-sum") || item.prompt.includes("sum-to-product")) {
          kinds.add(item.prompt.includes("product-to-sum") ? "product" : "sum");
          const [family, left, right] = given;
          const expected = identityValue(family ?? 0, left ?? 0, right ?? 0);
          expect(Math.abs((item.answer as number) - expected)).toBeLessThan(1e-9);
          expect(gradeAnswer(item, item.accept?.[0] ?? "")).toBe("correct");
        }
      }
    }
    for (const kind of ["cofunction", "radians", "amplitude", "period", "phase", "shift", "double", "pythagorean", "reference", "half", "sines", "cosines", "equation", "unit", "product", "sum"]) {
      expect(kinds.has(kind), kind).toBe(true);
    }
  });

  it("accepts the exact half-angle radicals for 15°, 22.5°, and 67.5°", () => {
    const wanted = new Map<string, string>([
      ["sin(15°)", "(sqrt(6)-sqrt(2))/4"],
      ["cos(15°)", "(sqrt(6)+sqrt(2))/4"],
      ["sin(22.5°)", "sqrt(2-sqrt(2))/2"],
      ["cos(67.5°)", "sqrt(2-sqrt(2))/2"],
      ["sin(67.5°)", "sqrt(2+sqrt(2))/2"],
      ["tan(15°)", "2-sqrt(3)"],
      ["tan(22.5°)", "sqrt(2)-1"],
    ]);
    const found = new Set<string>();
    for (let seed = 0; seed < 500; seed += 1) {
      const item = problem("trigonometry", 20, seed);
      if (!item.prompt.includes("half-angle")) continue;
      for (const [label, form] of wanted) {
        if (!item.prompt.includes(label)) continue;
        found.add(label);
        expect(gradeAnswer(item, form), label).toBe("correct");
        expect(gradeAnswer(item, form.replace(/sqrt/g, "root")), label).toBe("correct");
      }
    }
    for (const label of wanted.keys()) expect(found.has(label), label).toBe(true);
  });
});
