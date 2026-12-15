import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_FRAC, HINT_INT, HINT_PI, buildProblem } from "./format";
import type { Band } from "./support";

const TIER = "calculus" as const;

function ask(problem: Omit<Problem, "tierId" | "tolerance" | "visual">): Problem {
  return buildProblem({ tolerance: 0, ...problem, tierId: TIER });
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

function rational(numerator: number, denominator: number): { value: number; text: string; integer: boolean } {
  const divisor = gcd(numerator, denominator);
  const num = numerator / divisor;
  const den = denominator / divisor;
  if (den === 1) return { value: num, text: String(num), integer: true };
  if (den === -1) return { value: -num, text: String(-num), integer: true };
  const negative = num * den < 0;
  const text = `${negative ? "-" : ""}${Math.abs(num)}/${Math.abs(den)}`;
  return { value: num / den, text, integer: false };
}

function poly(a: number, b: number, c: number, variable: string): string {
  return `${a} ${variable}^2 + ${b} ${variable} + ${c}`;
}

function integralValue(a: number, b: number, c: number, lo: number, hi: number): { value: number; text: string; integer: boolean } {
  const cube = hi ** 3 - lo ** 3;
  const square = hi ** 2 - lo ** 2;
  const length = hi - lo;
  return rational(2 * a * cube + 3 * b * square + 6 * c * length, 6);
}

function accumulate(rng: Rng, early: boolean): Problem {
  const lo = early ? 0 : rng.int(0, 2);
  const hi = lo + rng.int(1, 3);
  const a = early ? 0 : rng.int(-3, 3);
  const b = early ? 2 * rng.int(-3, 3) : rng.int(-4, 4);
  const c = rng.int(-4, 4);
  const result = integralValue(a, b, c, lo, hi);
  return ask({
    prompt: `FTC. F(x) is the integral from ${lo} to x of ${poly(a, b, c, "t")}. F at a number is the antiderivative there minus the antiderivative at the lower limit. What is F(${hi})?`,
    answer: result.value,
    formatHint: result.integer ? HINT_INT : HINT_FRAC,
    accept: result.integer ? undefined : [result.text],
    given: [lo, hi, a, b, c],
    tex: `F(${hi}) = ?`,
  });
}

function derivativePoint(rng: Rng, lowerIsVariable: boolean): Problem {
  const a = rng.int(-3, 3);
  const b = rng.int(-4, 4);
  const c = rng.int(-4, 4);
  const point = rng.int(0, 4);
  const slope = a * point * point + b * point + c;
  if (lowerIsVariable) {
    const upper = rng.int(point + 1, point + 4);
    return ask({
      prompt: `FTC. F(x) is the integral from x to ${upper} of ${poly(a, b, c, "t")}. The lower limit is the variable, so F' is the negative of the integrand. What is F'(${point})?`,
      answer: -slope,
      formatHint: HINT_INT,
      given: [upper, point, a, b, c],
      tex: `F'(${point}) = ?`,
    });
  }
  const lo = rng.int(0, 2);
  return ask({
    prompt: `FTC. F(x) is the integral from ${lo} to x of ${poly(a, b, c, "t")}. The lower limit is constant, so F' equals the integrand. What is F'(${point})?`,
    answer: slope,
    formatHint: HINT_INT,
    given: [lo, point, a, b, c],
    tex: `F'(${point}) = ?`,
  });
}

function chainSquare(rng: Rng): Problem {
  const a = rng.int(-3, 3);
  const b = rng.int(-4, 4);
  const point = rng.int(1, 3);
  const answer = (a * point * point + b) * 2 * point;
  return ask({
    prompt: `FTC. F(x) is the integral from 0 to x^2 of ${a} t + ${b}. Multiply the integrand at x^2 by the derivative of the upper limit. What is F'(${point})?`,
    answer,
    formatHint: HINT_INT,
    given: [a, b, point],
    tex: `F'(${point}) = ?`,
  });
}

function definitePoly(rng: Rng): Problem {
  const lo = rng.int(0, 2);
  const hi = lo + rng.int(1, 3);
  const a = rng.int(-3, 3);
  const b = rng.int(-4, 4);
  const c = rng.int(-4, 4);
  const result = integralValue(a, b, c, lo, hi);
  return ask({
    prompt: `FTC. What is the integral from ${lo} to ${hi} of ${poly(a, b, c, "x")} dx?`,
    answer: result.value,
    formatHint: result.integer ? HINT_INT : HINT_FRAC,
    accept: result.integer ? undefined : [result.text],
    given: [lo, hi, a, b, c],
    tex: `\\int_{${lo}}^{${hi}} = ?`,
  });
}

function substitution(rng: Rng): Problem {
  const upper = 2 * rng.int(1, 2);
  const shift = rng.int(0, 5);
  const inside = upper * upper + shift;
  const answer = (inside * inside - shift * shift) / 2;
  return ask({
    prompt: `FTC. What is the integral from 0 to ${upper} of 2 x times (x^2 + ${shift}) dx? The factor 2 x is the derivative of the inside.`,
    answer,
    formatHint: HINT_INT,
    given: [upper, shift],
    tex: `\\int_{0}^{${upper}} = ?`,
  });
}

function quarterCircle(rng: Rng): Problem {
  const radius = rng.int(1, 3);
  const area = radius * radius;
  const typed = area === 1 ? "pi/4" : area === 4 ? "pi" : `${area}pi/4`;
  return ask({
    prompt: `FTC. What is the integral from 0 to ${radius} of the square root of ${area} - x^2 dx? The integral is a quarter circle of that radius.`,
    answer: (Math.PI * area) / 4,
    formatHint: HINT_PI,
    accept: [typed],
    given: [radius],
    tex: `\\int_{0}^{${radius}} = ?`,
  });
}

export function makeFundamentalTheorem(rng: Rng, band: Band): Problem {
  if (band === "early") {
    return rng.pick([() => accumulate(rng, true), () => derivativePoint(rng, false)])();
  }
  if (band === "mid") {
    return rng.pick([() => accumulate(rng, false), () => derivativePoint(rng, true), () => definitePoly(rng)])();
  }
  return rng.pick([chainSquare, substitution, quarterCircle, definitePoly])(rng);
}
