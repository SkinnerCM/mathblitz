import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_FRAC, HINT_INT, answerHidden, buildProblem, curveWithoutAnswers, exprTex, hideAnswer, nonzero, polyString, sample } from "./format";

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
  const prompt = `Let f(x) = ${expr}. What is f'(${x})?`;
  const answers = [slope];
  return buildProblem({
    tierId: "calculus",
    prompt,
    answer: slope,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [a, degree, b, x],
    tex: `f(x) = ${exprTex(expr)}\nf'(${x}) = ?`,
    visual: {
      kind: "tangent",
      curve: curveWithoutAnswers(sample(f, x - 3, x + 3), prompt, answers),
      tangent: curveWithoutAnswers(sample(tangent, x - 2, x + 2), prompt, answers),
      at: answerHidden(prompt, answers, y) ? { x } : { x, y },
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
  const prompt = `Evaluate the definite integral from ${start} to ${end} of ${expr} dx.`;
  const answers = [value];
  return buildProblem({
    tierId: "calculus",
    prompt,
    answer: value,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [a, degree, start, end],
    tex: `\\int_{${start}}^{${end}} ${exprTex(expr)} \\, dx = ?`,
    visual: {
      kind: "plot",
      points: curveWithoutAnswers(sample(f, start - 1, end + 1), prompt, answers),
      area: { from: start, to: end },
      caption: "integrand",
    },
  });
}

function limit(rng: Rng): Problem {
  const a = rng.int(-6, 8);
  const numerator = a * a === 0 ? "x²" : `x² - ${a * a}`;
  const denominator = a === 0 ? "x" : a > 0 ? `x - ${a}` : `x + ${-a}`;
  const answer = 2 * a;
  const prompt = `Compute the limit as x approaches ${a} of (${numerator}) / (${denominator}).`;
  return buildProblem({
    tierId: "calculus",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [a],
    tex: `\\lim_{x \\to ${a}} \\frac{${exprTex(numerator)}}{${exprTex(denominator)}} = ?`,
    visual: {
      kind: "plot",
      points: curveWithoutAnswers(sample((x) => x + a, a - 4, a + 4), prompt, [answer]),
      pins: [{ x: a, label: "?" }],
      caption: "limit",
    },
  });
}

function linearFactor(slope: number, intercept: number): string {
  const head = slope === 1 ? "x" : slope === -1 ? "-x" : `${slope}x`;
  if (intercept === 0) return head;
  if (intercept > 0) return `${head} + ${intercept}`;
  return `${head} - ${-intercept}`;
}

function limitInfinity(rng: Rng): Problem {
  const denominator = nonzero(rng, -4, 4);
  const answer = nonzero(rng, -5, 5);
  const numerator = denominator * answer;
  const numRest = rng.int(-6, 6);
  const denRest = rng.int(-6, 6);
  const top = linearFactor(numerator, numRest);
  const bottom = linearFactor(denominator, denRest);
  const prompt = `What is the limit as x approaches infinity of (${top}) / (${bottom})?`;
  const f = (x: number) => (numerator * x + numRest) / (denominator * x + denRest);
  return buildProblem({
    tierId: "calculus",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [numerator, numRest, denominator, denRest],
    tex: `\\lim_{x \\to \\infty} \\frac{${top}}{${bottom}} = ?`,
    visual: {
      kind: "plot",
      points: curveWithoutAnswers(sample(f, 8, 14), prompt, [answer]),
      caption: "limit at infinity",
    },
  });
}

function specialSin(rng: Rng): Problem {
  const k = nonzero(rng, -5, 5);
  const prompt = `What is the limit as x approaches 0 of sin(${k}x) / x?`;
  const f = (x: number) => Math.sin(k * x) / x;
  return buildProblem({
    tierId: "calculus",
    prompt,
    answer: k,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [k],
    tex: `\\lim_{x \\to 0} \\frac{\\sin(${k}x)}{x} = ?`,
    visual: {
      kind: "plot",
      points: curveWithoutAnswers(sample(f, 0.35, 2.2), prompt, [k]),
      caption: "special limit",
    },
  });
}

function specialExp(rng: Rng): Problem {
  const k = nonzero(rng, -4, 4);
  const prompt = `What is the limit as x approaches 0 of (e^{${k}x} - 1) / x?`;
  const f = (x: number) => (Math.exp(k * x) - 1) / x;
  return buildProblem({
    tierId: "calculus",
    prompt,
    answer: k,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [k],
    tex: `\\lim_{x \\to 0} \\frac{e^{${k}x} - 1}{x} = ?`,
    visual: {
      kind: "plot",
      points: curveWithoutAnswers(sample(f, 0.25, 1.4), prompt, [k]),
      caption: "special limit",
    },
  });
}

function productRule(rng: Rng): Problem {
  const a = nonzero(rng, -3, 3);
  const b = rng.int(-4, 4);
  const c = nonzero(rng, -3, 3);
  const d = rng.int(-4, 4);
  const x = rng.int(-2, 3);
  const left = linearFactor(a, b);
  const right = linearFactor(c, d);
  const slope = a * (c * x + d) + c * (a * x + b);
  const f = (t: number) => (a * t + b) * (c * t + d);
  const y = f(x);
  const tangent = (t: number) => y + slope * (t - x);
  const prompt = `Let f(x) = (${left})(${right}). What is f'(${x})?`;
  const answers = [slope];
  return buildProblem({
    tierId: "calculus",
    prompt,
    answer: slope,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [a, b, c, d, x],
    tex: `f(x) = (${left})(${right})\nf'(${x}) = ?`,
    visual: {
      kind: "tangent",
      curve: curveWithoutAnswers(sample(f, x - 2, x + 2), prompt, answers),
      tangent: curveWithoutAnswers(sample(tangent, x - 1.5, x + 1.5), prompt, answers),
      at: answerHidden(prompt, answers, y) ? { x } : { x, y },
      caption: "product rule",
    },
  });
}

function chainRule(rng: Rng): Problem {
  const a = nonzero(rng, -3, 3);
  const b = rng.int(-2, 2);
  const power = rng.int(2, 3);
  const x = rng.int(-2, 2);
  const inside = a * x + b;
  const slope = power * inside ** (power - 1) * a;
  const core = linearFactor(a, b);
  const f = (t: number) => (a * t + b) ** power;
  const y = f(x);
  const tangent = (t: number) => y + slope * (t - x);
  const prompt = `Let f(x) = (${core})^${power}. What is f'(${x})?`;
  const answers = [slope];
  return buildProblem({
    tierId: "calculus",
    prompt,
    answer: slope,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [a, b, power, x],
    tex: `f(x) = (${core})^{${power}}\nf'(${x}) = ?`,
    visual: {
      kind: "tangent",
      curve: curveWithoutAnswers(sample(f, x - 1.5, x + 1.5), prompt, answers),
      tangent: curveWithoutAnswers(sample(tangent, x - 1, x + 1), prompt, answers),
      at: answerHidden(prompt, answers, y) ? { x } : { x, y },
      caption: "chain rule",
    },
  });
}

function implicitSlope(rng: Rng): Problem {
  const x = nonzero(rng, -4, 4);
  const slopeFactor = nonzero(rng, -4, 4);
  const y = slopeFactor * x;
  const product = x * y;
  const answer = -slopeFactor;
  const prompt = `The curve xy = ${product}. What is dy/dx at (${x}, ${y})?`;
  const lo = x > 0 ? 0.6 : x - 3;
  const hi = x > 0 ? x + 3 : -0.6;
  const points = curveWithoutAnswers(sample((t) => product / t, lo, hi), prompt, [answer]);
  return buildProblem({
    tierId: "calculus",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [x, y],
    tex: `xy = ${product}\n\\left.\\frac{dy}{dx}\\right|_{(${x}, ${y})} = ?`,
    visual: { kind: "plot", points, caption: "implicit curve" },
  });
}

function uSub(rng: Rng): Problem {
  const upper = rng.pick([2, 4]);
  const shift = rng.int(1, 4);
  const answer = (upper * upper * (upper * upper + 2 * shift)) / 2;
  const prompt = `Evaluate the definite integral from 0 to ${upper} of 2x (x^2 + ${shift}) dx.`;
  const f = (t: number) => 2 * t * (t * t + shift);
  return buildProblem({
    tierId: "calculus",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [upper, shift],
    tex: `\\int_{0}^{${upper}} 2x (x^{2} + ${shift}) \\, dx = ?`,
    visual: {
      kind: "plot",
      points: curveWithoutAnswers(sample(f, -1, upper + 1), prompt, [answer]),
      area: { from: 0, to: upper },
      caption: "integrand",
    },
  });
}

function geometricSeries(rng: Rng): Problem {
  const denominator = rng.pick([2, 3, 4]);
  const copies = rng.int(1, 4);
  const first = copies * (denominator - 1);
  const answer = copies * denominator;
  const prompt = `What is the sum from n = 0 to infinity of ${first} (1/${denominator})^n?`;
  const partials = [1, 2, 3, 4].map((n) => ({
    x: hideAnswer(n, prompt, [answer]),
    y: hideAnswer(first * (1 - (1 / denominator) ** (n + 1)) / (1 - 1 / denominator), prompt, [answer]),
  }));
  return buildProblem({
    tierId: "calculus",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [first, denominator],
    tex: `\\sum_{n=0}^{\\infty} ${first} \\left(\\frac{1}{${denominator}}\\right)^{n} = ?`,
    visual: { kind: "plot", points: partials, caption: "geometric series" },
  });
}

function telescoping(rng: Rng): Problem {
  const n = rng.int(2, 8);
  const answer = n / (n + 1);
  const prompt = `What is the sum from k = 1 to ${n} of (1/k - 1/(k + 1))?`;
  const partials = [{ x: 0, y: 0 }];
  for (let k = 1; k < n; k += 1) partials.push({ x: k, y: hideAnswer(k / (k + 1), prompt, [answer]) });
  return buildProblem({
    tierId: "calculus",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_FRAC,
    given: [n],
    tex: `\\sum_{k=1}^{${n}} \\left(\\frac{1}{k} - \\frac{1}{k+1}\\right) = ?`,
    visual: { kind: "plot", points: partials, caption: "telescoping sum" },
  });
}

function convergence(rng: Rng): Problem {
  const kind = rng.pick(["p", "geo"] as const);
  let correct = "converges";
  let formula = "";
  let tex = "";
  if (kind === "p") {
    const power = rng.pick([1, 2, 3]);
    correct = power > 1 ? "converges" : "diverges";
    formula = power === 1 ? "1/n" : `1/n^${power}`;
    tex = power === 1
      ? `\\sum_{n=1}^{\\infty} \\frac{1}{n}`
      : `\\sum_{n=1}^{\\infty} \\frac{1}{n^{${power}}}`;
  } else {
    const ratio = rng.pick([2, 3, 1]);
    const fractional = ratio === 1;
    correct = fractional ? "converges" : "diverges";
    formula = fractional ? "(1/2)^n" : `${ratio}^n`;
    tex = fractional
      ? `\\sum_{n=0}^{\\infty} \\left(\\frac{1}{2}\\right)^{n}`
      : `\\sum_{n=0}^{\\infty} ${ratio}^{n}`;
  }
  const prompt = `Does the series of ${formula} converge or diverge?`;
  return buildProblem({
    tierId: "calculus",
    prompt,
    answer: [],
    tolerance: 0,
    formatHint: "Enter converges (C) or diverges (D).",
    choice: {
      correct,
      options: [
        { token: "converges", label: "converges", aliases: ["converge"], letter: "C" },
        { token: "diverges", label: "diverges", aliases: ["diverge"], letter: "D" },
      ],
    },
    tex: `${tex}\n{\\small \\text{converges (C)} \\quad \\text{or} \\quad \\text{diverges (D)}?}`,
    visual: {
      kind: "plot",
      points: [1, 2, 3, 4, 5].map((n) => ({ x: n, y: kind === "p" ? 1 / n : 1 / (n + 1) })),
      caption: "series terms",
    },
  });
}

function ratioLimit(rng: Rng): Problem {
  const k = rng.pick([2, 3, 4, 5]);
  const answer = 1 / k;
  const prompt = `For a_n = n / ${k}^n, what is the limit of |a_(n+1) / a_n| as n approaches infinity?`;
  return buildProblem({
    tierId: "calculus",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_FRAC,
    given: [k],
    tex: `a_n = \\frac{n}{${k}^{n}}\n\\lim_{n \\to \\infty} \\left|\\frac{a_{n+1}}{a_n}\\right| = ?`,
    visual: {
      kind: "plot",
      points: [2, 3, 4, 5, 6].map((n) => ({ x: n, y: hideAnswer((n + 1) / n / k, prompt, [answer]) })),
      caption: "ratio test",
    },
  });
}

function radius(rng: Rng): Problem {
  const k = rng.int(2, 8);
  const prompt = `What is the radius of convergence of the series of (x/${k})^n?`;
  return buildProblem({
    tierId: "calculus",
    prompt,
    answer: k,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [k],
    tex: `\\sum_{n=0}^{\\infty} \\left(\\frac{x}{${k}}\\right)^{n}\nR = ?`,
    visual: {
      kind: "plot",
      points: curveWithoutAnswers(sample((x) => x / k, -k + 1, k - 1), prompt, [k]),
      caption: "power series",
    },
  });
}

function taylorCoeff(rng: Rng): Problem {
  const coefficient = rng.int(1, 3);
  const power = rng.pick([2, 3]);
  const factorial = power === 2 ? 2 : 6;
  const answer = coefficient ** power / factorial;
  const prompt = `What is the coefficient of x^${power} in the Taylor series for e^{${coefficient}x}?`;
  return buildProblem({
    tierId: "calculus",
    prompt,
    answer,
    tolerance: 0,
    formatHint: Number.isInteger(answer) ? HINT_INT : HINT_FRAC,
    given: [coefficient, power],
    tex: `[x^{${power}}] e^{${coefficient}x} = ?`,
    visual: {
      kind: "plot",
      points: curveWithoutAnswers(sample((x) => Math.exp(coefficient * x), -0.6, 0.6), prompt, [answer]),
      caption: "Taylor coefficient",
    },
  });
}

export function makeCalculus(rng: Rng): Problem {
  return rng.pick([
    derivative,
    integral,
    limit,
    limitInfinity,
    specialSin,
    specialExp,
    productRule,
    chainRule,
    implicitSlope,
    uSub,
    geometricSeries,
    telescoping,
    convergence,
    ratioLimit,
    radius,
    taylorCoeff,
  ])(rng);
}
