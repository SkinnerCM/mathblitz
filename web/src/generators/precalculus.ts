import type { Rng } from "../rng";
import type { ChoiceSpec, Problem } from "../types";
import { HINT_INT, HINT_INTS, angleTex, answerHidden, buildProblem, curveWithoutAnswers, dropHiddenAnswers, exprTex, linearExpr, nonzero, sample, superscript } from "./format";
import { bandFor, card } from "./support";

function arithmeticSequence(rng: Rng): Problem {
  const first = rng.int(-5, 12);
  const difference = nonzero(rng, -6, 8);
  const n = rng.int(4, 10);
  const term = first + (n - 1) * difference;
  const prompt = `An arithmetic sequence starts at ${first} and has common difference ${difference}. What is term ${n}?`;
  const points = dropHiddenAnswers(
    [1, 2, 3]
      .filter((index) => index < n)
      .map((index) => ({
        x: index,
        y: first + (index - 1) * difference,
        label: `a${index}`,
      })),
    prompt,
    [term],
  );
  return buildProblem({
    tierId: "precalculus",
    prompt,
    answer: term,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [first, difference, n],
    tex: `a_{1} = ${first}\nd = ${difference}\na_{${n}} = ?`,
    visual: { kind: "plane", points, caption: "arithmetic sequence" },
  });
}

function geometricSequence(rng: Rng): Problem {
  const first = rng.int(1, 4);
  const ratio = rng.pick([2, 3, -2]);
  const n = ratio === -2 ? rng.int(3, 6) : rng.int(3, 5);
  const term = first * ratio ** (n - 1);
  return buildProblem({
    tierId: "precalculus",
    prompt: `A geometric sequence starts at ${first} with common ratio ${ratio}. What is term ${n}?`,
    answer: term,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [first, ratio, n],
    tex: `a_{1} = ${first}\nr = ${ratio}\na_{${n}} = ?`,
    visual: { kind: "card", lines: [`a₁ = ${first}`, `r = ${ratio}`, `n = ${n}`], caption: "geometric sequence" },
  });
}

function composition(rng: Rng): Problem {
  const a = nonzero(rng, -4, 5);
  const b = rng.int(-6, 6);
  const c = nonzero(rng, -4, 5);
  const d = rng.int(-6, 6);
  const k = rng.int(-4, 6);
  const inner = c * k + d;
  return buildProblem({
    tierId: "precalculus",
    prompt: `f(x) = ${linearExpr(a, b)} and g(x) = ${linearExpr(c, d)}. What is f(g(${k}))?`,
    answer: a * inner + b,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [a, b, c, d, k],
    tex: `f(x) = ${exprTex(linearExpr(a, b))}\ng(x) = ${exprTex(linearExpr(c, d))}\nf(g(${k})) = ?`,
    visual: {
      kind: "card",
      lines: [`f(x) = ${linearExpr(a, b)}`, `g(x) = ${linearExpr(c, d)}`],
      caption: "composition",
    },
  });
}

function averageRate(rng: Rng): Problem {
  const a = nonzero(rng, -4, 5);
  const start = rng.int(-4, 3);
  const end = start + rng.int(1, 5);
  const expr = a === 1 ? "x²" : a === -1 ? "-x²" : `${a}x²`;
  const f = (x: number) => a * x * x;
  const prompt = `For f(x) = ${expr}, what is the average rate of change from x = ${start} to x = ${end}?`;
  const answer = a * (start + end);
  const rawMarks = [
    { x: start, y: f(start), label: String(start) },
    { x: end, y: f(end), label: String(end) },
  ];
  const marks = dropHiddenAnswers(rawMarks, prompt, [answer]);
  const pins = rawMarks
    .filter((mark) => !answerHidden(prompt, [answer], mark.x) && answerHidden(prompt, [answer], mark.y))
    .map((mark) => ({ x: mark.x, label: mark.label }));
  return buildProblem({
    tierId: "precalculus",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [a, start, end],
    tex: `f(x) = ${exprTex(expr)}\n\\frac{f(${end}) - f(${start})}{${end} - (${start})} = ?`,
    visual: {
      kind: "plot",
      points: curveWithoutAnswers(sample(f, start - 2, end + 2), prompt, [answer]),
      marks,
      ...(pins.length > 0 ? { pins } : {}),
      caption: `f(x) = ${expr}`,
    },
  });
}

function radians(rng: Rng): Problem {
  const choices: readonly { label: string; degrees: number }[] = [
    { label: "π/6", degrees: 30 },
    { label: "π/4", degrees: 45 },
    { label: "π/3", degrees: 60 },
    { label: "π/2", degrees: 90 },
    { label: "π", degrees: 180 },
    { label: "3π/2", degrees: 270 },
    { label: "2π", degrees: 360 },
  ];
  const picked = rng.pick(choices);
  return buildProblem({
    tierId: "precalculus",
    prompt: `How many degrees is ${picked.label} radians?`,
    answer: picked.degrees,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [picked.degrees],
    tex: angleTex(picked.label),
    visual: { kind: "unit-circle", rayLabel: picked.label, caption: picked.label },
  });
}

function complexPlain(re: number, im: number): string {
  if (im === 0) return String(re);
  const tail = Math.abs(im) === 1 ? "i" : `${Math.abs(im)}i`;
  if (re === 0) return im < 0 ? `-${tail}` : tail;
  return `${re} ${im < 0 ? "-" : "+"} ${tail}`;
}

function partsProblem(prompt: string, real: number, imag: number, given: readonly number[], tex: string, line: string): Problem {
  return buildProblem({
    tierId: "precalculus",
    prompt,
    answer: [real, imag],
    tolerance: 0,
    formatHint: HINT_INTS,
    given,
    tex,
    visual: card("complex numbers", [line]),
  });
}

function powerOfI(rng: Rng): Problem {
  const n = rng.int(1, 16);
  const cycle = n % 4;
  const real = cycle === 0 ? 1 : cycle === 2 ? -1 : 0;
  const imag = cycle === 1 ? 1 : cycle === 3 ? -1 : 0;
  const shown = `i${superscript(n)}`;
  return partsProblem(
    `Powers of i. What are the real and imaginary parts of ${shown}? Enter the real part, then the imaginary part.`,
    real,
    imag,
    [n],
    `i^{${n}} = a + bi\n(a, b) = ?`,
    shown,
  );
}

function modulus(rng: Rng): Problem {
  const triples: readonly [number, number, number][] = [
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
  const axis = rng.int(1, 9);
  const picked = rng.int(0, 2) === 0 ? ([axis, 0, axis] as [number, number, number]) : rng.pick(triples);
  const swap = rng.int(0, 1) === 0;
  const re = (swap ? picked[1] : picked[0]) * (rng.int(0, 1) === 0 ? 1 : -1);
  const im = (swap ? picked[0] : picked[1]) * (rng.int(0, 1) === 0 ? 1 : -1);
  const shown = complexPlain(re, im);
  return buildProblem({
    tierId: "precalculus",
    prompt: `Modulus. What is the modulus of ${shown}?`,
    answer: picked[2],
    tolerance: 0,
    formatHint: HINT_INT,
    given: [re, im],
    tex: `|${shown}| = ?`,
    visual: card("modulus", [shown]),
  });
}

function multiply(rng: Rng): Problem {
  const a = rng.int(-6, 6);
  const b = nonzero(rng, -6, 6);
  const c = rng.int(-6, 6);
  const d = nonzero(rng, -6, 6);
  const left = complexPlain(a, b);
  const right = complexPlain(c, d);
  return partsProblem(
    `Multiply (${left})(${right}). Enter the real part, then the imaginary part.`,
    a * c - b * d,
    a * d + b * c,
    [a, b, c, d],
    `(${left})(${right}) = a + bi\n(a, b) = ?`,
    `(${left})(${right})`,
  );
}

function divide(rng: Rng): Problem {
  const kind = rng.int(0, 3);
  let a = rng.int(-6, 6);
  let b = rng.int(-6, 6);
  let c = 0;
  let d = 1;
  if (kind === 1) {
    c = 0;
    d = -1;
  } else if (kind === 2) {
    const plus = rng.int(0, 1) === 0;
    c = 1;
    d = plus ? 1 : -1;
    if (((a + b) & 1) !== 0) b += b < 6 ? 1 : -1;
  } else if (kind === 3) {
    c = rng.pick([2, 3, 4, 5]);
    d = 0;
    a *= c;
    b *= c;
  }
  if (a === 0 && b === 0) a = c === 0 ? 2 : c;
  const den = c * c + d * d;
  const real = (a * c + b * d) / den;
  const imag = (b * c - a * d) / den;
  const left = complexPlain(a, b);
  const right = complexPlain(c, d);
  return partsProblem(
    `Divide (${left}) by (${right}). Enter the real part, then the imaginary part.`,
    real,
    imag,
    [a, b, c, d],
    `\\frac{${left}}{${right}} = a + bi\n(a, b) = ?`,
    `(${left}) / (${right})`,
  );
}

function axisPoint(r: number, deg: number): [number, number] {
  if (deg === 0) return [r, 0];
  if (deg === 90) return [0, r];
  if (deg === 180) return [-r, 0];
  return [0, -r];
}

function argumentOf(rng: Rng): Problem {
  const diagonal = rng.int(0, 1) === 0;
  const scale = rng.int(1, 6);
  const deg = diagonal ? rng.pick([45, 135, 225, 315]) : rng.pick([0, 90, 180, 270]);
  const re = diagonal ? (deg === 45 || deg === 315 ? scale : -scale) : axisPoint(scale, deg)[0];
  const im = diagonal ? (deg === 45 || deg === 135 ? scale : -scale) : axisPoint(scale, deg)[1];
  const shown = complexPlain(re, im);
  return buildProblem({
    tierId: "precalculus",
    prompt: `Rectangular to polar. What is the argument, in degrees, of ${shown}? Use a measure from 0 up to but not including 360.`,
    answer: deg,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [re, im],
    tex: `\\text{argument of } ${shown} = ?`,
    visual: card("argument", [shown]),
  });
}

function polarToRect(rng: Rng): Problem {
  const r = rng.int(1, 8);
  const deg = rng.pick([0, 90, 180, 270]);
  const [re, im] = axisPoint(r, deg);
  return partsProblem(
    `Polar to rectangular. A complex number has modulus ${r} and argument ${deg} degrees. What are its real and imaginary parts? Enter the real part, then the imaginary part.`,
    re,
    im,
    [r, deg],
    `${r}\\left(\\cos ${deg}^{\\circ} + i\\sin ${deg}^{\\circ}\\right) = a + bi\n(a, b) = ?`,
    `r = ${r}, θ = ${deg}°`,
  );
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

function deMoivre(rng: Rng): Problem {
  if (rng.int(0, 1) === 0) {
    const base = rng.pick([
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
      [2, 0],
      [0, 2],
      [-2, 0],
    ] as const);
    const n = rng.int(2, 5);
    const [real, imag] = gaussianPow(base[0], base[1], n);
    const shown = complexPlain(base[0], base[1]);
    const wrapped = base[1] === 0 && base[0] > 0 ? shown : `(${shown})`;
    return partsProblem(
      `De Moivre. What are the real and imaginary parts of ${wrapped}${superscript(n)}? Enter the real part, then the imaginary part.`,
      real,
      imag,
      [base[0], base[1], n],
      `${wrapped}^{${n}} = a + bi\n(a, b) = ?`,
      `${wrapped}${superscript(n)}`,
    );
  }
  const theta = rng.pick([0, 45, 90, 180]);
  const n = rng.int(2, 6);
  const arg = (theta * n) % 360;
  return buildProblem({
    tierId: "precalculus",
    prompt: `De Moivre. A complex number has modulus 1 and argument ${theta} degrees. What is the argument, in degrees, of its ${n}th power? Use a measure from 0 up to but not including 360.`,
    answer: arg,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [1, theta, n],
    tex: `\\left(\\cos ${theta}^{\\circ} + i\\sin ${theta}^{\\circ}\\right)^{${n}}\n\\text{argument} = ?`,
    visual: card("De Moivre", [`argument ${theta}°`, `power ${n}`]),
  });
}

type ConicName = "circle" | "ellipse" | "parabola" | "hyperbola";

const CONIC_CHOICE: ChoiceSpec = {
  correct: "circle",
  options: [
    { token: "circle", label: "circle", letter: "c" },
    { token: "ellipse", label: "ellipse", letter: "e" },
    { token: "parabola", label: "parabola", letter: "p" },
    { token: "hyperbola", label: "hyperbola", letter: "h" },
  ],
};

const CONIC_HINT = "Choose circle (c), ellipse (e), parabola (p), or hyperbola (h).";

/** Circle when B = 0 and A = C. Otherwise the sign of B² − 4AC names the conic. */
function conicKind(a: number, b: number, c: number): ConicName {
  if (b === 0 && a === c && a !== 0) return "circle";
  const discriminant = b * b - 4 * a * c;
  if (discriminant < 0) return "ellipse";
  if (discriminant === 0) return "parabola";
  return "hyperbola";
}

function generalForm(
  a: number,
  b: number,
  c: number,
  d: number,
  e: number,
  f: number,
): { plain: string; tex: string } {
  const parts = [
    { coeff: a, plain: "x²", tex: "x^{2}" },
    { coeff: b, plain: "xy", tex: "xy" },
    { coeff: c, plain: "y²", tex: "y^{2}" },
    { coeff: d, plain: "x", tex: "x" },
    { coeff: e, plain: "y", tex: "y" },
  ].filter((part) => part.coeff !== 0);
  const chunks = parts.map((part) => {
    const magnitude = Math.abs(part.coeff);
    return {
      plain: magnitude === 1 ? part.plain : `${magnitude}${part.plain}`,
      tex: magnitude === 1 ? part.tex : `${magnitude}${part.tex}`,
      sign: part.coeff < 0 ? -1 : 1,
    };
  });
  if (f !== 0) chunks.push({ plain: String(Math.abs(f)), tex: String(Math.abs(f)), sign: f < 0 ? -1 : 1 });
  const first = chunks[0];
  if (!first) return { plain: "0", tex: "0" };
  let plain = first.sign < 0 ? `-${first.plain}` : first.plain;
  let tex = first.sign < 0 ? `-${first.tex}` : first.tex;
  for (const chunk of chunks.slice(1)) {
    const joiner = chunk.sign < 0 ? " - " : " + ";
    plain += `${joiner}${chunk.plain}`;
    tex += `${joiner}${chunk.tex}`;
  }
  return { plain, tex };
}

function identifyProblem(a: number, b: number, c: number, d: number, e: number, f: number): Problem {
  const kind = conicKind(a, b, c);
  const shown = generalForm(a, b, c, d, e, f);
  return buildProblem({
    tierId: "precalculus",
    prompt: `Conic. Which curve has equation ${shown.plain} = 0?`,
    answer: [],
    tolerance: 0,
    formatHint: CONIC_HINT,
    choice: { ...CONIC_CHOICE, correct: kind },
    given: [0, a, b, c, d, e, f],
    tex: `${shown.tex} = 0\n\\text{circle, ellipse, parabola, or hyperbola?}`,
    visual: card("conic", [shown.plain]),
  });
}

function identifyCircle(rng: Rng): Problem {
  const h = rng.int(-5, 5);
  const k = rng.int(-5, 5);
  const radius = rng.int(1, 6);
  return identifyProblem(1, 0, 1, -2 * h, -2 * k, h * h + k * k - radius * radius);
}

function identifyEllipse(rng: Rng): Problem {
  const major = rng.int(2, 5);
  let minor = rng.int(2, 5);
  if (minor === major) minor = major === 5 ? 2 : major + 1;
  const h = rng.int(-3, 3);
  const k = rng.int(-3, 3);
  const majorSquare = major * major;
  const minorSquare = minor * minor;
  return identifyProblem(
    minorSquare,
    0,
    majorSquare,
    -2 * h * minorSquare,
    -2 * k * majorSquare,
    minorSquare * h * h + majorSquare * k * k - majorSquare * minorSquare,
  );
}

function identifyParabola(rng: Rng): Problem {
  const h = rng.int(-4, 4);
  const k = rng.int(-4, 4);
  const p = nonzero(rng, -3, 3);
  if (rng.int(0, 1) === 0) return identifyProblem(1, 0, 0, -2 * h, -4 * p, h * h + 4 * p * k);
  return identifyProblem(0, 0, 1, -4 * p, -2 * k, k * k + 4 * p * h);
}

function identifyHyperbola(rng: Rng): Problem {
  const a = rng.int(2, 5);
  const b = rng.int(2, 5);
  const h = rng.int(-3, 3);
  const k = rng.int(-3, 3);
  const aSquare = a * a;
  const bSquare = b * b;
  if (rng.int(0, 1) === 0) {
    return identifyProblem(
      bSquare,
      0,
      -aSquare,
      -2 * h * bSquare,
      2 * k * aSquare,
      bSquare * h * h - aSquare * k * k - aSquare * bSquare,
    );
  }
  return identifyProblem(
    -aSquare,
    0,
    bSquare,
    2 * h * aSquare,
    -2 * k * bSquare,
    -aSquare * h * h + bSquare * k * k - aSquare * bSquare,
  );
}

function identifyPlain(rng: Rng): Problem {
  return rng.pick([identifyCircle, identifyEllipse, identifyParabola, identifyHyperbola])(rng);
}

function identifyRotated(rng: Rng): Problem {
  const d = rng.int(-6, 6);
  const e = rng.int(-6, 6);
  const f = rng.int(-8, 8);
  const kind = rng.pick(["circle", "ellipse", "parabola", "hyperbola"] as const);
  if (kind === "circle") return identifyCircle(rng);
  if (kind === "ellipse") {
    return rng.int(0, 1) === 0
      ? identifyProblem(4, rng.pick([2, -2]), 3, d, e, f)
      : identifyProblem(2, 0, 5, d, e, f);
  }
  if (kind === "parabola") {
    const row = rng.pick([
      [1, 2, 1],
      [1, -2, 1],
      [1, 4, 4],
      [4, -4, 1],
      [1, 0, 0],
      [0, 0, 1],
    ] as const);
    return identifyProblem(row[0], row[1], row[2], d, e, f);
  }
  const row = rng.pick([
    [1, 0, -1],
    [1, 3, 1],
    [1, -4, 1],
    [2, 5, 2],
  ] as const);
  return identifyProblem(row[0], row[1], row[2], d, e, f);
}

function squaredShift(variable: string, shift: number): { plain: string; tex: string } {
  if (shift === 0) return { plain: `${variable}²`, tex: `${variable}^{2}` };
  const core = shift > 0 ? `(${variable} - ${shift})` : `(${variable} + ${-shift})`;
  return { plain: `${core}²`, tex: `${core}^{2}` };
}

function over(numer: { plain: string; tex: string }, denominator: number): { plain: string; tex: string } {
  return { plain: `${numer.plain}/${denominator}`, tex: `\\frac{${numer.tex}}{${denominator}}` };
}

function scaledLinear(coeff: number, variable: string, shift: number): { plain: string; tex: string } {
  const body = shift === 0 ? variable : shift > 0 ? `(${variable} - ${shift})` : `(${variable} + ${-shift})`;
  if (coeff === 1) return { plain: body, tex: body };
  if (coeff === -1) return { plain: `-${body}`, tex: `-${body}` };
  return { plain: `${coeff}${body}`, tex: `${coeff}${body}` };
}

const ELLIPSE_TRIPLES: readonly (readonly [number, number, number])[] = [
  [5, 4, 3],
  [5, 3, 4],
  [13, 12, 5],
  [13, 5, 12],
  [10, 8, 6],
  [15, 9, 12],
  [17, 8, 15],
  [17, 15, 8],
  [25, 7, 24],
  [25, 15, 20],
  [25, 20, 15],
];

const HYPERBOLA_TRIPLES: readonly (readonly [number, number, number])[] = [
  [3, 4, 5],
  [4, 3, 5],
  [5, 12, 13],
  [6, 8, 10],
  [8, 6, 10],
  [8, 15, 17],
  [9, 12, 15],
  [7, 24, 25],
  [12, 5, 13],
  [12, 9, 15],
  [15, 8, 17],
  [20, 21, 29],
];

function circleParam(rng: Rng): Problem {
  const h = rng.int(-6, 6);
  const k = rng.int(-6, 6);
  const radius = rng.int(2, 9);
  const ask = rng.int(0, 1);
  const x = squaredShift("x", h);
  const y = squaredShift("y", k);
  const plain = `${x.plain} + ${y.plain} = ${radius * radius}`;
  const tex = `${x.tex} + ${y.tex} = ${radius * radius}`;
  return buildProblem({
    tierId: "precalculus",
    prompt:
      ask === 0
        ? `Circle. ${plain}. What is the center? Enter the x-coordinate, then the y-coordinate.`
        : `Circle. ${plain}. What is the radius?`,
    answer: ask === 0 ? [h, k] : radius,
    tolerance: 0,
    formatHint: ask === 0 ? HINT_INTS : HINT_INT,
    given: [1, h, k, radius, ask],
    tex: ask === 0 ? `${tex}\n\\text{center} = ?` : `${tex}\n\\text{radius} = ?`,
    visual: card("circle", [plain]),
  });
}

function ellipseParam(rng: Rng, late: boolean): Problem {
  const [major, minor, focus] = rng.pick(ELLIPSE_TRIPLES);
  const h = rng.int(-5, 5);
  const k = rng.int(-5, 5);
  const horizontal = rng.int(0, 1) === 1;
  const ask = late ? rng.int(1, 3) : 0;
  const xDen = horizontal ? major * major : minor * minor;
  const yDen = horizontal ? minor * minor : major * major;
  const x = over(squaredShift("x", h), xDen);
  const y = over(squaredShift("y", k), yDen);
  const plain = `${x.plain} + ${y.plain} = 1`;
  const tex = `${x.tex} + ${y.tex} = 1`;
  const vertex = horizontal ? [h + major, k] : [h, k + major];
  const prompt =
    ask === 0
      ? `Ellipse. ${plain}. What is the center? Enter the x-coordinate, then the y-coordinate.`
      : ask === 1
        ? `Ellipse. ${plain}. How far is a major-axis vertex from the center?`
        : ask === 2
          ? `Ellipse. ${plain}. How far is each focus from the center?`
          : horizontal
            ? `Ellipse. ${plain}. What is the rightmost vertex? Enter x, then y.`
            : `Ellipse. ${plain}. What is the top vertex? Enter x, then y.`;
  const answer = ask === 0 ? [h, k] : ask === 1 ? major : ask === 2 ? focus : vertex;
  return buildProblem({
    tierId: "precalculus",
    prompt,
    answer,
    tolerance: 0,
    formatHint: ask === 0 || ask === 3 ? HINT_INTS : HINT_INT,
    given: [2, h, k, major, minor, focus, horizontal ? 1 : 0, ask],
    tex:
      ask === 0
        ? `${tex}\n\\text{center} = ?`
        : ask === 1
          ? `${tex}\n\\text{vertex distance} = ?`
          : ask === 2
            ? `${tex}\n\\text{focus distance} = ?`
            : `${tex}\n\\text{vertex} = ?`,
    visual: card("ellipse", [plain]),
  });
}

function hyperbolaParam(rng: Rng, late: boolean): Problem {
  const [a, b, focus] = rng.pick(HYPERBOLA_TRIPLES);
  const h = rng.int(-5, 5);
  const k = rng.int(-5, 5);
  const horizontal = rng.int(0, 1) === 1;
  const ask = late ? rng.int(1, 3) : 0;
  const along = over(squaredShift(horizontal ? "x" : "y", horizontal ? h : k), a * a);
  const across = over(squaredShift(horizontal ? "y" : "x", horizontal ? k : h), b * b);
  const plain = `${along.plain} - ${across.plain} = 1`;
  const tex = `${along.tex} - ${across.tex} = 1`;
  const vertex = horizontal ? [h + a, k] : [h, k + a];
  const prompt =
    ask === 0
      ? `Hyperbola. ${plain}. What is the center? Enter the x-coordinate, then the y-coordinate.`
      : ask === 1
        ? `Hyperbola. ${plain}. How far is each vertex from the center?`
        : ask === 2
          ? `Hyperbola. ${plain}. How far is each focus from the center?`
          : horizontal
            ? `Hyperbola. ${plain}. What is the rightmost vertex? Enter x, then y.`
            : `Hyperbola. ${plain}. What is the top vertex? Enter x, then y.`;
  const answer = ask === 0 ? [h, k] : ask === 1 ? a : ask === 2 ? focus : vertex;
  return buildProblem({
    tierId: "precalculus",
    prompt,
    answer,
    tolerance: 0,
    formatHint: ask === 0 || ask === 3 ? HINT_INTS : HINT_INT,
    given: [3, h, k, a, b, focus, horizontal ? 1 : 0, ask],
    tex:
      ask === 0
        ? `${tex}\n\\text{center} = ?`
        : ask === 1
          ? `${tex}\n\\text{vertex distance} = ?`
          : ask === 2
            ? `${tex}\n\\text{focus distance} = ?`
            : `${tex}\n\\text{vertex} = ?`,
    visual: card("hyperbola", [plain]),
  });
}

function parabolaParam(rng: Rng, late: boolean): Problem {
  const h = rng.int(-5, 5);
  const k = rng.int(-5, 5);
  const p = nonzero(rng, -4, 4);
  const vertical = rng.int(0, 1) === 1;
  const ask = late ? rng.int(1, 2) : 0;
  const left = squaredShift(vertical ? "x" : "y", vertical ? h : k);
  const right = scaledLinear(4 * p, vertical ? "y" : "x", vertical ? k : h);
  const plain = `${left.plain} = ${right.plain}`;
  const tex = `${left.tex} = ${right.tex}`;
  const focusPoint = vertical ? [h, k + p] : [h + p, k];
  const directrix = vertical ? k - p : h - p;
  const prompt =
    ask === 0
      ? `Parabola. ${plain}. What is the vertex? Enter the x-coordinate, then the y-coordinate.`
      : ask === 1
        ? `Parabola. ${plain}. What is the focus? Enter the x-coordinate, then the y-coordinate.`
        : vertical
          ? `Parabola. ${plain}. The directrix is horizontal. What is its y-value?`
          : `Parabola. ${plain}. The directrix is vertical. What is its x-value?`;
  const answer = ask === 0 ? [h, k] : ask === 1 ? focusPoint : directrix;
  return buildProblem({
    tierId: "precalculus",
    prompt,
    answer,
    tolerance: 0,
    formatHint: ask === 2 ? HINT_INT : HINT_INTS,
    given: [4, h, k, p, vertical ? 1 : 0, ask],
    tex: ask === 0 ? `${tex}\n\\text{vertex} = ?` : ask === 1 ? `${tex}\n\\text{focus} = ?` : `${tex}\n\\text{directrix} = ?`,
    visual: card("parabola", [plain]),
  });
}

export function makePrecalculus(rng: Rng, solved = 0): Problem {
  const band = bandFor(solved);
  const classic = [arithmeticSequence, geometricSequence, composition, averageRate, radians];
  if (band === "early") return rng.pick([...classic, powerOfI, modulus, identifyPlain])(rng);
  if (band === "mid") {
    return rng.pick([
      ...classic,
      powerOfI,
      modulus,
      multiply,
      divide,
      identifyPlain,
      circleParam,
      (draw: Rng) => ellipseParam(draw, false),
      (draw: Rng) => hyperbolaParam(draw, false),
      (draw: Rng) => parabolaParam(draw, false),
    ])(rng);
  }
  return rng.pick([
    arithmeticSequence,
    geometricSequence,
    composition,
    powerOfI,
    multiply,
    divide,
    argumentOf,
    polarToRect,
    deMoivre,
    identifyRotated,
    circleParam,
    (draw: Rng) => ellipseParam(draw, true),
    (draw: Rng) => hyperbolaParam(draw, true),
    (draw: Rng) => parabolaParam(draw, true),
  ])(rng);
}
