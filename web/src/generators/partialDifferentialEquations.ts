import type { Rng } from "../rng";
import type { ChoiceSpec, Problem } from "../types";
import { HINT_INT, buildProblem } from "./format";
import { bandFor, yesNo, type Band } from "./support";

const TIER = "partial-differential-equations" as const;
const YESNO = "Enter yes (y) or no (n).";
const CLASS_HINT = "Enter elliptic (e), parabolic (p), or hyperbolic (h).";

type Kind = "elliptic" | "parabolic" | "hyperbolic";

function ask(problem: Omit<Problem, "tierId" | "tolerance" | "visual">): Problem {
  return buildProblem({ tolerance: 0, ...problem, tierId: TIER });
}

function halfSine(mode: number): number {
  const turn = mode % 4;
  if (turn === 1) return 1;
  if (turn === 3) return -1;
  return 0;
}

function sineBody(mode: number): string {
  return mode === 1 ? "sin(pi x / L)" : `sin(${mode} pi x / L)`;
}

function signedTerm(coeff: number, body: string): string {
  const mag = Math.abs(coeff);
  const core = mag === 1 ? body : `${mag} ${body}`;
  return coeff < 0 ? `-${core}` : core;
}

function sumTerms(parts: readonly string[]): string {
  return parts
    .map((part, index) => {
      if (index === 0) return part;
      return part.startsWith("-") ? ` - ${part.slice(1)}` : ` + ${part}`;
    })
    .join("");
}

function pdeTerm(coeff: number, body: string): string {
  if (coeff === 0) return "";
  return signedTerm(coeff, body);
}

function equation(a: number, b: number, c: number): string {
  const parts = [pdeTerm(a, "u_xx"), pdeTerm(b, "u_xy"), pdeTerm(c, "u_yy")].filter((part) => part !== "");
  return `${sumTerms(parts)} = 0`;
}

function kindOf(a: number, b: number, c: number): Kind {
  const discriminant = b * b - 4 * a * c;
  if (discriminant > 0) return "hyperbolic";
  if (discriminant < 0) return "elliptic";
  return "parabolic";
}

function classChoice(correct: Kind): ChoiceSpec {
  return {
    correct,
    options: [
      { token: "elliptic", label: "elliptic", letter: "e" },
      { token: "parabolic", label: "parabolic", letter: "p" },
      { token: "hyperbolic", label: "hyperbolic", letter: "h" },
    ],
  };
}

/** B^2 - 4AC picks elliptic, parabolic, or hyperbolic. */
function classification(rng: Rng): Problem {
  const roll = rng.int(0, 2);
  const scale = rng.int(1, 3);
  const a = roll === 1 ? scale : rng.int(1, 3);
  const b = roll === 0 ? 0 : roll === 1 ? 2 * scale : rng.int(0, 2);
  const c = roll === 1 ? scale : roll === 0 ? rng.int(1, 3) : -rng.int(1, 3);
  const kind = kindOf(a, b, c);
  return ask({
    prompt: `Classification. The equation is ${equation(a, b, c)}. Is it elliptic, parabolic, or hyperbolic?`,
    answer: [],
    formatHint: CLASS_HINT,
    choice: classChoice(kind),
    given: [a, b, c],
    tex: "\\text{type?}",
  });
}

/** Fourier sine coefficient, or the top-side value halfway across. */
function laplace(rng: Rng, band: Band): Problem {
  if (band === "late") {
    const coeff = rng.int(1, 6);
    const mode = [1, 3, 5][rng.int(0, 2)] ?? 1;
    return ask({
      prompt: `Laplace. The top side is ${signedTerm(coeff, sineBody(mode))} and the other sides are 0. Halfway across the top, what is the value?`,
      answer: coeff * halfSine(mode),
      formatHint: HINT_INT,
      given: [coeff, mode],
      tex: "u = ?",
    });
  }
  if (band === "mid") {
    const first = rng.int(1, 5);
    const firstMode = rng.int(1, 3);
    let secondMode = rng.int(1, 4);
    if (secondMode === firstMode) secondMode = firstMode + 1;
    const second = rng.int(1, 5);
    const mode = rng.int(0, 1) === 0 ? firstMode : secondMode;
    const answer = (mode === firstMode ? first : 0) + (mode === secondMode ? second : 0);
    const top = sumTerms([signedTerm(first, sineBody(firstMode)), signedTerm(second, sineBody(secondMode))]);
    return ask({
      prompt: `Laplace. The top side is ${top} and the other sides are 0. What is the Fourier sine coefficient of ${sineBody(mode)}?`,
      answer,
      formatHint: HINT_INT,
      given: [first, firstMode, second, secondMode, mode],
      tex: "b = ?",
    });
  }
  const coeff = rng.int(1, 6);
  const mode = rng.int(1, 4);
  return ask({
    prompt: `Laplace. The top side is ${signedTerm(coeff, sineBody(mode))} and the other sides are 0. What is the Fourier sine coefficient of ${sineBody(mode)}?`,
    answer: coeff,
    formatHint: HINT_INT,
    given: [coeff, mode],
    tex: "b = ?",
  });
}

/** Temperature at time 0, or the exponential decay rate of one mode. */
function heat(rng: Rng, band: Band): Problem {
  if (band === "early") {
    const coeff = rng.int(1, 5);
    const mode = rng.int(1, 4);
    const factor = halfSine(mode);
    const wave = mode === 1 ? "sin(x)" : `sin(${mode} x)`;
    return ask({
      prompt: `Heat. The initial temperature on a bar of length pi is ${signedTerm(coeff, wave)}. At time 0 and x = pi/2, what is the temperature?`,
      answer: coeff * factor,
      formatHint: HINT_INT,
      given: [coeff, mode],
      tex: "u = ?",
    });
  }
  const diffusion = rng.int(1, band === "mid" ? 3 : 5);
  const mode = rng.int(1, band === "mid" ? 4 : 6);
  return ask({
    prompt: `Heat. A bar of length pi has diffusion constant ${diffusion} and ends held at 0. Mode ${mode} decays like e to the -r t. What is r?`,
    answer: diffusion * mode * mode,
    formatHint: HINT_INT,
    given: [diffusion, mode],
    tex: "r = ?",
  });
}

/** Fundamental angular frequency, or the frequency of mode n, on a string of length pi. */
function wave(rng: Rng, band: Band): Problem {
  const speed = rng.int(1, band === "late" ? 6 : 4);
  if (band === "late") {
    const mode = rng.int(1, 5);
    return ask({
      prompt: `Wave. A string of length pi has wave speed ${speed} and fixed ends. What is the angular frequency of mode ${mode}?`,
      answer: speed * mode,
      formatHint: HINT_INT,
      given: [speed, mode],
      tex: "\\omega = ?",
    });
  }
  return ask({
    prompt: `Wave. A string of length pi has wave speed ${speed} and fixed ends. What is the fundamental angular frequency?`,
    answer: speed,
    formatHint: HINT_INT,
    given: [speed],
    tex: "\\omega = ?",
  });
}

/** Separation constant n^2, or a yes/no check that the product solves the heat equation. */
function separation(rng: Rng, band: Band): Problem {
  const mode = rng.int(1, band === "late" ? 5 : 3);
  if (band === "late") {
    const match = rng.int(0, 1) === 1;
    const rate = match ? mode * mode : mode * mode + rng.int(1, 3);
    const wave = mode === 1 ? "sin(x)" : `sin(${mode} x)`;
    return ask({
      prompt: `Separation. Does ${wave} times e to the -${rate} t satisfy u_t = u_xx?`,
      answer: [],
      formatHint: YESNO,
      choice: yesNo(match ? "yes" : "no"),
      given: [mode, rate],
      tex: "\\text{solves?}",
    });
  }
  return ask({
    prompt: `Separation. A product solution of u_t = u_xx uses ${mode === 1 ? "sin(x)" : `sin(${mode} x)`} for the spatial factor. What is the positive separation constant?`,
    answer: mode * mode,
    formatHint: HINT_INT,
    given: [mode],
    tex: "\\lambda = ?",
  });
}

export function makePartialDifferentialEquations(rng: Rng, solved: number): Problem {
  const band = bandFor(solved);
  if (band === "early") {
    const topic = rng.int(0, 2);
    if (topic === 0) return classification(rng);
    if (topic === 1) return laplace(rng, band);
    return heat(rng, band);
  }
  if (band === "mid") {
    const topic = rng.int(0, 2);
    if (topic === 0) return laplace(rng, band);
    if (topic === 1) return wave(rng, band);
    return separation(rng, band);
  }
  const topic = rng.int(0, 4);
  if (topic === 0) return classification(rng);
  if (topic === 1) return laplace(rng, band);
  if (topic === 2) return heat(rng, band);
  if (topic === 3) return wave(rng, band);
  return separation(rng, band);
}
