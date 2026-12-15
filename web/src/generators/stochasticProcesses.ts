import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_FRAC, HINT_INT, buildProblem } from "./format";
import { bandFor, yesNo, type Band } from "./support";

const TIER = "stochastic-processes" as const;

function ask(problem: Omit<Problem, "tierId" | "tolerance" | "visual">): Problem {
  return buildProblem({ tolerance: 0, ...problem, tierId: TIER });
}

function ways(n: number, k: number): number {
  let value = 1;
  for (let i = 1; i <= k; i += 1) value = (value * (n - k + i)) / i;
  return value;
}

function transition(rng: Rng, band: Band): Problem {
  const steps = band === "early" ? 1 : band === "mid" ? 2 : 3;
  const stay1 = rng.int(0, 4);
  const to1 = rng.int(0, 4);
  const p11 = stay1 / 4;
  const p12 = (4 - stay1) / 4;
  const p21 = to1 / 4;
  const p22 = (4 - to1) / 4;
  let at1 = 1;
  let at2 = 0;
  for (let step = 0; step < steps; step += 1) {
    const next1 = at1 * p11 + at2 * p21;
    const next2 = at1 * p12 + at2 * p22;
    at1 = next1;
    at2 = next2;
  }
  const state = rng.int(1, 2);
  const word = steps === 1 ? "step" : "steps";
  return ask({
    prompt: `Transition. The first row is ${stay1}/4, ${4 - stay1}/4. The second row is ${to1}/4, ${4 - to1}/4. Start at state 1. After ${steps} ${word}, what is the probability of state ${state}?`,
    answer: state === 1 ? at1 : at2,
    formatHint: HINT_FRAC,
    given: [stay1, 4 - stay1, to1, 4 - to1, steps, state],
    tex: `\\frac{${stay1}}{4},\\ \\frac{${4 - stay1}}{4}\n\\frac{${to1}}{4},\\ \\frac{${4 - to1}}{4}\np_{${state}}(${steps}) = ?`,
  });
}

function steady(rng: Rng, band: Band): Problem {
  let leave1 = band === "early" ? rng.pick([1, 2, 4]) : rng.int(band === "mid" ? 1 : 0, 4);
  let leave2 = band === "early" ? rng.pick([1, 2, 4]) : rng.int(band === "mid" ? 1 : 0, 4);
  if (leave1 + leave2 === 0) leave2 = 1;
  const state = band === "late" ? rng.int(1, 2) : 1;
  const answer = state === 1 ? leave2 / (leave1 + leave2) : leave1 / (leave1 + leave2);
  return ask({
    prompt: `Steady state. State 1 sends ${leave1} of every 4 steps to state 2. State 2 sends ${leave2} of every 4 steps to state 1. The steady-state probability of state 1 is the second count divided by the sum of the two counts. What is the steady-state probability of state ${state}?`,
    answer,
    formatHint: HINT_FRAC,
    given: [leave1, leave2, state],
    tex: `\\pi_{${state}} = ?`,
  });
}

function absorption(rng: Rng, band: Band): Problem {
  if (band === "early") {
    const stay = rng.pick([0, 2, 3]);
    return ask({
      prompt: `Absorption. State 0 is absorbing. State 1 stays with probability ${stay}/4 and otherwise moves to state 0. Expected steps E from state 1 satisfy E = 1 + (${stay}/4) E. What is E?`,
      answer: 4 / (4 - stay),
      formatHint: HINT_INT,
      given: [stay],
      tex: `E = 1 + \\frac{${stay}}{4} E\nE = ?`,
    });
  }
  const end = band === "mid" ? 4 : rng.pick([5, 6]);
  const start = rng.int(1, end - 1);
  return ask({
    prompt: `Absorption. States 0 and ${end} are absorbing. A fair walk on the integers between them has expected steps from k equal to k times (${end} - k). Start at ${start}. What is the expected number of steps?`,
    answer: start * (end - start),
    formatHint: HINT_INT,
    given: [end, start],
    tex: `E_{${start}} = ${start} \\cdot (${end} - ${start})\nE = ?`,
  });
}

function randomWalk(rng: Rng, band: Band): Problem {
  if (band === "late") {
    const n = rng.pick([2, 4, 6]);
    const answer = ways(n, n / 2) / 2 ** n;
    return ask({
      prompt: `Random walk. Each step is +1 or -1 with equal probability. The probability of being back at 0 after ${n} steps is the number of sequences with ${n / 2} plus steps, divided by 2^${n}. What is that probability?`,
      answer,
      formatHint: HINT_FRAC,
      given: [n],
      tex: `P(S_{${n}} = 0) = ?`,
    });
  }
  const n = rng.int(1, 6);
  if (band === "early") {
    const right = rng.int(0, 2);
    return ask({
      prompt: `Random walk. Each step is +1 with probability ${right}/2 and -1 with probability ${2 - right}/2. After ${n} steps, the expected position is the number of steps times the expected step. What is the expected position?`,
      answer: n * (right - 1),
      formatHint: HINT_INT,
      given: [right, n],
      tex: `E[S_{${n}}] = ?`,
    });
  }
  const right = rng.pick([1, 3]);
  const step = right / 4 - (4 - right) / 4;
  return ask({
    prompt: `Random walk. Each step is +1 with probability ${right}/4 and -1 with probability ${4 - right}/4. After ${n} steps, the expected position is the number of steps times the expected step. What is the expected position?`,
    answer: n * step,
    formatHint: HINT_FRAC,
    given: [right, n],
    tex: `E[S_{${n}}] = ?`,
  });
}

function poisson(rng: Rng, band: Band): Problem {
  if (band === "late") {
    const numerator = rng.pick([1, 3]);
    const length = rng.int(1, 5);
    return ask({
      prompt: `Poisson. The rate is ${numerator}/2 events per unit time and the interval has length ${length}. The expected count is the rate times the length. What is the expected count?`,
      answer: (numerator * length) / 2,
      formatHint: HINT_FRAC,
      given: [numerator, 2, length],
      tex: `\\lambda = \\frac{${numerator}}{2},\\ t = ${length}\n\\lambda t = ?`,
    });
  }
  const rate = rng.int(1, 4);
  if (band === "early") {
    const length = rng.int(1, 5);
    return ask({
      prompt: `Poisson. The rate is ${rate} events per unit time and the interval has length ${length}. The expected count is the rate times the length. What is the expected count?`,
      answer: rate * length,
      formatHint: HINT_INT,
      given: [rate, length],
      tex: `\\lambda = ${rate},\\ t = ${length}\n\\lambda t = ?`,
    });
  }
  const start = rng.int(0, 3);
  const length = rng.int(1, 5);
  return ask({
    prompt: `Poisson. The rate is ${rate} events per unit time. The interval runs from time ${start} to time ${start + length}. The expected count is the rate times the length of the interval. What is the expected count?`,
    answer: rate * length,
    formatHint: HINT_INT,
    given: [rate, start, start + length],
    tex: `\\lambda = ${rate},\\ t \\in [${start}, ${start + length}]\n\\lambda t = ?`,
  });
}

function martingale(rng: Rng, band: Band): Problem {
  const scaled = band === "late" && rng.next() < 0.5;
  let up: number;
  let down: number;
  let num: number;
  let den: number;
  if (band === "early") {
    const kind = rng.int(0, 2);
    if (kind === 0) {
      up = 1;
      down = -1;
      num = 1;
      den = 2;
    } else if (kind === 1) {
      up = 0;
      down = 0;
      num = 1;
      den = 2;
    } else {
      up = 1;
      down = 1;
      num = 2;
      den = 2;
    }
  } else if (!scaled) {
    up = 1;
    down = -1;
    den = 4;
    num = band === "mid" ? rng.int(0, 4) : rng.pick([1, 2, 3]);
  } else {
    up = 2;
    down = 0;
    den = 4;
    num = rng.pick([1, 2, 3]);
  }
  const mean = (num * up + (den - num) * down) / den;
  const yes = scaled ? mean === 1 : mean === 0;
  const change = scaled
    ? `is multiplied by ${up}, and otherwise the value is multiplied by ${down}`
    : `changes by ${up}, and otherwise the value changes by ${down}`;
  return ask({
    prompt: `Martingale. With probability ${num}/${den} the value ${change}. A sequence is a martingale when the expected next value equals the current value. Is it a martingale?`,
    answer: [],
    formatHint: "Enter yes (y) or no (n).",
    choice: yesNo(yes ? "yes" : "no"),
    given: [num, den, up, down, scaled ? 1 : 0],
    tex: "\\text{martingale?}",
  });
}

export function makeStochasticProcesses(rng: Rng, solved = 0): Problem {
  const band = bandFor(solved);
  return rng.pick([transition, steady, absorption, randomWalk, poisson, martingale])(rng, band);
}
