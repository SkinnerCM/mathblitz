import type { Rng } from "../rng";
import type { ChoiceSpec, Problem } from "../types";
import { HINT_FRAC, HINT_INT, HINT_INTS, answerHidden, buildProblem, curveWithoutAnswers, exprTex, hideAnswer, nonzero, polyString, sample } from "./format";
import { makeEpsilonDelta } from "./epsilonDelta";
import { makeFundamentalTheorem } from "./ftc";
import { makeIntegralTechniques } from "./integralTechniques";
import { makeIntegrationByParts } from "./integrationByParts";
import { bandFor, card, yesNo } from "./support";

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

const BREAK_KIND: ChoiceSpec = {
  correct: "removable",
  options: [
    { token: "removable", label: "removable", letter: "r" },
    { token: "jump", label: "jump", letter: "j" },
    { token: "infinite", label: "infinite", letter: "i" },
  ],
};

function linearPlain(slope: number, intercept: number): string {
  if (slope === 0) return String(intercept);
  const magnitude = Math.abs(slope);
  const body = magnitude === 1 ? "x" : `${magnitude}x`;
  const head = slope < 0 ? `-${body}` : body;
  if (intercept === 0) return head;
  return intercept > 0 ? `${head} + ${intercept}` : `${head} - ${-intercept}`;
}

function quadraticPlain(a: number, b: number, c: number): string {
  const magnitude = Math.abs(a);
  const head = magnitude === 1 ? (a < 0 ? "-x²" : "x²") : `${a < 0 ? "-" : ""}${magnitude}x²`;
  let text = head;
  if (b !== 0) {
    const mag = Math.abs(b);
    const core = mag === 1 ? "x" : `${mag}x`;
    text += b > 0 ? ` + ${core}` : ` - ${core}`;
  }
  if (c !== 0) text += c > 0 ? ` + ${c}` : ` - ${-c}`;
  return text;
}

function quadraticTex(a: number, b: number, c: number): string {
  return quadraticPlain(a, b, c).replaceAll("x²", "x^{2}");
}

function absolutePlain(h: number, k: number): string {
  const core = h === 0 ? "|x|" : h > 0 ? `|x - ${h}|` : `|x + ${-h}|`;
  if (k === 0) return core;
  return k > 0 ? `${core} + ${k}` : `${core} - ${-k}`;
}

function polePlain(c: number, power: number): string {
  const core = c === 0 ? "x" : c > 0 ? `(x - ${c})` : `(x + ${-c})`;
  return power === 1 ? `1/${core}` : `1/${core}²`;
}

function poleTex(c: number, power: number): string {
  const core = c === 0 ? "x" : c > 0 ? `(x - ${c})` : `(x + ${-c})`;
  return power === 1 ? `\\frac{1}{${core}}` : `\\frac{1}{${core}^{2}}`;
}

type Piece = {
  c: number;
  slopeLeft: number;
  interceptLeft: number;
  slopeRight: number;
  interceptRight: number;
  left: string;
  right: string;
  value: number;
};

function pieceAt(rng: Rng, kind: "continuous" | "jump" | "removable"): Piece {
  const c = rng.int(-3, 4);
  const slopeLeft = rng.int(-3, 3);
  const slopeRight = rng.int(-3, 3);
  const interceptLeft = rng.int(-4, 4);
  const leftHeight = slopeLeft * c + interceptLeft;
  const gap = kind === "continuous" ? 0 : nonzero(rng, -4, 4);
  const rightHeight = kind === "removable" ? leftHeight : leftHeight + gap;
  const value = kind === "jump" ? (rng.int(0, 1) === 1 ? leftHeight : rightHeight) : leftHeight + gap;
  const interceptRight = rightHeight - slopeRight * c;
  return {
    c,
    slopeLeft,
    interceptLeft,
    slopeRight,
    interceptRight,
    left: linearPlain(slopeLeft, interceptLeft),
    right: linearPlain(slopeRight, interceptRight),
    value,
  };
}

function pieceLines(piece: Piece): string[] {
  return [
    `f(x) = ${piece.left} when x < ${piece.c}`,
    `f(${piece.c}) = ${piece.value}`,
    `f(x) = ${piece.right} when x > ${piece.c}`,
  ];
}

function pieceTex(piece: Piece, question: string): string {
  return [
    `f(x) = ${piece.left} \\quad (x < ${piece.c})`,
    `f(${piece.c}) = ${piece.value}`,
    `f(x) = ${piece.right} \\quad (x > ${piece.c})`,
    question,
  ].join("\n");
}

function pieceNumbers(piece: Piece): number[] {
  return [piece.c, piece.slopeLeft, piece.interceptLeft, piece.slopeRight, piece.interceptRight, piece.value];
}

function continuityChoice(prompt: string, tex: string, choice: ChoiceSpec, hint: string, given: number[], lines: string[]): Problem {
  return buildProblem({
    tierId: "calculus",
    prompt,
    answer: [],
    tolerance: 0,
    formatHint: hint,
    choice,
    given,
    tex,
    visual: card("continuity", lines),
  });
}

function continuityWhere(prompt: string, tex: string, answer: number, given: number[], lines: string[]): Problem {
  return buildProblem({
    tierId: "calculus",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given,
    tex,
    visual: card("continuity", lines),
  });
}

function obviousContinuity(rng: Rng): Problem {
  const point = rng.int(-4, 5);
  if (rng.int(0, 1) === 0) {
    const a = nonzero(rng, -3, 3);
    const b = rng.int(-4, 4);
    const c = rng.int(-4, 4);
    const plain = quadraticPlain(a, b, c);
    return continuityChoice(
      `Continuity. Let f(x) = ${plain}. Is f continuous at x = ${point}?`,
      `f(x) = ${quadraticTex(a, b, c)}\n\\text{continuous at } x = ${point}?`,
      yesNo("yes"),
      "Enter yes (y) or no (n).",
      [0, 0, a, b, c, point],
      [`f(x) = ${plain}`],
    );
  }
  const h = rng.int(-3, 3);
  const k = rng.int(-3, 3);
  const plain = absolutePlain(h, k);
  return continuityChoice(
    `Continuity. Let f(x) = ${plain}. Is f continuous at x = ${point}?`,
    `f(x) = ${plain}\n\\text{continuous at } x = ${point}?`,
    yesNo("yes"),
    "Enter yes (y) or no (n).",
    [0, 1, h, k, point],
    [`f(x) = ${plain}`],
  );
}

function piecewiseContinuity(rng: Rng): Problem {
  const kind = rng.pick(["continuous", "jump", "removable"] as const);
  const piece = pieceAt(rng, kind);
  return continuityChoice(
    `Continuity. ${pieceLines(piece).join(". ")}. Is f continuous at x = ${piece.c}?`,
    pieceTex(piece, `\\text{continuous at } x = ${piece.c}?`),
    yesNo(kind === "continuous" ? "yes" : "no"),
    "Enter yes (y) or no (n).",
    [1, ...pieceNumbers(piece), 0],
    pieceLines(piece),
  );
}

function lateContinuity(rng: Rng): Problem {
  const branch = rng.int(0, 2);
  if (branch === 2) return infiniteContinuity(rng);
  const kind = rng.pick(["jump", "removable"] as const);
  const piece = pieceAt(rng, kind);
  if (branch === 0) {
    return continuityChoice(
      `Continuity. ${pieceLines(piece).join(". ")}. What kind of discontinuity does f have at x = ${piece.c}?`,
      pieceTex(piece, `\\text{type at } x = ${piece.c}?`),
      { ...BREAK_KIND, correct: kind },
      "Enter removable (r), jump (j), or infinite (i).",
      [1, ...pieceNumbers(piece), 1],
      pieceLines(piece),
    );
  }
  return continuityWhere(
    `Continuity. ${pieceLines(piece).join(". ")}. At which x-value is f discontinuous?`,
    pieceTex(piece, "\\text{discontinuity at } x = ?"),
    piece.c,
    [1, ...pieceNumbers(piece), 2],
    pieceLines(piece),
  );
}

function infiniteContinuity(rng: Rng): Problem {
  const c = rng.int(-4, 4);
  const power = rng.pick([1, 2]);
  const plain = polePlain(c, power);
  const texFn = poleTex(c, power);
  const ask = rng.int(0, 2);
  const lines = [`f(x) = ${plain}`];
  if (ask === 1) {
    return continuityChoice(
      `Continuity. Let f(x) = ${plain}. What kind of discontinuity does f have at x = ${c}?`,
      `f(x) = ${texFn}\n\\text{type at } x = ${c}?`,
      { ...BREAK_KIND, correct: "infinite" },
      "Enter removable (r), jump (j), or infinite (i).",
      [2, c, power, 1, c],
      lines,
    );
  }
  if (ask === 2) {
    return continuityWhere(
      `Continuity. Let f(x) = ${plain}. At which x-value is f discontinuous?`,
      `f(x) = ${texFn}\n\\text{discontinuity at } x = ?`,
      c,
      [2, c, power, 2, c],
      lines,
    );
  }
  const elsewhere = c + nonzero(rng, -3, 3);
  const at = rng.int(0, 1) === 1 ? c : elsewhere;
  return continuityChoice(
    `Continuity. Let f(x) = ${plain}. Is f continuous at x = ${at}?`,
    `f(x) = ${texFn}\n\\text{continuous at } x = ${at}?`,
    yesNo(at === c ? "no" : "yes"),
    "Enter yes (y) or no (n).",
    [2, c, power, 0, at],
    lines,
  );
}

const PARITY: ChoiceSpec = {
  correct: "even",
  options: [
    { token: "even", label: "even", letter: "e" },
    { token: "odd", label: "odd", letter: "o" },
    { token: "neither", label: "neither", letter: "n" },
  ],
};

type Parity = "even" | "odd" | "neither";

function parityName(even: boolean): Parity {
  return even ? "even" : "odd";
}

function combineParity(left: Parity, right: Parity): Parity {
  return left === right ? left : "neither";
}

function exponentParity(power: number): Parity {
  return parityName(power % 2 === 0);
}

function monomialText(coeff: number, power: number, tex: boolean): string {
  if (power === 0) return String(coeff);
  const shown = tex ? (power === 1 ? "x" : `x^{${power}}`) : power === 1 ? "x" : power === 2 ? "x²" : power === 3 ? "x³" : `x^${power}`;
  const magnitude = Math.abs(coeff);
  const body = magnitude === 1 ? shown : `${magnitude}${shown}`;
  return coeff < 0 ? `-${body}` : body;
}

function joinTerms(first: string, secondCoeff: number, second: string): string {
  return secondCoeff < 0 ? `${first} - ${second}` : `${first} + ${second}`;
}

function symmetryProblem(plain: string, texBody: string, correct: Parity, given: number[]): Problem {
  return buildProblem({
    tierId: "calculus",
    prompt: `Symmetry. Is f(x) = ${plain} even, odd, or neither?`,
    answer: [],
    tolerance: 0,
    formatHint: "Enter even (e), odd (o), or neither (n).",
    choice: { ...PARITY, correct },
    given,
    tex: `f(x) = ${texBody}\n\\text{even, odd, or neither?}`,
    visual: card("symmetry", [`f(x) = ${plain}`]),
  });
}

function earlySymmetry(rng: Rng): Problem {
  const target = rng.int(0, 2);
  if (target === 2) {
    const evenPower = rng.pick([0, 2, 4]);
    const oddPower = rng.pick([1, 3, 5]);
    const high = Math.max(evenPower, oddPower);
    const low = Math.min(evenPower, oddPower);
    const leading = nonzero(rng, -3, 3);
    const trailing = nonzero(rng, -3, 3);
    const plain = joinTerms(monomialText(leading, high, false), trailing, monomialText(Math.abs(trailing), low, false));
    const tex = joinTerms(monomialText(leading, high, true), trailing, monomialText(Math.abs(trailing), low, true));
    return symmetryProblem(plain, tex, "neither", [3, 1, leading, high, trailing, low]);
  }
  const power = target === 0 ? rng.pick([0, 2, 4]) : rng.pick([1, 3, 5]);
  const coeff = nonzero(rng, -4, 4);
  return symmetryProblem(
    monomialText(coeff, power, false),
    monomialText(coeff, power, true),
    target === 0 ? "even" : "odd",
    [3, 0, coeff, power],
  );
}

function midSymmetry(rng: Rng): Problem {
  const constant = rng.int(1, 5);
  const target = rng.int(0, 2);
  const denom = `x² + ${constant}`;
  const denomTex = `x^{2} + ${constant}`;
  if (target === 2) {
    const evenPower = rng.pick([0, 2, 4]);
    const oddPower = rng.pick([1, 3]);
    const high = Math.max(evenPower, oddPower);
    const low = Math.min(evenPower, oddPower);
    const leading = nonzero(rng, -3, 3);
    const trailing = nonzero(rng, -3, 3);
    const num = joinTerms(monomialText(leading, high, false), trailing, monomialText(Math.abs(trailing), low, false));
    const numTex = joinTerms(monomialText(leading, high, true), trailing, monomialText(Math.abs(trailing), low, true));
    return symmetryProblem(`(${num}) / (${denom})`, `\\frac{${numTex}}{${denomTex}}`, "neither", [3, 2, 1, leading, high, trailing, low, constant]);
  }
  const power = target === 0 ? rng.pick([0, 2, 4]) : rng.pick([1, 3, 5]);
  const coeff = nonzero(rng, -3, 3);
  return symmetryProblem(
    `(${monomialText(coeff, power, false)}) / (${denom})`,
    `\\frac{${monomialText(coeff, power, true)}}{${denomTex}}`,
    target === 0 ? "even" : "odd",
    [3, 2, 0, coeff, power, 0, 0, constant],
  );
}

function trigPiece(coeff: number, name: "sin" | "cos", tex: boolean): string {
  const fn = tex ? `\\${name} x` : `${name} x`;
  const magnitude = Math.abs(coeff);
  const body = magnitude === 1 ? fn : `${magnitude}${fn}`;
  return coeff < 0 ? `-${body}` : body;
}

function lateSymmetry(rng: Rng): Problem {
  const target = rng.int(0, 2);
  const form = rng.int(0, 2);
  if (form === 0) {
    const sine = target === 0 ? 0 : nonzero(rng, -3, 3);
    const cosine = target === 1 ? 0 : nonzero(rng, -3, 3);
    const correct: Parity = sine !== 0 && cosine !== 0 ? "neither" : sine !== 0 ? "odd" : "even";
    const plain = sine === 0 ? trigPiece(cosine, "cos", false) : cosine === 0 ? trigPiece(sine, "sin", false) : joinTerms(trigPiece(sine, "sin", false), cosine, trigPiece(Math.abs(cosine), "cos", false));
    const tex = sine === 0 ? trigPiece(cosine, "cos", true) : cosine === 0 ? trigPiece(sine, "sin", true) : joinTerms(trigPiece(sine, "sin", true), cosine, trigPiece(Math.abs(cosine), "cos", true));
    return symmetryProblem(plain, tex, correct, [3, 3, sine, cosine]);
  }
  if (form === 1) {
    const sine = rng.int(0, 1) === 0;
    const power = target === 2 ? rng.pick([1, 3]) : target === 0 ? rng.pick([1, 3]) : rng.pick([2, 4]);
    // Product parity: same factor parities give even, different give odd. Neither is not a product of these.
    const trigParity = sine ? "odd" : "even";
    const powerParity = exponentParity(power);
    const correct: Parity = trigParity === powerParity ? "even" : "odd";
    const factor = sine ? "sin" : "cos";
    const plainPower = power === 1 ? "x" : power === 2 ? "x²" : power === 3 ? "x³" : `x^${power}`;
    const texPower = power === 1 ? "x" : `x^{${power}}`;
    return symmetryProblem(
      `${plainPower} ${factor} x`,
      `${texPower}\\${factor} x`,
      correct,
      [3, 4, power, sine ? 0 : 1],
    );
  }
  const sine = target === 0 ? false : rng.int(0, 1) === 0;
  const power = sine
    ? target === 1 ? rng.pick([1, 3, 5]) : rng.pick([0, 2, 4])
    : target === 0 ? rng.pick([0, 2, 4]) : rng.pick([1, 3, 5]);
  const trigParity = sine ? "odd" : "even";
  const correct = combineParity(trigParity, exponentParity(power));
  const plainPower = monomialText(1, power, false);
  const texPower = monomialText(1, power, true);
  const plain = joinTerms(trigPiece(1, sine ? "sin" : "cos", false), 1, plainPower);
  const tex = joinTerms(trigPiece(1, sine ? "sin" : "cos", true), 1, texPower);
  return symmetryProblem(plain, tex, correct, [3, 5, sine ? 0 : 1, power]);
}

const RIGHT_TRIANGLES: readonly (readonly [number, number, number])[] = [
  [3, 4, 5],
  [5, 12, 13],
  [6, 8, 10],
  [8, 15, 17],
  [7, 24, 25],
  [9, 12, 15],
  [9, 40, 41],
  [20, 21, 29],
  [12, 16, 20],
  [12, 35, 37],
];

function rightOptions(along: number, across: number, hypotenuse: number, toward: boolean): [number, number, number][] {
  const found: [number, number, number][] = [];
  for (let east = -8; east <= 8; east += 1) {
    if (east === 0) continue;
    for (let north = -8; north <= 8; north += 1) {
      if (north === 0) continue;
      if (!toward && (east < 0 || north < 0)) continue;
      if (toward && east > 0 && north > 0) continue;
      const numerator = along * east + across * north;
      if (numerator !== 0 && numerator % hypotenuse === 0) found.push([east, north, numerator / hypotenuse]);
    }
  }
  return found;
}

function pickRight(rng: Rng, toward: boolean): { along: number; across: number; east: number; north: number; rate: number } {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    let [along, across, hypotenuse] = rng.pick(RIGHT_TRIANGLES);
    if (rng.int(0, 1) === 1) [along, across] = [across, along];
    const wantDrop = toward && rng.int(0, 1) === 1;
    const options = rightOptions(along, across, hypotenuse, toward).filter(([, , rate]) => (wantDrop ? rate < 0 : rate > 0));
    if (options.length === 0) continue;
    const [east, north, rate] = rng.pick(options);
    return { along, across, east, north, rate };
  }
  return toward
    ? { along: 3, across: 4, east: 2, north: -4, rate: -2 }
    : { along: 3, across: 4, east: 2, north: 1, rate: 2 };
}

function angledOptions(degrees: 60 | 120): { along: number; across: number; east: number; north: number; rate: number }[] {
  const found: { along: number; across: number; east: number; north: number; rate: number }[] = [];
  for (let along = 2; along <= 12; along += 1) {
    for (let across = along; across <= 12; across += 1) {
      const square = degrees === 60
        ? along * along + across * across - along * across
        : along * along + across * across + along * across;
      const distance = Math.round(Math.sqrt(square));
      if (distance * distance !== square) continue;
      for (let east = -6; east <= 6; east += 1) {
        if (east === 0) continue;
        for (let north = -6; north <= 6; north += 1) {
          if (north === 0) continue;
          const twice = degrees === 60
            ? east * (2 * along - across) + north * (2 * across - along)
            : east * (2 * along + across) + north * (2 * across + along);
          if (twice % 2 !== 0) continue;
          const numerator = twice / 2;
          if (numerator === 0 || numerator % distance !== 0) continue;
          found.push({ along, across, east, north, rate: numerator / distance });
        }
      }
    }
  }
  return found;
}

const ANGLE_60 = angledOptions(60);
const ANGLE_120 = angledOptions(120);

function pace(speed: number): string {
  const magnitude = Math.abs(speed);
  return `${magnitude} ${magnitude === 1 ? "mile" : "miles"} per hour`;
}

function miles(distance: number): string {
  return `${distance} ${distance === 1 ? "mile" : "miles"}`;
}

function rateProblem(
  prompt: string,
  tex: string,
  lines: string[],
  rate: number,
  given: number[],
): Problem {
  return buildProblem({
    tierId: "calculus",
    prompt,
    answer: rate,
    tolerance: 0,
    formatHint: HINT_INT,
    given,
    tex,
    visual: card("related rates", lines),
  });
}

function trainRate(spec: { along: number; across: number; east: number; north: number; rate: number }): Problem {
  const eastWord = spec.east > 0 ? "east" : "west";
  const northWord = spec.north > 0 ? "north" : "south";
  const lines = [
    `east train: ${miles(spec.along)} east, moving ${eastWord} at ${pace(spec.east)}`,
    `north train: ${miles(spec.across)} north, moving ${northWord} at ${pace(spec.north)}`,
  ];
  return rateProblem(
    `Related rates. An eastbound track and a northbound track meet at a station. One train is ${miles(spec.along)} east of the station, moving ${eastWord} at ${pace(spec.east)}. The other is ${miles(spec.across)} north of the station, moving ${northWord} at ${pace(spec.north)}. How fast is the distance between them changing, in miles per hour? Use a negative number if it is decreasing.`,
    `p = ${spec.along},\\ u = ${spec.east},\\ q = ${spec.across},\\ v = ${spec.north},\\ \\theta = 90^{\\circ}\n\\frac{ds}{dt} = ?`,
    lines,
    spec.rate,
    [4, 90, spec.along, spec.across, spec.east, spec.north],
  );
}

function earlyRates(rng: Rng): Problem {
  return trainRate(pickRight(rng, false));
}

function midRates(rng: Rng): Problem {
  return trainRate(pickRight(rng, true));
}

function lateRates(rng: Rng): Problem {
  const degrees = rng.int(0, 1) === 0 ? 60 : 120;
  const pool = degrees === 60 ? ANGLE_60 : ANGLE_120;
  const spec = rng.pick(pool);
  const alongWay = spec.east > 0 ? "away from the buoy" : "back toward the buoy";
  const acrossWay = spec.north > 0 ? "away from the buoy" : "back toward the buoy";
  const lines = [
    `courses differ by ${degrees} degrees`,
    `ship A: ${miles(spec.along)} out, ${pace(spec.east)} ${alongWay}`,
    `ship B: ${miles(spec.across)} out, ${pace(spec.north)} ${acrossWay}`,
  ];
  return rateProblem(
    `Related rates. Two ships leave a buoy on straight courses ${degrees} degrees apart. One is ${miles(spec.along)} from the buoy and sailing ${alongWay} at ${pace(spec.east)}. The other is ${miles(spec.across)} from the buoy and sailing ${acrossWay} at ${pace(spec.north)}. How fast is the distance between them changing, in miles per hour? Use a negative number if it is decreasing.`,
    `p = ${spec.along},\\ u = ${spec.east},\\ q = ${spec.across},\\ v = ${spec.north},\\ \\theta = ${degrees}^{\\circ}\n\\frac{ds}{dt} = ?`,
    lines,
    spec.rate,
    [4, degrees, spec.along, spec.across, spec.east, spec.north],
  );
}

function scenarioProblem(
  prompt: string,
  tex: string,
  lines: string[],
  answer: number | number[],
  given: number[],
  caption: string,
): Problem {
  return buildProblem({
    tierId: "calculus",
    prompt,
    answer,
    tolerance: 0,
    formatHint: Array.isArray(answer) ? HINT_INTS : HINT_INT,
    given,
    tex,
    visual: card(caption, lines),
  });
}

function earlyOptimization(rng: Rng): Problem {
  const quarter = rng.int(2, 10);
  const fence = quarter * 4;
  if (rng.int(0, 1) === 0) {
    return scenarioProblem(
      `Optimization. A rectangular garden uses a long wall as one side. The other three sides use ${fence} feet of fence. What is the maximum area, in square feet?`,
      `P = ${fence},\\ \\text{wall as one side}\nA_{\\max} = ?`,
      [`three sides use ${fence} feet`, "maximize the area"],
      2 * quarter * quarter,
      [5, 0, 0, fence],
      "optimization",
    );
  }
  return scenarioProblem(
    `Optimization. A rectangular garden is enclosed on all four sides with ${fence} feet of fence. What is the maximum area, in square feet?`,
    `P = ${fence},\\ \\text{four sides}\nA_{\\max} = ?`,
    [`four sides use ${fence} feet`, "maximize the area"],
    quarter * quarter,
    [5, 0, 1, fence],
    "optimization",
  );
}

function midOptimization(rng: Rng): Problem {
  const side = rng.pick([6, 12, 18, 24]);
  // The critical cut is S/6, and the maximum volume is 2 S^3 / 27.
  const volume = (2 * side * side * side) / 27;
  return scenarioProblem(
    `Optimization. Squares are cut from each corner of a ${side}-inch square sheet, and the sides fold up into an open box. What is the maximum volume, in cubic inches?`,
    `S = ${side}\nV = x(S - 2x)^{2}\nV_{\\max} = ?`,
    [`square sheet of side ${side}`, "open box of maximum volume"],
    volume,
    [5, 1, side],
    "optimization",
  );
}

const LADDER_TRIPLES: readonly (readonly [number, number, number])[] = [
  [3, 4, 5],
  [4, 3, 5],
  [6, 8, 10],
  [8, 6, 10],
  [5, 12, 13],
  [12, 5, 13],
];

function lateOptimization(rng: Rng): Problem {
  const [across, along, scale] = rng.pick(LADDER_TRIPLES);
  // Widths are cubes of a Pythagorean pair, so the shortest ladder is the cube of the hypotenuse.
  const width = across ** 3;
  const height = along ** 3;
  return scenarioProblem(
    `Optimization. Two hallways meet at a right angle. One is ${width} feet wide and the other is ${height} feet wide. A ladder touches the inner corner and both outer walls. What is the shortest possible ladder, in feet?`,
    `a = ${width},\\ b = ${height}\nL_{\\min} = ?`,
    [`hallways ${width} feet and ${height} feet`, "shortest ladder around the corner"],
    scale ** 3,
    [5, 2, across, along],
    "optimization",
  );
}

function earlyConcavity(rng: Rng): Problem {
  const a = nonzero(rng, -4, 4);
  const b = rng.int(-5, 5);
  const c = rng.int(-5, 5);
  const plain = polyString([
    { coeff: a, exp: 2 },
    { coeff: b, exp: 1 },
    { coeff: c, exp: 0 },
  ]);
  return scenarioProblem(
    `Concavity. Let f(x) = ${plain}. Is f concave up for every real x, or concave down for every real x? Enter 1 for up or -1 for down.`,
    `f(x) = ${exprTex(plain)}\n\\text{concave up (1) or concave down (-1)?}`,
    [`f(x) = ${plain}`],
    a > 0 ? 1 : -1,
    [6, 0, a, b, c],
    "concavity",
  );
}

function midConcavity(rng: Rng): Problem {
  const leading = nonzero(rng, -2, 2);
  const root = rng.int(-4, 4);
  const quadratic = -3 * leading * root;
  const linear = rng.int(-5, 5);
  const constant = rng.int(-5, 5);
  const asDerivative = rng.int(0, 1) === 1;
  const plain = asDerivative
    ? polyString([
        { coeff: 3 * leading, exp: 2 },
        { coeff: 2 * quadratic, exp: 1 },
        { coeff: linear, exp: 0 },
      ])
    : polyString([
        { coeff: leading, exp: 3 },
        { coeff: quadratic, exp: 2 },
        { coeff: linear, exp: 1 },
        { coeff: constant, exp: 0 },
      ]);
  const symbol = asDerivative ? "f'(x)" : "f(x)";
  return scenarioProblem(
    `Concavity. Let ${symbol} = ${plain}. What is the x-coordinate of the inflection point?`,
    `${symbol} = ${exprTex(plain)}\n\\text{inflection at } x = ?`,
    [`${symbol} = ${plain}`],
    root,
    [6, 1, asDerivative ? 1 : 0, leading, quadratic, linear, asDerivative ? 0 : constant],
    "concavity",
  );
}

function concavityQuestion(ask: number): string {
  if (ask === 0) return "The largest open interval on which f is concave down is (a, b). What are a and b?";
  if (ask === 1) return "The largest open interval on which f is concave up is (a, b). What are a and b?";
  return "f is concave up on (-∞, a) and on (b, ∞), and on no larger rays of those forms. What are a and b?";
}

function lateConcavity(rng: Rng): Problem {
  const left = rng.int(-4, 2);
  const right = left + rng.int(1, 4);
  const ask = rng.int(0, 2);
  const magnitude = rng.int(1, 2);
  const scale = ask === 1 ? -magnitude : magnitude;
  const sum = left + right;
  const product = left * right;
  const derivativeLeading = 2 * scale;
  const derivativeQuadratic = -3 * scale * sum;
  const derivativeLinear = 6 * scale * product;
  const derivativeConstant = rng.int(-4, 4);
  const asFunction = rng.int(0, 1) === 1 && scale % 2 === 0;
  const constant = rng.int(-4, 4);
  const plain = asFunction
    ? polyString([
        { coeff: scale / 2, exp: 4 },
        { coeff: -scale * sum, exp: 3 },
        { coeff: 3 * scale * product, exp: 2 },
        { coeff: derivativeConstant, exp: 1 },
        { coeff: constant, exp: 0 },
      ])
    : polyString([
        { coeff: derivativeLeading, exp: 3 },
        { coeff: derivativeQuadratic, exp: 2 },
        { coeff: derivativeLinear, exp: 1 },
        { coeff: derivativeConstant, exp: 0 },
      ]);
  const symbol = asFunction ? "f(x)" : "f'(x)";
  const given = asFunction
    ? [6, 2, 0, scale / 2, -scale * sum, 3 * scale * product, derivativeConstant, constant]
    : [6, 2, 1, 0, derivativeLeading, derivativeQuadratic, derivativeLinear, derivativeConstant];
  const region = ask === 2
    ? "\\text{concave up on } (-\\infty, a) \\cup (b, \\infty)"
    : ask === 0
      ? "\\text{concave down on the largest open interval } (a, b)"
      : "\\text{concave up on the largest open interval } (a, b)";
  return scenarioProblem(
    `Concavity. Let ${symbol} = ${plain}. ${concavityQuestion(ask)}`,
    `${symbol} = ${exprTex(plain)}\n${region}\n(a, b) = ?`,
    [`${symbol} = ${plain}`],
    [left, right],
    given,
    "concavity",
  );
}

function rayQuestion(risingRight: boolean): string {
  return risingRight
    ? "f is increasing on (a, ∞) and on no larger open interval of that form. What is a?"
    : "f is increasing on (-∞, a) and on no larger open interval of that form. What is a?";
}

function earlyMonotone(rng: Rng): Problem {
  const asDerivative = rng.int(0, 1) === 1;
  const leading = nonzero(rng, -3, 3);
  const point = rng.int(-5, 5);
  const linear = asDerivative ? -leading * point : -2 * leading * point;
  const constant = rng.int(-5, 5);
  const plain = asDerivative
    ? polyString([
        { coeff: leading, exp: 1 },
        { coeff: linear, exp: 0 },
      ])
    : polyString([
        { coeff: leading, exp: 2 },
        { coeff: linear, exp: 1 },
        { coeff: constant, exp: 0 },
      ]);
  const symbol = asDerivative ? "f'(x)" : "f(x)";
  const risingRight = leading > 0;
  return scenarioProblem(
    `Increasing and decreasing. Let ${symbol} = ${plain}. ${rayQuestion(risingRight)}`,
    `${symbol} = ${exprTex(plain)}\n\\text{increasing on } ${risingRight ? "(a, \\infty)" : "(-\\infty, a)"}\na = ?`,
    [`${symbol} = ${plain}`],
    point,
    [7, 0, asDerivative ? 1 : 0, leading, linear, asDerivative ? 0 : constant],
    "increasing and decreasing",
  );
}

function monotoneQuestion(ask: number): string {
  if (ask === 0) return "The largest open interval on which f is decreasing is (a, b). What are a and b?";
  if (ask === 1) return "The largest open interval on which f is increasing is (a, b). What are a and b?";
  if (ask === 2) return "f is increasing on (-∞, a) and on (b, ∞), and on no larger rays of those forms. What are a and b?";
  return "f is decreasing on (-∞, a) and on (b, ∞), and on no larger rays of those forms. What are a and b?";
}

function monotoneTex(ask: number): string {
  if (ask === 0) return "\\text{largest open interval where } f \\text{ is decreasing}";
  if (ask === 1) return "\\text{largest open interval where } f \\text{ is increasing}";
  if (ask === 2) return "\\text{increasing on } (-\\infty, a) \\cup (b, \\infty)";
  return "\\text{decreasing on } (-\\infty, a) \\cup (b, \\infty)";
}

function midMonotone(rng: Rng): Problem {
  const left = rng.int(-4, 2);
  const right = left + rng.int(1, 4);
  const ask = rng.int(0, 3);
  const leading = ask === 1 || ask === 3 ? -rng.int(1, 3) : rng.int(1, 3);
  const quadratic = -leading * (left + right);
  const linear = leading * left * right;
  const plain = polyString([
    { coeff: leading, exp: 2 },
    { coeff: quadratic, exp: 1 },
    { coeff: linear, exp: 0 },
  ]);
  return scenarioProblem(
    `Increasing and decreasing. Let f'(x) = ${plain}. ${monotoneQuestion(ask)}`,
    `f'(x) = ${exprTex(plain)}\n${monotoneTex(ask)}\n(a, b) = ?`,
    [`f'(x) = ${plain}`],
    [left, right],
    [7, 1, leading, quadratic, linear, ask],
    "increasing and decreasing",
  );
}

function lateMonotone(rng: Rng): Problem {
  const left = rng.int(-4, 2);
  const right = left + rng.pick([2, 4]);
  const ask = rng.int(0, 3);
  const leading = ask === 1 || ask === 3 ? -rng.int(1, 2) : rng.int(1, 2);
  const sum = left + right;
  const quadratic = (-3 * leading * sum) / 2;
  const linear = 3 * leading * left * right;
  const constant = rng.int(-4, 4);
  const plain = polyString([
    { coeff: leading, exp: 3 },
    { coeff: quadratic, exp: 2 },
    { coeff: linear, exp: 1 },
    { coeff: constant, exp: 0 },
  ]);
  return scenarioProblem(
    `Increasing and decreasing. Let f(x) = ${plain}. ${monotoneQuestion(ask)}`,
    `f(x) = ${exprTex(plain)}\n${monotoneTex(ask)}\n(a, b) = ?`,
    [`f(x) = ${plain}`],
    [left, right],
    [7, 2, leading, quadratic, linear, constant, ask],
    "increasing and decreasing",
  );
}

const CLASSIC = [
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
] as const;

export function makeCalculus(rng: Rng, solved = 0): Problem {
  const band = bandFor(solved);
  const extra = (draw: Rng) => {
    const topic = draw.int(0, 5);
    if (band === "early") {
      if (topic === 0) return obviousContinuity(draw);
      if (topic === 1) return earlySymmetry(draw);
      if (topic === 2) return earlyRates(draw);
      if (topic === 3) return earlyOptimization(draw);
      if (topic === 4) return earlyConcavity(draw);
      return earlyMonotone(draw);
    }
    if (band === "mid") {
      if (topic === 0) return piecewiseContinuity(draw);
      if (topic === 1) return midSymmetry(draw);
      if (topic === 2) return midRates(draw);
      if (topic === 3) return midOptimization(draw);
      if (topic === 4) return midConcavity(draw);
      return midMonotone(draw);
    }
    if (topic === 0) return lateContinuity(draw);
    if (topic === 1) return lateSymmetry(draw);
    if (topic === 2) return lateRates(draw);
    if (topic === 3) return lateOptimization(draw);
    if (topic === 4) return lateConcavity(draw);
    return lateMonotone(draw);
  };
  const ftc = (draw: Rng) => makeFundamentalTheorem(draw, band);
  const epsilon = (draw: Rng) => makeEpsilonDelta(draw, band);
  const techniques = (draw: Rng) => makeIntegralTechniques(draw, band);
  const parts = (draw: Rng) => makeIntegrationByParts(draw, band);
  return rng.pick([...CLASSIC, extra, ftc, epsilon, techniques, parts])(rng);
}
