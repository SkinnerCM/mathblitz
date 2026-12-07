import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_INT, buildProblem, nonzero, polyString, sample } from "./format";

function derivative(rng: Rng): Problem {
  const a = nonzero(rng, -5, 6);
  const degree = rng.int(2, 4);
  const b = rng.int(-6, 6);
  const x = rng.int(-3, 4);
  const expr = polyString([
    { coeff: a, exp: degree },
    { coeff: b, exp: 1 },
  ]);
  const slope = a * degree * x ** (degree - 1) + b;
  const f = (t: number) => a * t ** degree + b * t;
  const y = f(x);
  const tangent = (t: number) => y + slope * (t - x);
  return buildProblem({
    tierId: "calculus",
    prompt: `Let f(x) = ${expr}. What is f'(${x})?`,
    answer: slope,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [a, degree, b, x],
    visual: {
      kind: "tangent",
      curve: sample(f, x - 3, x + 3),
      tangent: sample(tangent, x - 2, x + 2),
      at: { x, y },
      caption: "curve and tangent",
    },
  });
}

function integral(rng: Rng): Problem {
  const degree = rng.int(0, 3);
  const a = (degree + 1) * nonzero(rng, -4, 4);
  const start = rng.int(0, 3);
  const end = start + rng.int(1, 4);
  const expr = polyString([{ coeff: a, exp: degree }]);
  const coeff = a / (degree + 1);
  const raw = coeff * (end ** (degree + 1) - start ** (degree + 1));
  const value = Math.round(raw);
  if (Math.abs(raw - value) > 1e-6) throw new Error("integral was not an integer");
  const f = (t: number) => a * t ** degree;
  return buildProblem({
    tierId: "calculus",
    prompt: `Evaluate the definite integral from ${start} to ${end} of ${expr} dx.`,
    answer: value,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [a, degree, start, end],
    visual: {
      kind: "plot",
      points: sample(f, start, end),
      marks: [
        { x: start, y: f(start) },
        { x: end, y: f(end) },
      ],
      caption: `∫ ${expr} dx`,
    },
  });
}

function limit(rng: Rng): Problem {
  const a = rng.int(-6, 8);
  const numerator = a * a === 0 ? "x²" : `x² - ${a * a}`;
  const denominator = a === 0 ? "x" : a > 0 ? `x - ${a}` : `x + ${-a}`;
  return buildProblem({
    tierId: "calculus",
    prompt: `Compute the limit as x approaches ${a} of (${numerator}) / (${denominator}).`,
    answer: 2 * a,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [a],
    visual: {
      kind: "plot",
      points: sample((x) => x + a, a - 4, a + 4),
      marks: [{ x: a, y: 2 * a, label: "limit" }],
      caption: "the simplified line",
    },
  });
}

export function makeCalculus(rng: Rng): Problem {
  return rng.pick([derivative, integral, limit])(rng);
}
