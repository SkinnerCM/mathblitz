import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_INT, HINT_INTS, buildProblem, curveWithoutAnswers, exprTex, quadraticMonic, sample, superscript } from "./format";

function quadratic(rng: Rng): Problem {
  let left = rng.int(-8, 8);
  let right = rng.int(-8, 8);
  if (left > right) [left, right] = [right, left];
  const b = -(left + right);
  const c = left * right;
  const poly = quadraticMonic(b, c);
  const ask = rng.int(1, 4);
  const answer = ask === 1 ? [left, right] : ask === 2 ? left + right : ask === 3 ? left * right : right;
  const answers = Array.isArray(answer) ? answer : [answer];
  const prompt =
    ask === 1
      ? `Solve ${poly} = 0. Give both roots, smaller first.`
      : ask === 2
        ? `For ${poly} = 0, what is the sum of the roots?`
        : ask === 3
          ? `For ${poly} = 0, what is the product of the roots?`
          : `For ${poly} = 0, what is the larger root?`;
  // Roots stay off the spec. A sign change in the samples is enough for the scene to mark "?".
  const visual = {
    kind: "plot" as const,
    points: curveWithoutAnswers(sample((x) => x * x + b * x + c, -10, 10), prompt, answers),
    caption: poly,
  };
  return buildProblem({
    tierId: "algebra-2",
    prompt,
    answer,
    tolerance: 0,
    formatHint: ask === 1 ? HINT_INTS : HINT_INT,
    given: [left, right],
    tex:
      ask === 1
        ? `${exprTex(poly)} = 0`
        : ask === 2
          ? `${exprTex(poly)} = 0\n\\text{sum of roots} = ?`
          : ask === 3
            ? `${exprTex(poly)} = 0\n\\text{product of roots} = ?`
            : `${exprTex(poly)} = 0\n\\text{larger root} = ?`,
    visual,
  });
}

function logarithm(rng: Rng): Problem {
  const base = rng.pick([2, 3, 4, 5, 10]);
  const exponent = base >= 5 ? rng.int(1, 4) : rng.int(1, 5);
  const arg = base ** exponent;
  const prompt = `What is log base ${base} of ${arg}?`;
  const sub = "₀₁₂₃₄₅₆₇₈₉";
  const baseMark = String(base).replace(/\d/g, (digit) => sub[Number(digit)] ?? digit);
  return buildProblem({
    tierId: "algebra-2",
    prompt,
    answer: exponent,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [base, arg],
    tex: `\\log_{${base}} ${arg} = ?`,
    visual: { kind: "card", lines: [`log${baseMark} ${arg} = ?`], caption: "logarithm" },
  });
}

function exponentParts(rng: Rng, base: number, multiply: boolean): { left: number; right: number; answer: number } {
  let left = rng.int(2, 6);
  let right = rng.int(2, 6);
  let answer = multiply ? left + right : left * right;
  for (let attempt = 0; attempt < 10 && (answer === base || answer === left || answer === right); attempt += 1) {
    left = rng.int(2, 6);
    right = rng.int(2, 6);
    answer = multiply ? left + right : left * right;
  }
  while (answer === base || answer === left || answer === right) {
    right += 1;
    answer = multiply ? left + right : left * right;
  }
  return { left, right, answer };
}

function exponentRule(rng: Rng): Problem {
  const base = rng.int(2, 9);
  const multiply = rng.int(0, 1) === 0;
  const { left, right, answer } = exponentParts(rng, base, multiply);
  const shown = multiply
    ? `${base}${superscript(left)} · ${base}${superscript(right)}`
    : `(${base}${superscript(left)})${superscript(right)}`;
  return buildProblem({
    tierId: "algebra-2",
    prompt: `${shown} = ${base} raised to what exponent?`,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [base, left, right],
    tex: `${exprTex(shown)} = ${base}^{?}`,
    visual: {
      kind: "powers",
      base,
      left,
      right,
      mode: multiply ? "product" : "tower",
      caption: "exponent rule",
    },
  });
}

export function makeAlgebra2(rng: Rng): Problem {
  return rng.pick([quadratic, logarithm, exponentRule])(rng);
}
