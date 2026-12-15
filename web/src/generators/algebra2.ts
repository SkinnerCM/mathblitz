import type { Rng } from "../rng";
import type { ChoiceSpec, Problem } from "../types";
import { HINT_INT, HINT_INTS, buildProblem, curveWithoutAnswers, exprTex, polyString, quadraticMonic, sample, superscript } from "./format";
import { bandFor, type Band } from "./support";

function quadratic(rng: Rng): Problem {
  let left = rng.int(-8, 8);
  let right = rng.int(-8, 8);
  if (left > right) [left, right] = [right, left];
  const b = -(left + right);
  const c = left * right;
  const poly = quadraticMonic(b, c);
  const ask = rng.int(1, 4);
  const answer = ask === 1 ? [left, right] : ask === 2 ? left + right : ask === 3 ? left * right : right;
  const answers = Array.isArray(answer) ? answer : [answer];
  const prompt =
    ask === 1
      ? `Solve ${poly} = 0. Give both roots, smaller first.`
      : ask === 2
        ? `For ${poly} = 0, what is the sum of the roots?`
        : ask === 3
          ? `For ${poly} = 0, what is the product of the roots?`
          : `For ${poly} = 0, what is the larger root?`;
  // Roots stay off the spec. A sign change in the samples is enough for the scene to mark "?".
  const visual = {
    kind: "plot" as const,
    points: curveWithoutAnswers(sample((x) => x * x + b * x + c, -10, 10), prompt, answers),
    caption: poly,
  };
  return buildProblem({
    tierId: "algebra-2",
    prompt,
    answer,
    tolerance: 0,
    formatHint: ask === 1 ? HINT_INTS : HINT_INT,
    given: [left, right],
    tex:
      ask === 1
        ? `${exprTex(poly)} = 0`
        : ask === 2
          ? `${exprTex(poly)} = 0\n\\text{sum of roots} = ?`
          : ask === 3
            ? `${exprTex(poly)} = 0\n\\text{product of roots} = ?`
            : `${exprTex(poly)} = 0\n\\text{larger root} = ?`,
    visual,
  });
}

function logarithm(rng: Rng): Problem {
  const base = rng.pick([2, 3, 4, 5, 10]);
  const exponent = base >= 5 ? rng.int(1, 4) : rng.int(1, 5);
  const arg = base ** exponent;
  const prompt = `What is log base ${base} of ${arg}?`;
  const sub = "₀₁₂₃₄₅₆₇₈₉";
  const baseMark = String(base).replace(/\d/g, (digit) => sub[Number(digit)] ?? digit);
  return buildProblem({
    tierId: "algebra-2",
    prompt,
    answer: exponent,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [base, arg],
    tex: `\\log_{${base}} ${arg} = ?`,
    visual: { kind: "card", lines: [`log${baseMark} ${arg} = ?`], caption: "logarithm" },
  });
}

function exponentParts(rng: Rng, base: number, multiply: boolean): { left: number; right: number; answer: number } {
  let left = rng.int(2, 6);
  let right = rng.int(2, 6);
  let answer = multiply ? left + right : left * right;
  for (let attempt = 0; attempt < 10 && (answer === base || answer === left || answer === right); attempt += 1) {
    left = rng.int(2, 6);
    right = rng.int(2, 6);
    answer = multiply ? left + right : left * right;
  }
  while (answer === base || answer === left || answer === right) {
    right += 1;
    answer = multiply ? left + right : left * right;
  }
  return { left, right, answer };
}

function exponentRule(rng: Rng): Problem {
  const base = rng.int(2, 9);
  const multiply = rng.int(0, 1) === 0;
  const { left, right, answer } = exponentParts(rng, base, multiply);
  const shown = multiply
    ? `${base}${superscript(left)} · ${base}${superscript(right)}`
    : `(${base}${superscript(left)})${superscript(right)}`;
  return buildProblem({
    tierId: "algebra-2",
    prompt: `${shown} = ${base} raised to what exponent?`,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [base, left, right],
    tex: `${exprTex(shown)} = ${base}^{?}`,
    visual: {
      kind: "powers",
      base,
      left,
      right,
      mode: multiply ? "product" : "tower",
      caption: "exponent rule",
    },
  });
}

/** Synthetic division of a monic polynomial. The last bottom entry is p(root). */
function horner(coeffs: readonly number[], root: number): number {
  let value = 0;
  for (const coeff of coeffs) value = value * root + coeff;
  return value;
}

function divisorText(root: number): string {
  if (root === 0) return "x";
  if (root > 0) return `(x - ${root})`;
  return `(x + ${-root})`;
}

function monicCoeffs(rng: Rng, degree: number, span: number): number[] {
  const coeffs = [1];
  for (let index = 0; index < degree; index += 1) coeffs.push(rng.int(-span, span));
  return coeffs;
}

function remainderProblem(rng: Rng, degree: number, span: number, rootSpan: number, synthetic: boolean): Problem {
  const coeffs = monicCoeffs(rng, degree, span);
  const root = rng.int(-rootSpan, rootSpan);
  const plain = polyString(coeffs.map((coeff, index) => ({ coeff, exp: degree - index })));
  const by = divisorText(root);
  const prompt = synthetic
    ? `Synthetic division. Divide ${plain} by ${by}. What is the last number on the bottom row?`
    : `Remainder. When ${plain} is divided by ${by}, what is the remainder?`;
  const tex = synthetic
    ? `${exprTex(plain)} \\div ${exprTex(by)}\n\\text{last bottom entry} = ?`
    : `${exprTex(plain)} \\text{ divided by } ${exprTex(by)}\n\\text{remainder} = ?`;
  return buildProblem({
    tierId: "algebra-2",
    prompt,
    answer: horner(coeffs, root),
    tolerance: 0,
    formatHint: HINT_INT,
    given: [root, ...coeffs],
    tex,
  });
}

const OPEN_CHOICE: ChoiceSpec = {
  correct: "up",
  options: [
    { token: "up", label: "up", letter: "u", aliases: ["opens up"] },
    { token: "down", label: "down", letter: "d", aliases: ["opens down"] },
  ],
};

function quadraticExpr(num: number, den: number, b: number, c: number): string {
  const negative = num < 0;
  const magnitude = Math.abs(num);
  let head: string;
  if (den === 1 && magnitude === 1) head = negative ? "-x²" : "x²";
  else if (den === 1) head = `${negative ? "-" : ""}${magnitude}x²`;
  else head = `${negative ? "-" : ""}(${magnitude}/${den})x²`;
  let text = head;
  if (b !== 0) {
    const mag = Math.abs(b);
    const core = mag === 1 ? "x" : `${mag}x`;
    text += b > 0 ? ` + ${core}` : ` - ${core}`;
  }
  if (c !== 0) text += c > 0 ? ` + ${c}` : ` - ${-c}`;
  return text;
}

function quadraticTex(num: number, den: number, b: number, c: number): string {
  const negative = num < 0;
  const magnitude = Math.abs(num);
  let head: string;
  if (den === 1 && magnitude === 1) head = negative ? "-x^{2}" : "x^{2}";
  else if (den === 1) head = `${negative ? "-" : ""}${magnitude}x^{2}`;
  else head = `${negative ? "-" : ""}\\frac{${magnitude}}{${den}}x^{2}`;
  let text = head;
  if (b !== 0) {
    const mag = Math.abs(b);
    const core = mag === 1 ? "x" : `${mag}x`;
    text += b > 0 ? ` + ${core}` : ` - ${core}`;
  }
  if (c !== 0) text += c > 0 ? ` + ${c}` : ` - ${-c}`;
  return text;
}

function analysisCoeffs(rng: Rng, band: Band): { num: number; den: number; b: number; c: number; h: number; k: number } {
  const pairs: readonly (readonly [number, number])[] =
    band === "early"
      ? [[1, 1]]
      : band === "mid"
        ? [
            [1, 1],
            [-1, 1],
            [2, 1],
            [-2, 1],
            [1, 2],
            [-1, 2],
          ]
        : [
            [1, 2],
            [-1, 2],
            [1, 3],
            [-1, 3],
            [2, 3],
            [-2, 3],
            [3, 2],
            [-3, 2],
            [1, 4],
            [-1, 4],
          ];
  const [num, den] = rng.pick(pairs);
  const h = rng.int(-3, 3) * den;
  const b = (-2 * num * h) / den;
  const k = rng.int(-6, 6);
  const c = k - (num * h * h) / den - b * h;
  return { num, den, b, c, h, k };
}

function quadraticAnalysis(rng: Rng, band: Band): Problem {
  const { num, den, b, c, h, k } = analysisCoeffs(rng, band);
  const ask = rng.int(0, 3);
  const expr = quadraticExpr(num, den, b, c);
  const texExpr = quadraticTex(num, den, b, c);
  const opens = num > 0 ? "up" : "down";
  const prompt =
    ask === 0
      ? `For y = ${expr}, what is the vertex? Enter the x-coordinate, then the y-coordinate.`
      : ask === 1
        ? `For y = ${expr}, what is the y-intercept?`
        : ask === 2
          ? `For y = ${expr}, what is the axis of symmetry? Enter the x-value.`
          : `For y = ${expr}, does the parabola open up or down?`;
  const answer = ask === 0 ? [h, k] : ask === 1 ? c : ask === 2 ? h : [];
  const answers = Array.isArray(answer) ? answer : [answer];
  const f = (x: number) => (num / den) * x * x + b * x + c;
  return buildProblem({
    tierId: "algebra-2",
    prompt,
    answer,
    tolerance: 0,
    formatHint: ask === 0 ? HINT_INTS : ask === 3 ? "Enter up (u) or down (d)." : HINT_INT,
    choice: ask === 3 ? { ...OPEN_CHOICE, correct: opens } : undefined,
    given: [num, den, b, c, ask],
    tex:
      ask === 0
        ? `y = ${texExpr}\n\\text{vertex} = ?`
        : ask === 1
          ? `y = ${texExpr}\n\\text{y-intercept} = ?`
          : ask === 2
            ? `y = ${texExpr}\n\\text{axis of symmetry} = ?`
            : `y = ${texExpr}\n\\text{up or down?}`,
    visual: {
      kind: "plot",
      points: curveWithoutAnswers(sample(f, h - 4, h + 4), prompt, answers),
      caption: expr,
    },
  });
}

/** Distinct real intersections of y = ax^2 + bx + c and y = mx + k. */
function lineParabolaCount(a: number, b: number, c: number, m: number, k: number): number {
  const disc = (b - m) * (b - m) - 4 * a * (c - k);
  if (disc < 0) return 0;
  if (disc === 0) return 1;
  return 2;
}

/** y = x^2 with the circle x^2 + (y - k)^2 = r^2. Counts distinct points, not multiplicity. */
function circleParabolaCount(k: number, r: number): number {
  const linear = 1 - 2 * k;
  const constant = k * k - r * r;
  const disc = linear * linear - 4 * constant;
  if (disc < 0) return 0;
  if (disc === 0) {
    if (linear > 0) return 0;
    if (linear === 0) return 1;
    return 2;
  }
  if (constant < 0) return 2;
  if (constant === 0) return linear < 0 ? 3 : 1;
  return linear < 0 ? 4 : 0;
}

function twoCircleCount(h1: number, k1: number, r1: number, h2: number, k2: number, r2: number): number {
  const apart = (h2 - h1) * (h2 - h1) + (k2 - k1) * (k2 - k1);
  const sum = r1 + r2;
  const diff = Math.abs(r1 - r2);
  if (apart > sum * sum) return 0;
  if (apart === sum * sum) return 1;
  if (apart < diff * diff) return 0;
  if (apart === diff * diff) return 1;
  return 2;
}

function parabolaPlain(a: number, b: number, c: number, power: string): string {
  const head = a === 1 ? `x${power}` : a === -1 ? `-x${power}` : `${a}x${power}`;
  let text = head;
  if (b !== 0) {
    const mag = Math.abs(b);
    const core = mag === 1 ? "x" : `${mag}x`;
    text += b > 0 ? ` + ${core}` : ` - ${core}`;
  }
  if (c !== 0) text += c > 0 ? ` + ${c}` : ` - ${-c}`;
  return `y = ${text}`;
}

function linePlain(m: number, k: number): string {
  if (m === 0) return `y = ${k}`;
  const mag = Math.abs(m);
  const body = mag === 1 ? "x" : `${mag}x`;
  const head = m < 0 ? `-${body}` : body;
  if (k === 0) return `y = ${head}`;
  return k > 0 ? `y = ${head} + ${k}` : `y = ${head} - ${-k}`;
}

function shiftedSquare(variable: string, value: number, power: string): string {
  if (value === 0) return `${variable}${power}`;
  const core = value > 0 ? `(${variable} - ${value})` : `(${variable} + ${-value})`;
  return `${core}${power}`;
}

function askIntersection(equations: readonly string[], texLines: readonly string[], answer: number, given: readonly number[]): Problem {
  return buildProblem({
    tierId: "algebra-2",
    prompt: `Intersection. How many intersection points does this system have?\n${equations.join("\n")}`,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given,
    tex: `${texLines.join("\n")}\n\\text{intersections} = ?`,
  });
}

function lineParabolaProblem(a: number, b: number, c: number, m: number, k: number): Problem {
  const plain = parabolaPlain(a, b, c, "²");
  const line = linePlain(m, k);
  return askIntersection(
    [plain, line],
    [parabolaPlain(a, b, c, "^{2}"), line],
    lineParabolaCount(a, b, c, m, k),
    [0, a, b, c, m, k],
  );
}

/** Horizontal line against y = ±x^2 + c, strictly above or below the vertex. */
function obviousLineParabola(rng: Rng): Problem {
  const up = rng.int(0, 1) === 1;
  const a = up ? 1 : -1;
  const c = rng.int(-3, 4);
  const gap = rng.int(1, 5);
  const miss = rng.int(0, 1) === 1;
  const k = up ? (miss ? c - gap : c + gap) : miss ? c + gap : c - gap;
  return lineParabolaProblem(a, 0, c, 0, k);
}

/** Line and parabola with a chosen count: 0 miss, 1 tangent, 2 crossings. */
function countedLineParabola(rng: Rng): Problem {
  const target = rng.int(0, 2);
  const a = rng.int(0, 1) === 1 ? 1 : -1;
  const half = rng.int(-2, 2);
  const m = rng.int(-3, 3);
  const b = m + 2 * half;
  const k = rng.int(-4, 4);
  const room = half * half;
  const extra = target === 1 ? 0 : rng.int(1, 3);
  const shift = a === 1
    ? target === 2 ? room - extra : room + extra
    : target === 2 ? -room + extra : -room - extra;
  return lineParabolaProblem(a, b, k + shift, m, k);
}

function circleLine(rng: Rng): Problem {
  const h = rng.int(-4, 4);
  const k = rng.int(-4, 4);
  const radius = rng.int(2, 6);
  const vertical = rng.int(0, 1);
  const target = rng.int(0, 2);
  const center = vertical === 1 ? h : k;
  const sign = rng.int(0, 1) === 1 ? 1 : -1;
  const offset = target === 0 ? radius + rng.int(1, 3) : target === 1 ? radius : rng.int(0, radius - 1);
  const place = center + sign * offset;
  const circle = `${shiftedSquare("x", h, "²")} + ${shiftedSquare("y", k, "²")} = ${radius * radius}`;
  const line = vertical === 1 ? `x = ${place}` : `y = ${place}`;
  const circleTex = `${shiftedSquare("x", h, "^{2}")} + ${shiftedSquare("y", k, "^{2}")} = ${radius * radius}`;
  const dist = vertical === 1 ? Math.abs(place - h) : Math.abs(place - k);
  const answer = dist > radius ? 0 : dist === radius ? 1 : 2;
  return askIntersection([circle, line], [circleTex, line], answer, [1, h, k, radius, vertical, place]);
}

function circleParabola(rng: Rng): Problem {
  const target = rng.int(0, 4);
  const fallback: Record<number, readonly [number, number]> = {
    0: [2, 1],
    1: [-1, 1],
    2: [0, 1],
    3: [1, 1],
    4: [3, 2],
  };
  let k = fallback[target]![0];
  let radius = fallback[target]![1];
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const nextK = rng.int(-2, 5);
    const nextR = rng.int(1, 5);
    if (circleParabolaCount(nextK, nextR) === target) {
      k = nextK;
      radius = nextR;
      break;
    }
  }
  const circle = `x² + ${shiftedSquare("y", k, "²")} = ${radius * radius}`;
  const circleTex = `x^{2} + ${shiftedSquare("y", k, "^{2}")} = ${radius * radius}`;
  return askIntersection(
    ["y = x²", circle],
    ["y = x^{2}", circleTex],
    circleParabolaCount(k, radius),
    [2, k, radius],
  );
}

function twoCircles(rng: Rng): Problem {
  const target = rng.int(0, 2);
  const h1 = rng.int(-3, 3);
  const k1 = rng.int(-3, 3);
  const r1 = rng.int(2, 6);
  let r2 = rng.int(2, 6);
  let h2 = h1;
  const k2 = k1;
  if (target === 2) {
    h2 = h1 + rng.int(Math.abs(r1 - r2) + 1, r1 + r2 - 1);
  } else if (target === 1) {
    const internal = r1 !== r2 && rng.int(0, 1) === 1;
    h2 = h1 + (internal ? Math.abs(r1 - r2) : r1 + r2);
  } else if (rng.int(0, 1) === 1 && r1 >= 3) {
    r2 = rng.int(1, r1 - 2);
    h2 = h1 + rng.int(0, r1 - r2 - 1);
  } else {
    r2 = rng.int(1, 5);
    h2 = h1 + r1 + r2 + rng.int(1, 3);
  }
  const first = `${shiftedSquare("x", h1, "²")} + ${shiftedSquare("y", k1, "²")} = ${r1 * r1}`;
  const second = `${shiftedSquare("x", h2, "²")} + ${shiftedSquare("y", k2, "²")} = ${r2 * r2}`;
  const firstTex = `${shiftedSquare("x", h1, "^{2}")} + ${shiftedSquare("y", k1, "^{2}")} = ${r1 * r1}`;
  const secondTex = `${shiftedSquare("x", h2, "^{2}")} + ${shiftedSquare("y", k2, "^{2}")} = ${r2 * r2}`;
  return askIntersection(
    [first, second],
    [firstTex, secondTex],
    twoCircleCount(h1, k1, r1, h2, k2, r2),
    [3, h1, k1, r1, h2, k2, r2],
  );
}

function nonlinearSystem(rng: Rng, band: Band): Problem {
  if (band === "early") return obviousLineParabola(rng);
  if (band === "mid") return countedLineParabola(rng);
  return rng.pick([circleLine, circleParabola, twoCircles])(rng);
}

export function makeAlgebra2(rng: Rng, solved = 0): Problem {
  const band = bandFor(solved);
  const degree = band === "early" ? 2 : band === "mid" ? 3 : 4;
  const span = band === "early" ? 4 : band === "mid" ? 6 : 8;
  const rootSpan = band === "early" ? 3 : band === "mid" ? 4 : 5;
  const roll = rng.int(0, 6);
  if (roll === 3) return remainderProblem(rng, degree, span, rootSpan, false);
  if (roll === 4) return remainderProblem(rng, degree, span, rootSpan, true);
  if (roll === 5) return quadraticAnalysis(rng, band);
  if (roll === 6) return nonlinearSystem(rng, band);
  return rng.pick([quadratic, logarithm, exponentRule])(rng);
}
