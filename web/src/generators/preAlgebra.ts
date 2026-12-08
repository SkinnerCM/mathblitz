import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_INT, buildProblem, exprTex, linearExpr, nonzero, term } from "./format";

function evaluate(rng: Rng): Problem {
  const slope = nonzero(rng, -9, 9);
  const intercept = rng.int(-9, 9);
  const x = rng.int(-9, 9);
  const expr = linearExpr(slope, intercept);
  return buildProblem({
    tierId: "pre-algebra",
    prompt: `If x = ${x}, what is ${expr}?`,
    answer: slope * x + intercept,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [slope, intercept, x],
    tex: `${exprTex(`x = ${x}`)}\n${exprTex(expr)}`,
    visual: { kind: "balance", left: `x = ${x}`, right: expr, caption: "evaluate" },
  });
}

function combine(rng: Rng): Problem {
  const left = nonzero(rng, -8, 8);
  const right = nonzero(rng, -8, 8);
  const expr = right >= 0 ? `${term(left)} + ${term(right)}` : `${term(left)} - ${term(-right)}`;
  return buildProblem({
    tierId: "pre-algebra",
    prompt: `Combine like terms: ${expr}. What is the coefficient of x?`,
    answer: left + right,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [left, right],
    tex: "\\text{coefficient of } x = ?",
    visual: { kind: "balance", left: term(left), right: term(right), caption: "like terms" },
  });
}

function oneStepAdd(rng: Rng): Problem {
  const x = rng.int(-12, 12);
  const intercept = rng.int(-12, 12);
  const expr = linearExpr(1, intercept);
  return buildProblem({
    tierId: "pre-algebra",
    prompt: `Solve ${expr} = ${x + intercept} for x.`,
    answer: x,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [intercept, x + intercept],
    tex: "x = ?",
    visual: { kind: "balance", left: expr, right: String(x + intercept), caption: "one-step equation" },
  });
}

function oneStepMul(rng: Rng): Problem {
  const slope = nonzero(rng, -9, 9);
  const x = rng.int(-12, 12);
  const product = slope * x;
  return buildProblem({
    tierId: "pre-algebra",
    prompt: `Solve ${term(slope)} = ${product} for x.`,
    answer: x,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [slope, product],
    tex: "x = ?",
    visual: { kind: "balance", left: term(slope), right: String(product), caption: "one-step equation" },
  });
}

function orderOfOps(rng: Rng): Problem {
  const a = rng.int(1, 12);
  const b = rng.int(2, 9);
  const c = rng.int(2, 9);
  const mode = rng.int(1, 3);
  const expr = mode === 1 ? `${a} + ${b} × ${c}` : mode === 2 ? `${a} × ${b} + ${c}` : `(${a} + ${b}) × ${c}`;
  const answer = mode === 1 ? a + b * c : mode === 2 ? a * b + c : (a + b) * c;
  return buildProblem({
    tierId: "pre-algebra",
    prompt: `Evaluate ${expr}.`,
    answer,
    tolerance: 0,
    formatHint: "Use the standard order of operations. Enter an integer.",
    given: [a, b, c],
    tex: exprTex(expr),
    visual: { kind: "balance", left: expr, right: "?", caption: "order of operations" },
  });
}

export function makePreAlgebra(rng: Rng): Problem {
  return rng.pick([evaluate, combine, oneStepAdd, oneStepMul, orderOfOps])(rng);
}
