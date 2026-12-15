import type { Rng } from "../rng";
import type { ChoiceSpec, Problem } from "../types";
import { HINT_INT, buildProblem } from "./format";
import type { Band } from "./support";

const TIER = "differential-equations" as const;
const SYMMETRY = "Enter sine (s), cosine (c), or both (b).";

type SeriesKind = "sine" | "cosine" | "both";

function ask(problem: Omit<Problem, "tierId" | "tolerance" | "visual">): Problem {
  return buildProblem({ tolerance: 0, ...problem, tierId: TIER });
}

function gcd(left: number, right: number): number {
  let a = Math.abs(left);
  let b = Math.abs(right);
  while (b !== 0) {
    const rest = a % b;
    a = b;
    b = rest;
  }
  return a;
}

function halfCos(mode: number): number {
  const turn = mode % 4;
  if (turn === 0) return 1;
  if (turn === 2) return -1;
  return 0;
}

function halfSine(mode: number): number {
  const turn = mode % 4;
  if (turn === 1) return 1;
  if (turn === 3) return -1;
  return 0;
}

function angle(mode: number): string {
  return mode === 1 ? "x" : `${mode} x`;
}

function signed(coeff: number, body: string): string {
  const mag = Math.abs(coeff);
  const core = mag === 1 ? body : `${mag} ${body}`;
  return coeff < 0 ? `-${core}` : core;
}

function seriesText(constant: number, cosine: number, cosineMode: number, sine: number, sineMode: number): string {
  const parts = [
    constant === 0 ? "" : String(constant),
    cosine === 0 ? "" : signed(cosine, `cos(${angle(cosineMode)})`),
    sine === 0 ? "" : signed(sine, `sin(${angle(sineMode)})`),
  ].filter((part) => part !== "");
  if (parts.length === 0) return "0";
  return parts
    .map((part, index) => {
      if (index === 0) return part;
      if (part.startsWith("-")) return ` - ${part.slice(1)}`;
      return ` + ${part}`;
    })
    .join("");
}

/** b_n for f(x)=x, or the cleared integer n b_n or n pi b_n for the square wave. */
function coefficient(rng: Rng, band: Band): Problem {
  if (band === "mid") {
    const mode = rng.int(1, 6);
    const odd = mode % 2 === 1;
    return ask({
      prompt: `Coefficient. The square wave is -1 on (-pi, 0) and 1 on (0, pi). For n = ${mode}, n times pi times b_n is an integer. What is that integer?`,
      answer: odd ? 4 : 0,
      formatHint: HINT_INT,
      given: [3, mode],
      tex: "n \\pi b_n = ?",
    });
  }
  const mode = band === "early" ? rng.int(1, 2) : rng.int(1, 6);
  const signedUnit = mode % 2 === 1 ? 1 : -1;
  if (band === "early") {
    return ask({
      prompt: `Coefficient. For f(x) = x on (-pi, pi), b_n is (1/pi) times the integral of x sin(n x). For n = ${mode}, what is b_n?`,
      answer: (2 * signedUnit) / mode,
      formatHint: HINT_INT,
      given: [1, mode],
      tex: "b_n = ?",
    });
  }
  return ask({
    prompt: `Coefficient. For f(x) = x on (-pi, pi), b_n is (1/pi) times the integral of x sin(n x). For n = ${mode}, what is n times b_n?`,
    answer: 2 * signedUnit,
    formatHint: HINT_INT,
    given: [2, mode],
    tex: "n b_n = ?",
  });
}

/** A finite trigonometric polynomial at 0 or at pi/2. */
function evaluation(rng: Rng, band: Band): Problem {
  const constant = rng.int(0, 4);
  const cosine = rng.int(1, 3);
  const cosineMode = rng.int(1, 4);
  const sine = rng.int(1, 3);
  const sineMode = rng.int(1, 4);
  const atHalf = band === "late";
  const value = atHalf
    ? constant + cosine * halfCos(cosineMode) + sine * halfSine(sineMode)
    : constant + cosine;
  const place = atHalf ? "pi/2" : "0";
  return ask({
    prompt: `Evaluation. The Fourier series is ${seriesText(constant, cosine, cosineMode, sine, sineMode)}. At x = ${place}, what is the value?`,
    answer: value,
    formatHint: HINT_INT,
    given: [constant, cosine, cosineMode, sine, sineMode, atHalf ? 1 : 0],
    tex: "f = ?",
  });
}

/** Greatest common frequency of the cosines and sines that appear. */
function frequency(rng: Rng): Problem {
  const first = rng.int(1, 6);
  const second = rng.int(0, 6);
  const fundamental = second === 0 ? first : gcd(first, second);
  const text =
    second === 0
      ? `cos(${angle(first)})`
      : `cos(${angle(first)}) + sin(${angle(second)})`;
  return ask({
    prompt: `Frequency. The trigonometric polynomial is ${text}. What is the fundamental angular frequency?`,
    answer: fundamental,
    formatHint: HINT_INT,
    given: [first, second],
    tex: "\\omega = ?",
  });
}

/** Twice the period average of f squared, which clears the one-half from each mode. */
function parseval(rng: Rng, band: Band): Problem {
  const constant = rng.int(0, 3);
  const cosine = band === "late" ? rng.int(0, 3) : rng.int(1, 3);
  const sine = band === "late" ? rng.int(1, 3) : 0;
  const cosineMode = rng.int(1, 3);
  const sineMode = rng.int(1, 3);
  return ask({
    prompt: `Parseval. The series is ${seriesText(constant, cosine, cosineMode, sine, sineMode)}. Twice the average of f squared over one period is an integer. What is it?`,
    answer: 2 * constant * constant + cosine * cosine + sine * sine,
    formatHint: HINT_INT,
    given: [constant, cosine, sine],
    tex: "2\\overline{f^2} = ?",
  });
}

const SHAPES: readonly { code: number; text: string; kind: SeriesKind }[] = [
  { code: 0, text: "x", kind: "sine" },
  { code: 1, text: "x^2", kind: "cosine" },
  { code: 2, text: "the absolute value of x", kind: "cosine" },
  { code: 3, text: "the square wave that is -1 on (-pi, 0) and 1 on (0, pi)", kind: "sine" },
  { code: 4, text: "x + x^2", kind: "both" },
  { code: 5, text: "1 + x", kind: "both" },
];

function symmetryChoice(correct: SeriesKind): ChoiceSpec {
  return {
    correct,
    options: [
      { token: "sine", label: "pure sine series", letter: "s" },
      { token: "cosine", label: "pure cosine series", letter: "c" },
      { token: "both", label: "both", letter: "b" },
    ],
  };
}

/** Odd functions are sine series, even functions are cosine series, and mixed functions use both. */
function symmetry(rng: Rng, band: Band): Problem {
  const pool =
    band === "early" ? SHAPES.slice(0, 2) : band === "mid" ? SHAPES.slice(2, 4) : SHAPES.slice(4);
  const item = pool[rng.int(0, pool.length - 1)] ?? SHAPES[0];
  return ask({
    prompt: `Symmetry. On (-pi, pi), is the Fourier series of ${item.text} a pure sine series, a pure cosine series, or both?`,
    answer: [],
    formatHint: SYMMETRY,
    choice: symmetryChoice(item.kind),
    given: [item.code],
    tex: "\\text{series?}",
  });
}

export function makeFourier(rng: Rng, band: Band): Problem {
  if (band === "early") {
    const topic = rng.int(0, 2);
    if (topic === 0) return coefficient(rng, band);
    if (topic === 1) return evaluation(rng, band);
    return symmetry(rng, band);
  }
  if (band === "mid") {
    const topic = rng.int(0, 2);
    if (topic === 0) return coefficient(rng, band);
    if (topic === 1) return frequency(rng);
    return parseval(rng, band);
  }
  const topic = rng.int(0, 4);
  if (topic === 0) return coefficient(rng, band);
  if (topic === 1) return evaluation(rng, band);
  if (topic === 2) return frequency(rng);
  if (topic === 3) return parseval(rng, band);
  return symmetry(rng, band);
}
