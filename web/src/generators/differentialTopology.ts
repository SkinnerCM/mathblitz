import type { Rng } from "../rng";
import type { ChoiceSpec, Problem } from "../types";
import { HINT_INT, buildProblem } from "./format";
import { bandFor, type Band } from "./support";

const TIER = "differential-topology" as const;

function ask(problem: Omit<Problem, "tierId" | "tolerance" | "visual">): Problem {
  return buildProblem({ tolerance: 0, ...problem, tierId: TIER });
}

const CRITICAL: ChoiceSpec = {
  correct: "min",
  options: [
    { token: "min", label: "min", letter: "i" },
    { token: "max", label: "max", letter: "a" },
    { token: "saddle", label: "saddle", letter: "s" },
  ],
};

const REGULAR: ChoiceSpec = {
  correct: "smooth",
  options: [
    { token: "smooth", label: "smooth", letter: "s" },
    { token: "c1", label: "C1", letter: "d" },
    { token: "continuous", label: "continuous", letter: "c" },
  ],
};

type Critical = "min" | "max" | "saddle";
type Regularity = "smooth" | "c1" | "continuous";

function classify(fxx: number, fyy: number, fxy: number): Critical {
  const determinant = fxx * fyy - fxy * fxy;
  if (determinant < 0) return "saddle";
  return fxx > 0 ? "min" : "max";
}

function tangent(rng: Rng, band: Band): Problem {
  if (band === "early") {
    const along = rng.int(1, 5);
    const across = rng.int(1, 5);
    return ask({
      prompt: `Tangent. The surface is r(u, v) = (${along} u, ${across} v, 0). What is the first component of the partial derivative with respect to u?`,
      answer: along,
      formatHint: HINT_INT,
      given: [along, across],
      tex: `r(u, v) = (${along} u, ${across} v, 0)\n\\partial_{u} r \\text{ first component} = ?`,
    });
  }
  if (band === "mid") {
    const u = rng.int(-3, 4);
    const v = rng.int(-3, 4);
    const alongU = rng.next() < 0.5;
    return ask({
      prompt: `Tangent. The surface is r(u, v) = (u, v, u v). At u = ${u} and v = ${v}, what is the third component of the partial derivative with respect to ${alongU ? "u" : "v"}?`,
      answer: alongU ? v : u,
      formatHint: HINT_INT,
      given: [u, v, alongU ? 1 : 2],
      tex: `r(u, v) = (u, v, uv),\\quad (u, v) = (${u}, ${v})\n\\partial_{${alongU ? "u" : "v"}} r \\text{ third component} = ?`,
    });
  }
  const scale = rng.int(1, 4);
  const u = rng.int(-3, 4);
  return ask({
    prompt: `Tangent. The surface is r(u, v) = (u, v, ${scale} u^2). At u = ${u}, what is the third component of the partial derivative with respect to u?`,
    answer: 2 * scale * u,
    formatHint: HINT_INT,
    given: [scale, u],
    tex: `r(u, v) = (u, v, ${scale} u^{2}),\\quad u = ${u}\n\\partial_{u} r \\text{ third component} = ?`,
  });
}

function criticalPoint(rng: Rng, band: Band): Problem {
  let fxx: number;
  let fyy: number;
  let fxy: number;
  if (band === "late") {
    fxy = rng.pick([-2, -1, 1, 2]);
    fxx = rng.int(1, 4) * rng.pick([-1, 1]);
    fyy = rng.int(1, 4) * rng.pick([-1, 1]);
    if (fxx * fyy - fxy * fxy === 0) fyy += fyy > 0 ? 1 : -1;
  } else if (band === "mid") {
    fxy = 0;
    fxx = rng.int(1, 5);
    fyy = -rng.int(1, 5);
    if (rng.next() < 0.5) {
      fxx = -fxx;
      fyy = -fyy;
    }
  } else {
    fxy = 0;
    const sign = rng.next() < 0.5 ? 1 : -1;
    fxx = sign * rng.int(1, 5);
    fyy = sign * rng.int(1, 5);
  }
  const kind = classify(fxx, fyy, fxy);
  return ask({
    prompt: `Critical point. At the only critical point, f xx = ${fxx}, f yy = ${fyy}, and f xy = ${fxy}. A positive Hessian determinant with f xx positive is a min, a positive determinant with f xx negative is a max, and a negative determinant is a saddle. The determinant is f xx times f yy minus f xy squared. Which is it?`,
    answer: [],
    formatHint: "Enter min (i), max (a), or saddle (s).",
    choice: { ...CRITICAL, correct: kind },
    given: [fxx, fyy, fxy],
    tex: `f_{xx} = ${fxx},\\quad f_{yy} = ${fyy},\\quad f_{xy} = ${fxy}\n\\text{min, max, or saddle?}`,
  });
}

function height(_rng: Rng, band: Band): Problem {
  if (band === "early") {
    return ask({
      prompt: "Height. On the circle, h = sin t for t from 0 up to but not including 2 pi. The derivative is cos t. How many zeros does that derivative have in the interval?",
      answer: 2,
      formatHint: HINT_INT,
      given: [2],
      tex: "h = \\sin t,\\quad t \\in [0, 2\\pi)\n\\text{number of zeros of }\\cos t = ?",
    });
  }
  if (band === "mid") {
    return ask({
      prompt: "Height. On the sphere, h = cos p for p from 0 to pi inclusive. The derivative is -sin p. How many zeros does sin p have in that interval?",
      answer: 2,
      formatHint: HINT_INT,
      given: [2],
      tex: "h = \\cos p,\\quad p \\in [0, \\pi]\n\\text{number of zeros of }\\sin p = ?",
    });
  }
  return ask({
    prompt: "Height. On the torus, h = cos t + cos s. Each angle runs from 0 up to but not including 2 pi. The partial derivatives are -sin t and -sin s. How many critical points are there?",
    answer: 4,
    formatHint: HINT_INT,
    given: [4],
    tex: "h = \\cos t + \\cos s\n\\text{number of critical points} = ?",
  });
}

function regularity(rng: Rng, band: Band): Problem {
  const item: { formula: string; tex: string; kind: Regularity } = band === "early"
    ? rng.pick([
      { formula: "f(x) = x^2", tex: "f(x) = x^{2}", kind: "smooth" },
      { formula: "f(x) = |x|", tex: "f(x) = \\lvert x \\rvert", kind: "continuous" },
    ])
    : band === "mid"
      ? { formula: "f(x) = x|x|", tex: "f(x) = x\\lvert x \\rvert", kind: "c1" }
      : rng.pick([
        { formula: "F(x) = (x, x^2)", tex: "F(x) = (x, x^{2})", kind: "smooth" },
        { formula: "F(x) = (x, |x|)", tex: "F(x) = (x, \\lvert x \\rvert)", kind: "continuous" },
        { formula: "F(x) = (x, x|x|)", tex: "F(x) = (x, x\\lvert x \\rvert)", kind: "c1" },
      ]);
  return ask({
    prompt: `Regularity. ${item.formula}. Pick the strongest label that applies. Smooth means derivatives of every order. C1 means the first derivative exists and is continuous, but not every higher derivative does. Continuous means the map has no derivative at some point. Which is it?`,
    answer: [],
    formatHint: "Enter smooth (s), C1 (d), or continuous (c).",
    choice: { ...REGULAR, correct: item.kind },
    given: [item.kind === "smooth" ? 2 : item.kind === "c1" ? 1 : 0],
    tex: `${item.tex}\n\\text{smooth, C1, or continuous?}`,
  });
}

function degree(rng: Rng, band: Band): Problem {
  if (band === "late") {
    const first = rng.int(-3, 3) || 1;
    const second = rng.int(-3, 3) || -1;
    return ask({
      prompt: `Degree. A circle map of degree ${first} is followed by a circle map of degree ${second}. The degree of a composition is the product of the degrees. What is the degree of the composition?`,
      answer: first * second,
      formatHint: HINT_INT,
      given: [first, second],
      tex: `\\deg = ${first},\\quad \\deg = ${second}\n\\deg(g \\circ f) = ?`,
    });
  }
  const winding = band === "early" ? rng.int(1, 5) : -rng.int(1, 4);
  return ask({
    prompt: `Degree. The circle map sends angle t to ${winding} t. The degree is that coefficient of t. What is the degree?`,
    answer: winding,
    formatHint: HINT_INT,
    given: [winding],
    tex: `t \\mapsto ${winding} t\n\\deg = ?`,
  });
}

function zeros(rng: Rng, band: Band): Problem {
  if (band === "early") {
    if (rng.next() < 0.5) {
      const level = rng.int(1, 5);
      return ask({
        prompt: `Vector field. On the line, v(x) = ${level}. How many zeros does it have?`,
        answer: 0,
        formatHint: HINT_INT,
        given: [level],
        tex: `v(x) = ${level}\n\\text{number of zeros} = ?`,
      });
    }
    const slope = rng.int(1, 4);
    const intercept = rng.int(-4, 4);
    return ask({
      prompt: `Vector field. On the line, v(x) = ${slope} x + ${intercept}. How many zeros does it have?`,
      answer: 1,
      formatHint: HINT_INT,
      given: [slope, intercept],
      tex: `v(x) = ${slope} x + ${intercept}\n\\text{number of zeros} = ?`,
    });
  }
  if (band === "mid") {
    const kind = rng.int(0, 2);
    if (kind === 0) {
      return ask({
        prompt: "Vector field. On the line, v(x) = x^2 + 1. How many real zeros does it have?",
        answer: 0,
        formatHint: HINT_INT,
        given: [1, 0, 1],
        tex: "v(x) = x^{2} + 1\n\\text{number of real zeros} = ?",
      });
    }
    const left = rng.int(-3, 2);
    const right = left + rng.int(1, 4);
    if (kind === 1) {
      return ask({
        prompt: `Vector field. On the line, v(x) = (x - ${left})^2. How many distinct real zeros does it have?`,
        answer: 1,
        formatHint: HINT_INT,
        given: [left],
        tex: `v(x) = (x - ${left})^{2}\n\\text{number of distinct real zeros} = ?`,
      });
    }
    return ask({
      prompt: `Vector field. On the line, v(x) = (x - ${left})(x - ${right}). How many distinct real zeros does it have?`,
      answer: 2,
      formatHint: HINT_INT,
      given: [left, right],
      tex: `v(x) = (x - ${left})(x - ${right})\n\\text{number of distinct real zeros} = ?`,
    });
  }
  if (rng.next() < 0.5) {
    const first = rng.int(1, 4);
    return ask({
      prompt: `Vector field. On the plane, F = (${first}, y). How many zeros does it have?`,
      answer: 0,
      formatHint: HINT_INT,
      given: [first],
      tex: `F = (${first}, y)\n\\text{number of zeros} = ?`,
    });
  }
  const x0 = rng.int(-3, 3);
  const y0 = rng.int(-3, 3);
  return ask({
    prompt: `Vector field. On the plane, F = (x - ${x0}, y - ${y0}). How many zeros does it have?`,
    answer: 1,
    formatHint: HINT_INT,
    given: [x0, y0],
    tex: `F = (x - ${x0}, y - ${y0})\n\\text{number of zeros} = ?`,
  });
}

export function makeDifferentialTopology(rng: Rng, solved = 0): Problem {
  const band: Band = bandFor(solved);
  return rng.pick([tangent, criticalPoint, height, regularity, degree, zeros])(rng, band);
}
