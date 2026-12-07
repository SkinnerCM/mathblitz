import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_INT, HINT_INTS, buildProblem, quadraticMonic, sample, superscript } from "./format";

function quadratic(rng: Rng): Problem {
  let left = rng.int(-8, 8);
  let right = rng.int(-8, 8);
  if (left > right) [left, right] = [right, left];
  const b = -(left + right);
  const c = left * right;
  const poly = quadraticMonic(b, c);
  const visual = {
    kind: "plot" as const,
    points: sample((x) => x * x + b * x + c, -10, 10),
    marks: [
      { x: left, y: 0, label: String(left) },
      { x: right, y: 0, label: String(right) },
    ],
    caption: poly,
  };
  const ask = rng.int(1, 4);
  if (ask === 1) {
    return buildProblem({
      tierId: "algebra-2",
      prompt: `Solve ${poly} = 0. Give both roots, smaller first.`,
      answer: [left, right],
      tolerance: 0,
      formatHint: HINT_INTS,
      given: [left, right],
      visual,
    });
  }
  if (ask === 2) {
    return buildProblem({
      tierId: "algebra-2",
      prompt: `For ${poly} = 0, what is the sum of the roots?`,
      answer: left + right,
      tolerance: 0,
      formatHint: HINT_INT,
      given: [left, right],
      visual,
    });
  }
  if (ask === 3) {
    return buildProblem({
      tierId: "algebra-2",
      prompt: `For ${poly} = 0, what is the product of the roots?`,
      answer: left * right,
      tolerance: 0,
      formatHint: HINT_INT,
      given: [left, right],
      visual,
    });
  }
  return buildProblem({
    tierId: "algebra-2",
    prompt: `For ${poly} = 0, what is the larger root?`,
    answer: right,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [left, right],
    visual,
  });
}

function logarithm(rng: Rng): Problem {
  const base = rng.pick([2, 3, 4, 5, 10]);
  const exponent = base >= 5 ? rng.int(1, 4) : rng.int(1, 5);
  const arg = base ** exponent;
  return buildProblem({
    tierId: "algebra-2",
    prompt: `What is log base ${base} of ${arg}?`,
    answer: exponent,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [base, arg],
    visual: { kind: "card", lines: [`log${base}(${arg})`], caption: "logarithm" },
  });
}

function exponentRule(rng: Rng): Problem {
  const base = rng.int(2, 9);
  const left = rng.int(1, 6);
  const right = rng.int(1, 6);
  const multiply = rng.int(0, 1) === 0;
  const shown = multiply
    ? `${base}${superscript(left)} · ${base}${superscript(right)}`
    : `(${base}${superscript(left)})${superscript(right)}`;
  return buildProblem({
    tierId: "algebra-2",
    prompt: `${shown} = ${base} raised to what exponent?`,
    answer: multiply ? left + right : left * right,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [base, left, right],
    visual: { kind: "card", lines: [shown], caption: "exponent rule" },
  });
}

export function makeAlgebra2(rng: Rng): Problem {
  return rng.pick([quadratic, logarithm, exponentRule])(rng);
}
