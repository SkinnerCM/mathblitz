import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_INT, buildProblem, superscript } from "./format";

function square(rng: Rng): Problem {
  const root = rng.int(2, 30);
  const value = root * root;
  return buildProblem({
    tierId: "roots",
    prompt: `What is √${value}?`,
    answer: root,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [value],
    tex: `\\sqrt{${value}}`,
    visual: { kind: "card", lines: [`√${value}`], caption: "square root" },
  });
}

function cube(rng: Rng): Problem {
  const root = rng.int(2, 10);
  const value = root ** 3;
  return buildProblem({
    tierId: "roots",
    prompt: `What is the cube root of ${value}?`,
    answer: root,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [value],
    tex: `\\sqrt[3]{${value}}`,
    visual: { kind: "card", lines: [`∛${value}`], caption: "cube root" },
  });
}

function power(rng: Rng): Problem {
  const base = rng.int(2, 12);
  let exp = 2;
  if (base === 2) exp = rng.int(2, 10);
  else if (base <= 5) exp = rng.int(2, 4);
  else if (base <= 9) exp = rng.int(2, 3);
  const shown = `${base}${superscript(exp)}`;
  return buildProblem({
    tierId: "roots",
    prompt: `What is ${shown}?`,
    answer: base ** exp,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [base, exp],
    tex: `${base}^{${exp}}`,
    visual: { kind: "card", lines: [shown], caption: "power" },
  });
}

export function makeRoots(rng: Rng): Problem {
  return rng.pick([square, cube, power])(rng);
}
