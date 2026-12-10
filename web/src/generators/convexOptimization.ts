import type { Rng } from "../rng";
import type { ChoiceSpec, Problem } from "../types";
import { HINT_INT, HINT_INTS, buildProblem } from "./format";
import { bandFor, yesNo } from "./support";

const TIER = "convex-optimization" as const;
const SHAPE_OPTIONS = "\\text{(v) convex} \\qquad \\text{(c) concave} \\qquad \\text{(n) neither}";
const YES_NO = "\\text{(y) yes} \\qquad \\text{(n) no}";

function ask(problem: Omit<Problem, "tierId" | "tolerance" | "visual">): Problem {
  // No visual: tex states the whole question.
  return buildProblem({ tolerance: 0, ...problem, tierId: TIER });
}

const SHAPE: ChoiceSpec = {
  correct: "convex",
  options: [
    { token: "convex", label: "convex", letter: "v" },
    { token: "concave", label: "concave", letter: "c" },
    { token: "neither", label: "neither", letter: "n" },
  ],
};

/** `3x^2`, `- y^2`, `+ 2xy`; the first term has no leading plus. */
function term(coeff: number, body: string, first: boolean): string {
  if (coeff === 0) return "";
  const size = Math.abs(coeff) === 1 && body !== "" ? "" : String(Math.abs(coeff));
  if (first) return `${coeff < 0 ? "-" : ""}${size}${body}`;
  return ` ${coeff < 0 ? "-" : "+"} ${size}${body}`;
}

function polynomial(terms: readonly (readonly [number, string])[]): string {
  let out = "";
  for (const [coeff, body] of terms) out += term(coeff, body, out === "");
  return out || "0";
}

/** Plain-text form of a tex polynomial, for the stored prompt. */
function plain(tex: string): string {
  return tex.replace(/[{}]/g, "");
}

// ---------- convexity ----------

function secondDerivative(rng: Rng): Problem {
  const kind = rng.pick(["convex", "concave", "neither"] as const);
  const lead = rng.int(1, 4);
  const linear = rng.int(-5, 5);
  const constant = rng.int(-4, 4);
  const f =
    kind === "neither"
      ? polynomial([
          [rng.pick([1, -1, 2]), "t^{3}"],
          [linear, "t"],
          [constant, ""],
        ])
      : polynomial([
          [kind === "convex" ? lead : -lead, "t^{2}"],
          [linear, "t"],
          [constant, ""],
        ]);
  return ask({
    prompt: `f(t) = ${plain(f)} on all of R. Is f convex, concave, or neither?`,
    answer: [],
    formatHint: "Enter convex (v), concave (c), or neither (n).",
    choice: { ...SHAPE, correct: kind },
    given: [lead, linear, constant],
    tex: `f(t) = ${f} \\quad \\text{on } \\mathbb{R}\n\\text{Is } f \\text{ convex, concave, or neither?}\n${SHAPE_OPTIONS}`,
  });
}

function hessian(rng: Rng): Problem {
  let a = 0;
  let b = 0;
  let c = 0;
  for (let attempt = 0; attempt < 20 && a === 0 && b === 0 && c === 0; attempt += 1) {
    a = rng.int(-2, 2);
    b = rng.int(-2, 2);
    c = rng.int(-2, 2);
  }
  if (a === 0 && b === 0 && c === 0) a = 1;
  // Hessian [[2a, c], [c, 2b]]: convex when positive semidefinite, concave when negative semidefinite.
  const det = 4 * a * b - c * c;
  const correct = det >= 0 && a >= 0 && b >= 0 ? "convex" : det >= 0 && a <= 0 && b <= 0 ? "concave" : "neither";
  const f = polynomial([
    [a, "x^{2}"],
    [c, "xy"],
    [b, "y^{2}"],
  ]);
  return ask({
    prompt: `f(x, y) = ${plain(f)}. Is f convex, concave, or neither?`,
    answer: [],
    formatHint: "Enter convex (v), concave (c), or neither (n).",
    choice: { ...SHAPE, correct },
    given: [a, b, c],
    tex: `f(x, y) = ${f}\n\\text{Is } f \\text{ convex, concave, or neither on } \\mathbb{R}^{2}\\text{?}\n${SHAPE_OPTIONS}`,
  });
}

function jensen(rng: Rng): Problem {
  const x = rng.int(-4, 4);
  const y = x + 2 * rng.pick([-3, -2, -1, 1, 2, 3]);
  // For t^2 the Jensen gap is ((y - x) / 2)^2.
  return ask({
    prompt: `f(t) = t^2, x = ${x}, y = ${y}. What is (f(x) + f(y)) / 2 - f((x + y) / 2)?`,
    answer: ((y - x) / 2) ** 2,
    formatHint: HINT_INT,
    given: [x, y],
    tex: `f(t) = t^{2},\\quad x = ${x},\\quad y = ${y}\n\\frac{f(x) + f(y)}{2} - f\\!\\left(\\frac{x + y}{2}\\right) = ?`,
  });
}

// ---------- gradient descent ----------

function stepToRoot(rng: Rng): Problem {
  const curve = rng.pick([1, 2, 4]);
  const rate = rng.pick([1, 2, 4]); // step size is 1 / rate
  const center = rng.int(-3, 5);
  // A start 4k away keeps x1 an integer for every curve and step size here.
  const start = center + 4 * rng.pick([-2, -1, 1, 2]);
  const next = start - (curve / rate) * (start - center);
  const shape = curve === 2 ? "" : `\\tfrac{${curve}}{2}`;
  const shift = center === 0 ? "x" : `x ${center < 0 ? "+" : "-"} ${Math.abs(center)}`;
  const step = rate === 1 ? "1" : `1/${rate}`;
  return ask({
    prompt: `f(x) = (${curve}/2)(${shift})^2. Start at x0 = ${start} with step size ${step}. What is x1 after one gradient step?`,
    answer: next,
    formatHint: HINT_INT,
    given: [curve, center, start, rate],
    tex: `f(x) = ${shape}(${shift})^{2},\\quad x_0 = ${start},\\quad \\alpha = ${rate === 1 ? "1" : `\\tfrac{1}{${rate}}`}\nx_1 = x_0 - \\alpha f'(x_0) = ?`,
  });
}

function stepPlane(rng: Rng): Problem {
  const a = rng.pick([1, 2]);
  const b = rng.pick([1, 2]);
  const x = rng.pick([-4, -2, 2, 4, 6]);
  const y = rng.pick([-4, -2, 2, 4, 6]);
  // alpha = 1/4: each coordinate becomes (1 - coeff / 2) times itself.
  const f = polynomial([
    [a, "x^{2}"],
    [b, "y^{2}"],
  ]);
  return ask({
    prompt: `f(x, y) = ${plain(f)}. Start at (${x}, ${y}) with step size 1/4. Enter the new x and the new y.`,
    answer: [x - (2 * a * x) / 4, y - (2 * b * y) / 4],
    formatHint: HINT_INTS,
    given: [a, b, x, y],
    tex: `f(x, y) = ${f},\\quad (x_0, y_0) = (${x}, ${y}),\\quad \\alpha = \\tfrac{1}{4}\n(x_1, y_1) = (x_0, y_0) - \\alpha \\nabla f(x_0, y_0) = ?`,
  });
}

// ---------- constraints ----------

function lagrangeLambda(rng: Rng): Problem {
  const [a, b] = rng.pick([
    [1, 1],
    [1, -1],
    [1, 2],
    [2, 1],
    [1, 3],
    [3, -1],
  ] as const);
  const norm = a * a + b * b;
  const lambda = rng.pick([-4, -2, 2, 4, 6]);
  // 2x = lambda a and 2y = lambda b, so a x + b y = lambda (a^2 + b^2) / 2.
  const level = (lambda * norm) / 2;
  const askPoint = rng.next() < 0.5;
  const constraint = `${term(a, "x", true)}${term(b, "y", false)} = ${level}`;
  return ask({
    prompt: askPoint
      ? `Minimize x^2 + y^2 subject to ${constraint}. Enter the minimizer x, y.`
      : `Minimize x^2 + y^2 subject to ${constraint}, with grad f = lambda grad g. What is lambda?`,
    answer: askPoint ? [(lambda * a) / 2, (lambda * b) / 2] : lambda,
    formatHint: askPoint ? HINT_INTS : HINT_INT,
    given: [a, b, level],
    tex: askPoint
      ? `\\min\\ x^{2} + y^{2} \\quad \\text{subject to } ${constraint}\n(x^{*}, y^{*}) = ?`
      : `\\min\\ x^{2} + y^{2} \\quad \\text{subject to } ${constraint}\n\\nabla f = \\lambda \\nabla g \\text{ at the minimizer}\n\\lambda = ?`,
  });
}

function projectLine(rng: Rng): Problem {
  const p = rng.int(-3, 4);
  const q = rng.int(-3, 4);
  let level = rng.int(-4, 6);
  if ((level - p - q) % 2 !== 0) level += 1;
  // Closest point of x + y = level to (p, q) moves along (1, 1).
  const shift = (level - p - q) / 2;
  const square = (name: string, value: number) => (value === 0 ? `${name}^{2}` : `(${name} ${value < 0 ? "+" : "-"} ${Math.abs(value)})^{2}`);
  return ask({
    prompt: `Minimize ${plain(square("x", p))} + ${plain(square("y", q))} subject to x + y = ${level}. Enter the minimizer x, y.`,
    answer: [p + shift, q + shift],
    formatHint: HINT_INTS,
    given: [p, q, level],
    tex: `\\min\\ ${square("x", p)} + ${square("y", q)} \\quad \\text{subject to } x + y = ${level}\n(x^{*}, y^{*}) = ?`,
  });
}

function projectInterval(rng: Rng): Problem {
  const lo = rng.int(-3, 2);
  const hi = lo + rng.int(2, 5);
  const side = rng.pick(["below", "above", "inside"] as const);
  const point = side === "below" ? lo - rng.int(1, 4) : side === "above" ? hi + rng.int(1, 4) : rng.int(lo, hi);
  return ask({
    prompt: `Project x = ${point} onto the interval [${lo}, ${hi}]. What is the projected x?`,
    answer: Math.min(hi, Math.max(lo, point)),
    formatHint: HINT_INT,
    given: [point, lo, hi],
    tex: `C = [${lo}, ${hi}],\\quad x = ${point}\n\\operatorname{proj}_{C}(x) = ?`,
  });
}

function projectSquare(rng: Rng): Problem {
  const cap = rng.int(1, 4);
  const x = rng.int(-3, cap + 3);
  const y = rng.int(-3, cap + 3);
  const clamp = (value: number) => Math.min(cap, Math.max(0, value));
  return ask({
    prompt: `Project the point (${x}, ${y}) onto the square [0, ${cap}] x [0, ${cap}]. Enter the projected x and y.`,
    answer: [clamp(x), clamp(y)],
    formatHint: HINT_INTS,
    given: [x, y, cap],
    tex: `C = [0, ${cap}] \\times [0, ${cap}],\\quad \\mathbf{p} = (${x}, ${y})\n\\operatorname{proj}_{C}(\\mathbf{p}) = ?`,
  });
}

function shifted(name: string, value: number): string {
  return value === 0 ? name : `${name} ${value < 0 ? "+" : "-"} ${Math.abs(value)}`;
}

function kkt(rng: Rng): Problem {
  const wall = rng.int(-2, 3);
  const free = wall + rng.int(1, 4);
  return ask({
    prompt: `Minimize (${shifted("x", free)})^2 subject to x at most ${wall}. With the Lagrangian (${shifted("x", free)})^2 + lambda (${shifted("x", wall)}), what is lambda at the solution?`,
    answer: 2 * (free - wall),
    formatHint: HINT_INT,
    given: [free, wall],
    tex: `\\min\\ (${shifted("x", free)})^{2} \\quad \\text{subject to } x \\le ${wall}\nL = (${shifted("x", free)})^{2} + \\lambda (${shifted("x", wall)}),\\quad \\lambda \\ge 0\n\\lambda^{*} = ?`,
  });
}

function activeChoice(rng: Rng): Problem {
  const wall = rng.int(-2, 3);
  const active = rng.next() < 0.5;
  const free = active ? wall + rng.int(1, 4) : wall - rng.int(1, 4);
  return ask({
    prompt: `Minimize (${shifted("x", free)})^2 subject to x at most ${wall}. At the solution, is the inequality active?`,
    answer: [],
    formatHint: "Enter yes (y) or no (n).",
    choice: yesNo(active ? "yes" : "no"),
    given: [free, wall],
    tex: `\\min\\ (${shifted("x", free)})^{2} \\quad \\text{subject to } x \\le ${wall}\n\\text{Is the constraint active at the solution?}\n${YES_NO}`,
  });
}

export function makeConvexOptimization(rng: Rng, solved = 0): Problem {
  const band = bandFor(solved);
  if (band === "early") return rng.pick([secondDerivative, stepToRoot, projectInterval, jensen])(rng);
  if (band === "mid") return rng.pick([stepPlane, lagrangeLambda, projectSquare, projectLine, activeChoice])(rng);
  return rng.pick([hessian, kkt, lagrangeLambda, projectLine, stepToRoot, activeChoice])(rng);
}
