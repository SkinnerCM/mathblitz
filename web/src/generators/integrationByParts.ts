import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_INT, HINT_INTS, HINT_PI, buildProblem } from "./format";
import type { Band } from "./support";

const TIER = "calculus" as const;

function ask(problem: Omit<Problem, "tierId" | "tolerance" | "visual">): Problem {
  return buildProblem({ tolerance: 0, ...problem, tierId: TIER });
}

function product(factor: number, body: string): string {
  return factor === 1 ? body : `${factor} ${body}`;
}

function basicSin(rng: Rng): Problem {
  const factor = rng.int(1, 4);
  return ask({
    prompt: `Parts. Let u = x and dv = sin(x) dx. What is the integral from 0 to pi/2 of ${product(factor, "x")} sin(x) dx?`,
    answer: factor,
    formatHint: HINT_INT,
    given: [factor],
    tex: "\\int = ?",
  });
}

function basicExp(rng: Rng): Problem {
  const factor = rng.int(1, 4);
  return ask({
    prompt: `Parts. Let u = x and dv = e^x dx. What is the integral from 0 to 1 of ${product(factor, "x")} e to the x dx?`,
    answer: factor,
    formatHint: HINT_INT,
    given: [factor],
    tex: "\\int = ?",
  });
}

function basicCos(rng: Rng): Problem {
  const factor = rng.int(1, 3);
  return ask({
    prompt: `Parts. Let u = x and dv = cos(x) dx. What is the integral from 0 to pi of ${product(factor, "x")} cos(x) dx?`,
    answer: -2 * factor,
    formatHint: HINT_INT,
    given: [factor],
    tex: "\\int = ?",
  });
}

function basicLog(rng: Rng): Problem {
  const factor = rng.int(1, 4);
  return ask({
    prompt: `Parts. Let u = ln(x) and dv = dx. What is the integral from 1 to e of ${product(factor, "ln(x)")} dx?`,
    answer: factor,
    formatHint: HINT_INT,
    given: [factor],
    tex: "\\int = ?",
  });
}

function sinePi(rng: Rng): Problem {
  const factor = rng.int(1, 3);
  return ask({
    prompt: `Parts. Let u = x and dv = sin(x) dx. What is the integral from 0 to pi of ${product(factor, "x")} sin(x) dx?`,
    answer: factor * Math.PI,
    formatHint: HINT_PI,
    accept: [factor === 1 ? "pi" : `${factor}pi`],
    given: [factor],
    tex: "\\int = ?",
  });
}

function logDenominator(rng: Rng): Problem {
  const power = rng.int(1, 2);
  const shown = power === 1 ? "x ln(x)" : `x^${power} ln(x)`;
  return ask({
    prompt: `Parts. The antiderivative of ${shown} has a second term that is a fraction times x^${power + 1}. What is the denominator of that fraction?`,
    answer: (power + 1) * (power + 1),
    formatHint: HINT_INT,
    given: [power],
    tex: "\\int = ?",
  });
}

function cosineHalf(rng: Rng): Problem {
  const coefficient = rng.int(1, 3);
  const factor = 2 * coefficient;
  return ask({
    prompt: `Parts. Let u = x and dv = cos(x) dx. What is the integral from 0 to pi/2 of ${factor} x cos(x) dx? The value is an integer times pi, minus an integer. Enter the coefficient of pi, then the integer that is subtracted.`,
    answer: [coefficient, factor],
    formatHint: HINT_INTS,
    given: [factor],
    tex: "\\int = ?",
  });
}

function repeatedCos(rng: Rng): Problem {
  const factor = rng.int(1, 3);
  const multiple = 2 * factor;
  return ask({
    prompt: `Parts. Let u = x^2 and dv = cos(x) dx. What is the integral from 0 to pi of ${product(factor, "x^2")} cos(x) dx?`,
    answer: -multiple * Math.PI,
    formatHint: HINT_PI,
    accept: [`-${multiple}pi`],
    given: [factor],
    tex: "\\int = ?",
  });
}

function repeatedExp(rng: Rng): Problem {
  const factor = rng.int(1, 4);
  return ask({
    prompt: `Parts. Let u = x^2 and dv = e^x dx. What is the integral from 0 to 1 of ${product(factor, "x^2")} e to the x dx? The value is an integer times e, minus an integer. Enter the coefficient of e, then the integer that is subtracted.`,
    answer: [factor, 2 * factor],
    formatHint: HINT_INTS,
    given: [factor],
    tex: "\\int = ?",
  });
}

function repeatedQuadratic(rng: Rng): Problem {
  const point = rng.int(0, 5);
  return ask({
    prompt: `Parts. The antiderivative of x^2 e to the x is e to the x times a quadratic. What is that quadratic at x = ${point}?`,
    answer: point * point - 2 * point + 2,
    formatHint: HINT_INT,
    given: [point],
    tex: "\\int = ?",
  });
}

export function makeIntegrationByParts(rng: Rng, band: Band): Problem {
  const topic = rng.int(0, band === "early" ? 3 : 2);
  if (band === "early") {
    if (topic === 0) return basicSin(rng);
    if (topic === 1) return basicExp(rng);
    if (topic === 2) return basicCos(rng);
    return basicLog(rng);
  }
  if (band === "mid") {
    if (topic === 0) return sinePi(rng);
    if (topic === 1) return logDenominator(rng);
    return cosineHalf(rng);
  }
  if (topic === 0) return repeatedCos(rng);
  if (topic === 1) return repeatedExp(rng);
  return repeatedQuadratic(rng);
}
