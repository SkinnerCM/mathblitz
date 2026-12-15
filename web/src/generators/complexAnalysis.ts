import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_INT, buildProblem } from "./format";
import { bandFor } from "./support";

const TIER = "complex-analysis" as const;

const TRIPLES: readonly (readonly [number, number, number])[] = [
  [3, 4, 5],
  [5, 12, 13],
  [6, 8, 10],
  [8, 15, 17],
  [7, 24, 25],
  [9, 40, 41],
  [20, 21, 29],
  [12, 35, 37],
  [9, 12, 15],
  [12, 16, 20],
];

export function realOnePlusI(power: number): number {
  let real = 1;
  let imag = 0;
  for (let step = 0; step < power; step += 1) {
    const nextReal = real - imag;
    const nextImag = real + imag;
    real = nextReal;
    imag = nextImag;
  }
  return real;
}

function ask(problem: Omit<Problem, "tierId" | "tolerance">): Problem {
  return buildProblem({ ...problem, tolerance: 0, tierId: TIER });
}

function complexText(real: number, imag: number): string {
  if (imag === 0) return String(real);
  const imagText = Math.abs(imag) === 1 ? "i" : `${Math.abs(imag)}i`;
  if (real === 0) return imag < 0 ? `-${imagText}` : imagText;
  return imag < 0 ? `${real} - ${imagText}` : `${real} + ${imagText}`;
}

function complexTex(real: number, imag: number): string {
  return complexText(real, imag);
}

function component(rng: Rng): number {
  return rng.int(-8, 8);
}

function sumReal(rng: Rng): Problem {
  const a = component(rng);
  const b = component(rng);
  const c = component(rng);
  const d = component(rng);
  return ask({
    prompt: `Sum real. What is the real part of (${complexText(a, b)}) + (${complexText(c, d)})?`,
    answer: a + c,
    formatHint: HINT_INT,
    given: [a, b, c, d],
    tex: `(${complexTex(a, b)}) + (${complexTex(c, d)}),\\quad \\mathrm{Re} = ?`,
  });
}

function sumImag(rng: Rng): Problem {
  const a = component(rng);
  const b = component(rng);
  const c = component(rng);
  const d = component(rng);
  return ask({
    prompt: `Sum imag. What is the imaginary part of (${complexText(a, b)}) + (${complexText(c, d)})?`,
    answer: b + d,
    formatHint: HINT_INT,
    given: [a, b, c, d],
    tex: `(${complexTex(a, b)}) + (${complexTex(c, d)}),\\quad \\mathrm{Im} = ?`,
  });
}

function conjugateImag(rng: Rng): Problem {
  const real = component(rng);
  const imag = rng.int(-9, 9);
  return ask({
    prompt: `Conjugate. What is the imaginary part of the conjugate of ${complexText(real, imag)}?`,
    answer: -imag,
    formatHint: HINT_INT,
    given: [real, imag],
    tex: `\\overline{${complexTex(real, imag)}},\\quad \\mathrm{Im} = ?`,
  });
}

function modulusProblem(rng: Rng): Problem {
  const [legA, legB, hypot] = rng.pick(TRIPLES);
  const real = legA * (rng.int(0, 1) === 1 ? -1 : 1);
  const imag = legB * (rng.int(0, 1) === 1 ? -1 : 1);
  return ask({
    prompt: `Modulus. What is the modulus of ${complexText(real, imag)}?`,
    answer: hypot,
    formatHint: HINT_INT,
    given: [real, imag],
    tex: `|${complexTex(real, imag)}| = ?`,
  });
}

function modulusSquared(rng: Rng): Problem {
  const real = component(rng);
  const imag = component(rng);
  const safeReal = real === 0 && imag === 0 ? 1 : real;
  return ask({
    prompt: `Modulus squared. What is the square of the modulus of ${complexText(safeReal, imag)}?`,
    answer: safeReal * safeReal + imag * imag,
    formatHint: HINT_INT,
    given: [safeReal, imag],
    tex: `|${complexTex(safeReal, imag)}|^2 = ?`,
  });
}

function productReal(rng: Rng): Problem {
  const a = component(rng);
  const b = component(rng);
  const c = component(rng);
  const d = component(rng);
  return ask({
    prompt: `Product real. What is the real part of (${complexText(a, b)})(${complexText(c, d)})?`,
    answer: a * c - b * d,
    formatHint: HINT_INT,
    given: [a, b, c, d],
    tex: `(${complexTex(a, b)})(${complexTex(c, d)}),\\quad \\mathrm{Re} = ?`,
  });
}

function productImag(rng: Rng): Problem {
  const a = component(rng);
  const b = component(rng);
  const c = component(rng);
  const d = component(rng);
  return ask({
    prompt: `Product imag. What is the imaginary part of (${complexText(a, b)})(${complexText(c, d)})?`,
    answer: a * d + b * c,
    formatHint: HINT_INT,
    given: [a, b, c, d],
    tex: `(${complexTex(a, b)})(${complexTex(c, d)}),\\quad \\mathrm{Im} = ?`,
  });
}

function deMoivre(rng: Rng): Problem {
  const radius = rng.int(2, 6);
  const power = rng.int(2, 6);
  return ask({
    prompt: `De Moivre. A complex number has modulus ${radius}. What is the modulus of its power ${power}?`,
    answer: radius ** power,
    formatHint: HINT_INT,
    given: [radius, power],
    tex: `r = ${radius},\\quad |z^{${power}}| = ?`,
  });
}

function powerReal(rng: Rng): Problem {
  const power = rng.int(1, 12);
  return ask({
    prompt: `Power real. What is the real part of (1 + i) to the power ${power}?`,
    answer: realOnePlusI(power),
    formatHint: HINT_INT,
    given: [power],
    tex: `\\mathrm{Re}((1+i)^{${power}}) = ?`,
  });
}

function cauchy(_rng: Rng): Problem {
  return ask({
    prompt: `Cauchy. A function is analytic inside and on a simple closed curve. What is the contour integral?`,
    answer: 0,
    formatHint: HINT_INT,
    given: [0],
    tex: `\\oint f = ?`,
  });
}

function winding(rng: Rng): Problem {
  const times = rng.int(1, 4);
  const inside = rng.int(0, 1);
  const place = inside === 1 ? "inside" : "outside";
  return ask({
    prompt: `Winding. A closed curve winds counterclockwise ${times} times around the origin. Point p lies ${place} the curve. What is the winding number about p?`,
    answer: inside * times,
    formatHint: HINT_INT,
    given: [inside, times],
    tex: inside === 1 ? `n = ${times},\\ W = ?` : `\\text{outside},\\ n = ${times},\\ W = ?`,
  });
}

export function makeComplexAnalysis(rng: Rng, solved = 0): Problem {
  const band = bandFor(solved);
  if (band === "early") return rng.pick([sumReal, sumImag, conjugateImag, modulusProblem])(rng);
  if (band === "mid") return rng.pick([modulusSquared, productReal, productImag])(rng);
  return rng.pick([deMoivre, powerReal, cauchy, winding])(rng);
}
