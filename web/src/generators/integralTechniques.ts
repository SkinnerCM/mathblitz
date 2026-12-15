import type { Rng } from "../rng";
import type { ChoiceSpec, Problem } from "../types";
import { HINT_FRAC, HINT_INT, HINT_INTS, HINT_PI, buildProblem } from "./format";
import type { Band } from "./support";

const TIER = "calculus" as const;

const MINUS: readonly (readonly [number, number])[] = [
  [3, 5],
  [6, 10],
  [5, 13],
  [8, 10],
  [9, 15],
  [7, 25],
  [12, 20],
  [15, 25],
  [18, 30],
];

const PLUS: readonly (readonly [number, number])[] = [
  [3, 4],
  [6, 8],
  [5, 12],
  [8, 6],
  [9, 12],
  [7, 24],
  [12, 16],
  [15, 20],
  [18, 24],
];

function ask(problem: Omit<Problem, "tierId" | "tolerance" | "visual">): Problem {
  return buildProblem({ tolerance: 0, ...problem, tierId: TIER });
}

function gcd(left: number, right: number): number {
  let a = Math.abs(left);
  let b = Math.abs(right);
  while (b !== 0) {
    const next = a % b;
    a = b;
    b = next;
  }
  return a || 1;
}

function rational(numerator: number, denominator: number): { value: number; text: string; integer: boolean } {
  const divisor = gcd(numerator, denominator);
  const num = numerator / divisor;
  const den = denominator / divisor;
  if (den === 1) return { value: num, text: String(num), integer: true };
  if (den === -1) return { value: -num, text: String(-num), integer: true };
  const negative = num * den < 0;
  return { value: num / den, text: `${negative ? "-" : ""}${Math.abs(num)}/${Math.abs(den)}`, integer: false };
}

function piTerm(numerator: number, denominator: number): { value: number; text: string } {
  const divisor = gcd(numerator, denominator);
  const num = numerator / divisor;
  const den = denominator / divisor;
  const value = (Math.PI * num) / den;
  if (den === 1) return { value, text: num === 1 ? "pi" : `${num}pi` };
  if (num === 1) return { value, text: `pi/${den}` };
  return { value, text: `${num}pi/${den}` };
}

function substitutionChoice(rng: Rng): Problem {
  const form = rng.int(0, 3);
  const square = rng.pick([1, 4, 9, 16, 25]);
  const correct = form === 0 ? "sin" : form === 2 ? "sec" : "tan";
  const integrand =
    form === 0
      ? `the square root of ${square} - x^2`
      : form === 1
        ? `1 over (${square} + x^2)`
        : form === 2
          ? `the square root of x^2 - ${square}`
          : `the square root of x^2 + ${square}`;
  const choice: ChoiceSpec = {
    correct,
    options: [
      { token: "sin", label: "x = a sin(theta)", letter: "n" },
      { token: "tan", label: "x = a tan(theta)", letter: "t" },
      { token: "sec", label: "x = a sec(theta)", letter: "c" },
    ],
  };
  return ask({
    prompt: `Trig sub. The integrand is ${integrand}. Which substitution?`,
    answer: [],
    formatHint: "Enter sin (n), tan (t), or sec (c).",
    choice,
    given: [form, square],
    tex: "x = ?",
  });
}

function quarterCircle(scale: number): Problem {
  const pi = piTerm(scale * scale, 4);
  return ask({
    prompt: `Trig sub. Use x = ${scale === 1 ? "sin" : `${scale} sin`}(theta). What is the integral from 0 to ${scale} of the square root of ${scale * scale} - x^2?`,
    answer: pi.value,
    formatHint: HINT_PI,
    accept: [pi.text],
    given: [scale],
    tex: "\\int = ?",
  });
}

function arctan(scale: number): Problem {
  const pi = piTerm(1, 4 * scale);
  return ask({
    prompt: `Trig sub. Use x = ${scale === 1 ? "tan" : `${scale} tan`}(theta). What is the integral from 0 to ${scale} of 1 over (${scale * scale} + x^2)?`,
    answer: pi.value,
    formatHint: HINT_PI,
    accept: [pi.text],
    given: [scale],
    tex: "\\int = ?",
  });
}

function radicalEnds(scale: number, upper: number, plus: boolean): { root: number; algebraic: number; argument: number } {
  const radicand = plus ? upper * upper + scale * scale : upper * upper - scale * scale;
  const root = Math.round(Math.sqrt(radicand));
  const algebraic = (upper * root) / 2;
  const argument = (upper + root) / scale;
  if (root * root !== radicand || !Number.isInteger(algebraic) || !Number.isInteger(argument)) {
    throw new Error(`trig sub pair ${scale}, ${upper}`);
  }
  return { root, algebraic, argument };
}

function radicalValue(rng: Rng, plus: boolean): Problem {
  const [scale, upper] = rng.pick(plus ? PLUS : MINUS);
  const ends = radicalEnds(scale, upper, plus);
  const square = scale * scale;
  const sign = plus ? "plus" : "minus";
  const substitution = plus ? "tan" : "sec";
  const lower = plus ? 0 : scale;
  const inside = plus ? `x^2 + ${square}` : `x^2 - ${square}`;
  return ask({
    prompt: `Trig sub. Use x = ${scale} ${substitution}(theta). What is the integral from ${lower} to ${upper} of the square root of ${inside}? The value is an integer ${sign} (${square} / 2) times the natural log of an integer. Enter the integer, then the integer inside the log.`,
    answer: [ends.algebraic, ends.argument],
    formatHint: HINT_INTS,
    given: [scale, upper, plus ? 1 : 0],
    tex: "\\int = ?",
  });
}

function trig(rng: Rng, band: Band): Problem {
  if (band === "early") {
    if (rng.next() < 0.5) return substitutionChoice(rng);
    return rng.next() < 0.5 ? quarterCircle(1) : arctan(1);
  }
  if (band === "mid") {
    if (rng.next() < 0.5) return quarterCircle(rng.pick([2, 3]));
    return arctan(rng.pick([2, 3, 4]));
  }
  return rng.next() < 0.5 ? radicalValue(rng, false) : radicalValue(rng, true);
}

function polyPower(rng: Rng, exponent: 2 | 3): Problem {
  const upper = rng.int(1, exponent === 2 ? 3 : 2);
  const shift = rng.int(1, 4);
  const base = upper * upper + shift;
  const factor = (exponent + 1) * 2;
  const answer = base ** (exponent + 1) - shift ** (exponent + 1);
  return ask({
    prompt: `U sub. Let u = x^2 + ${shift}. What is the integral from 0 to ${upper} of ${factor} x (x^2 + ${shift})^${exponent} dx?`,
    answer,
    formatHint: HINT_INT,
    given: [upper, shift, exponent],
    tex: "\\int = ?",
  });
}

function sinCos(rng: Rng, even: boolean): Problem {
  const factor = even ? 2 * rng.int(1, 4) : rng.pick([1, 3, 5]);
  const result = rational(factor, 2);
  const shown = factor === 1 ? "sin(x)" : `${factor} sin(x)`;
  return ask({
    prompt: `U sub. Let u = sin(x). What is the integral from 0 to pi/2 of ${shown} cos(x) dx?`,
    answer: result.value,
    formatHint: result.integer ? HINT_INT : HINT_FRAC,
    accept: result.integer ? undefined : [result.text],
    given: [factor],
    tex: "\\int = ?",
  });
}

function exponential(rng: Rng): Problem {
  const factor = rng.int(1, 5);
  const result = rational(factor, 2);
  const shown = factor === 1 ? "x" : `${factor} x`;
  return ask({
    prompt: `U sub. The antiderivative of ${shown} e to the x^2 is a constant times e to the x^2. What is that constant?`,
    answer: result.value,
    formatHint: result.integer ? HINT_INT : HINT_FRAC,
    accept: result.integer ? undefined : [result.text],
    given: [factor],
    tex: "\\int = ?",
  });
}

function reciprocalSquare(rng: Rng): Problem {
  const upper = rng.int(1, 5);
  const result = rational(upper, upper + 1);
  return ask({
    prompt: `U sub. Let u = 1 + x. What is the integral from 0 to ${upper} of 1/(1 + x)^2 dx?`,
    answer: result.value,
    formatHint: result.integer ? HINT_INT : HINT_FRAC,
    accept: result.integer ? undefined : [result.text],
    given: [upper],
    tex: "\\int = ?",
  });
}

function logRatio(rng: Rng, fromZero: boolean): Problem {
  if (fromZero) {
    const upper = rng.int(1, 6);
    return ask({
      prompt: `U sub. Let u = 1 + x. What is the integral from 0 to ${upper} of 1/(1 + x) dx? The value is the natural log of an integer. Enter that integer.`,
      answer: upper + 1,
      formatHint: HINT_INT,
      given: [0, upper],
      tex: "\\int = ?",
    });
  }
  const lower = rng.int(1, 6);
  const argument = rng.int(2, 5);
  const upper = argument * (1 + lower) - 1;
  return ask({
    prompt: `U sub. Let u = 1 + x. What is the integral from ${lower} to ${upper} of 1/(1 + x) dx? The value is the natural log of an integer. Enter that integer.`,
      answer: argument,
      formatHint: HINT_INT,
      given: [lower, upper],
      tex: "\\int = ?",
  });
}

function sinPower(rng: Rng): Problem {
  const exponent = rng.int(2, 5);
  const result = rational(1, exponent + 1);
  return ask({
    prompt: `U sub. Let u = sin(x). What is the integral from 0 to pi/2 of cos(x) sin(x)^${exponent} dx?`,
    answer: result.value,
    formatHint: HINT_FRAC,
    accept: [result.text],
    given: [exponent],
    tex: "\\int = ?",
  });
}

function usub(rng: Rng, band: Band): Problem {
  const topic = rng.int(0, 2);
  if (band === "early") {
    if (topic === 0) return polyPower(rng, 2);
    if (topic === 1) return sinCos(rng, true);
    return logRatio(rng, true);
  }
  if (band === "mid") {
    if (topic === 0) return exponential(rng);
    if (topic === 1) return sinCos(rng, false);
    return reciprocalSquare(rng);
  }
  if (topic === 0) return logRatio(rng, false);
  if (topic === 1) return polyPower(rng, 3);
  return sinPower(rng);
}

export function makeIntegralTechniques(rng: Rng, band: Band): Problem {
  return rng.next() < 0.5 ? trig(rng, band) : usub(rng, band);
}
