import type { Rng } from "../rng";
import type { Problem, Pt } from "../types";
import { HINT_INT, HINT_INTS, buildProblem, hideAnswer } from "./format";
import { makeFourier } from "./fourier";
import { bandFor } from "./support";

function ofY(slope: (y: number) => number): (x: number, y: number) => number {
  return (x, y) => slope(y) + x * 0;
}

function slopeMarks(
  field: (x: number, y: number) => number,
  prompt: string,
  answers: readonly number[],
): { x: number; y: number; slope: number }[] {
  const marks = [];
  for (const x of [-1, 0, 1, 2]) {
    for (const y of [-1, 0, 1, 2]) {
      marks.push({
        x: hideAnswer(x, prompt, answers),
        y: hideAnswer(y, prompt, answers),
        slope: hideAnswer(field(x, y), prompt, answers),
      });
    }
  }
  return marks;
}

function samples(
  fn: (t: number) => number,
  hi: number,
  prompt: string,
  answers: readonly number[],
): Pt[] {
  const points: Pt[] = [];
  for (let i = 0; i <= 8; i += 1) {
    const t = (hi * i) / 8;
    points.push({ x: hideAnswer(t, prompt, answers), y: hideAnswer(fn(t), prompt, answers) });
  }
  return points;
}

function tail(coeff: number, body: string): string {
  if (coeff === 0) return "";
  const mag = Math.abs(coeff);
  const piece = mag === 1 ? body : `${mag}${body}`;
  return coeff > 0 ? ` + ${piece}` : ` - ${piece}`;
}

function odeEquation(b: number, c: number): string {
  return `y''${tail(b, "y'")}${tail(c, "y")} = 0`;
}

function spring(): Problem["visual"] {
  return {
    kind: "levels",
    curves: [[
      { x: 0, y: 0 },
      { x: 1, y: 0.45 },
      { x: 2, y: -0.45 },
      { x: 3, y: 0.45 },
      { x: 4, y: -0.45 },
      { x: 5, y: 0 },
    ]],
    caption: "mass-spring",
  };
}

function exponential(rng: Rng): Problem {
  const k = rng.int(1, 3);
  const y0 = rng.int(1, 4);
  const answer = y0 * 2 ** k;
  const prompt = `Solve y' = ${k}y with y(0) = ${y0}. What is y(ln 2)?`;
  const answers = [answer];
  return buildProblem({
    tierId: "differential-equations",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [k, y0],
    tex: `y' = ${k}y,\\ y(0) = ${y0}\ny(\\ln 2) = ?`,
    visual: {
      kind: "slope-field",
      marks: slopeMarks(ofY((y) => k * y), prompt, answers),
      curve: samples((t) => y0 * Math.exp(k * t), 0.32, prompt, answers),
      caption: "exponential growth",
    },
  });
}

function characteristic(rng: Rng): Problem {
  const pool = [-4, -3, -2, -1, 1, 2, 3, 4];
  const left = rng.pick(pool.slice(0, -1));
  const right = rng.pick(pool.filter((value) => value > left));
  const b = -(left + right);
  const c = left * right;
  const equation = odeEquation(b, c);
  const prompt = `For ${equation}, what are the characteristic roots? Enter the smaller root first.`;
  const answers = [left, right];
  return buildProblem({
    tierId: "differential-equations",
    prompt,
    answer: answers,
    tolerance: 0,
    formatHint: HINT_INTS,
    given: [b, c],
    tex: `${equation}\nr = ?`,
    visual: {
      kind: "slope-field",
      marks: slopeMarks(ofY((y) => y), prompt, answers),
      caption: "characteristic equation",
    },
  });
}

function damping(rng: Rng): Problem {
  const mode = rng.pick(["over", "critical", "under"] as const);
  let b = 2;
  let c = 1;
  if (mode === "critical") {
    const half = rng.pick([1, 2, 3, 4]);
    b = 2 * half;
    c = half * half;
  } else if (mode === "over") {
    b = rng.pick([5, 6, 7]);
    c = rng.pick([1, 2, 3]);
  } else {
    b = rng.pick([0, 1, 2]);
    c = rng.pick([3, 4, 5, 6]);
  }
  const disc = b * b - 4 * c;
  const actual = disc > 0 ? "over" : disc === 0 ? "critical" : "under";
  if (actual !== mode) throw new Error(`damping mismatch ${mode}`);
  const equation = odeEquation(b, c);
  const prompt = `Is ${equation} overdamped, critically damped, or underdamped?`;
  return buildProblem({
    tierId: "differential-equations",
    prompt,
    answer: [],
    tolerance: 0,
    formatHint: "Enter overdamped (o), critically damped (c), or underdamped (u).",
    given: [b, c],
    choice: {
      correct: mode,
      options: [
        { token: "over", label: "overdamped", aliases: ["overdamped"], letter: "o" },
        { token: "critical", label: "critically damped", aliases: ["critical", "critically"], letter: "c" },
        { token: "under", label: "underdamped", aliases: ["underdamped"], letter: "u" },
      ],
    },
    tex: `${equation}\n\\text{overdamped (o),}\n\\text{critically damped (c),}\n\\text{or underdamped (u)?}`,
    visual: spring(),
  });
}

function equilibrium(rng: Rng): Problem {
  const level = rng.int(1, 5);
  const stable = rng.next() < 0.5;
  const correct = stable ? "stable" : "unstable";
  const formula = stable ? `${level} - y` : `y - ${level}`;
  const prompt = `For y' = ${formula}, is the equilibrium stable or unstable?`;
  return buildProblem({
    tierId: "differential-equations",
    prompt,
    answer: [],
    tolerance: 0,
    formatHint: "Enter stable (s) or unstable (u).",
    given: [level],
    choice: {
      correct,
      options: [
        { token: "stable", label: "stable", letter: "s" },
        { token: "unstable", label: "unstable", letter: "u" },
      ],
    },
    tex: `y' = ${formula}\n{\\small \\text{stable (s)} \\quad \\text{or} \\quad \\text{unstable (u)}?}`,
    visual: {
      kind: "slope-field",
      marks: slopeMarks(ofY((y) => (stable ? level - y : y - level)), prompt, []),
      caption: "equilibrium",
    },
  });
}

function euler(rng: Rng): Problem {
  const growth = rng.int(1, 3);
  const y0 = rng.int(1, 4);
  const answer = y0 * (1 + growth);
  const prompt = `Take one Euler step of size 1 for y' = ${growth}y with y(0) = ${y0}. What is the value at x = 1?`;
  return buildProblem({
    tierId: "differential-equations",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [growth, y0],
    tex: `y' = ${growth}y,\\ y(0) = ${y0},\\ h = 1\ny_1 = ?`,
    visual: {
      kind: "slope-field",
      marks: slopeMarks(ofY((y) => growth * y), prompt, [answer]),
      caption: "Euler step",
    },
  });
}

function integratingFactor(rng: Rng): Problem {
  const q = rng.pick([2, 4, 6]);
  const y0 = rng.pick([2, 4, 6, 8]);
  const answer = (q + y0) / 2;
  const prompt = `Solve y' + y = ${q} with y(0) = ${y0}. What is y(ln 2)?`;
  const answers = [answer];
  return buildProblem({
    tierId: "differential-equations",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [q, y0],
    tex: `y' + y = ${q},\\ y(0) = ${y0}\ny(\\ln 2) = ?`,
    visual: {
      kind: "slope-field",
      marks: slopeMarks(ofY((y) => q - y), prompt, answers),
      curve: samples((t) => q + (y0 - q) * Math.exp(-t), 0.3, prompt, answers),
      caption: "integrating factor",
    },
  });
}

function laplace(rng: Rng): Problem {
  const s = rng.pick([2, 3, 4]);
  const answer = rng.pick([1, 2, 3, 5].filter((value) => value !== s));
  const constant = s * answer;
  const prompt = `What is the Laplace transform of the constant ${constant}, evaluated at s = ${s}?`;
  const answers = [answer];
  return buildProblem({
    tierId: "differential-equations",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [constant, s],
    tex: `\\mathcal{L}\\{${constant}\\}(${s}) = ?`,
    visual: {
      kind: "plot",
      points: [0, 1, 2, 3].map((x) => ({
        x: hideAnswer(x, prompt, answers),
        y: hideAnswer(constant, prompt, answers),
      })),
      caption: "constant function",
    },
  });
}

export function makeDifferentialEquations(rng: Rng, solved = 0): Problem {
  const band = bandFor(solved);
  const fourier = (draw: Rng) => makeFourier(draw, band);
  return rng.pick([
    exponential,
    characteristic,
    damping,
    equilibrium,
    euler,
    integratingFactor,
    laplace,
    fourier,
  ])(rng);
}
