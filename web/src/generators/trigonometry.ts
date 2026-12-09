import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_FRAC, HINT_ROOT, buildProblem } from "./format";

const SPECIAL: Record<string, { value: number; accept: string[] }> = {
  sin0: { value: 0, accept: ["0"] },
  sin30: { value: 1 / 2, accept: ["1/2"] },
  sin45: { value: Math.SQRT2 / 2, accept: ["sqrt(2)/2", "√2/2", "root 2/2"] },
  sin60: { value: Math.sqrt(3) / 2, accept: ["sqrt(3)/2", "√3/2", "root 3/2"] },
  sin90: { value: 1, accept: ["1"] },
  cos0: { value: 1, accept: ["1"] },
  cos30: { value: Math.sqrt(3) / 2, accept: ["sqrt(3)/2", "√3/2", "root 3/2"] },
  cos45: { value: Math.SQRT2 / 2, accept: ["sqrt(2)/2", "√2/2", "root 2/2"] },
  cos60: { value: 1 / 2, accept: ["1/2"] },
  cos90: { value: 0, accept: ["0"] },
  tan0: { value: 0, accept: ["0"] },
  tan30: { value: 1 / Math.sqrt(3), accept: ["1/sqrt(3)", "sqrt(3)/3", "√3/3", "1/root 3", "root 3/3"] },
  tan45: { value: 1, accept: ["1"] },
  tan60: { value: Math.sqrt(3), accept: ["sqrt(3)", "√3", "root 3"] },
};

const RATIOS: readonly (readonly [number, number, number])[] = [
  [3, 4, 5],
  [5, 12, 13],
  [8, 15, 17],
  [7, 24, 25],
  [20, 21, 29],
];

function special(rng: Rng): Problem {
  const fn = rng.pick(["sin", "cos", "tan"] as const);
  const angles = fn === "tan" ? [0, 30, 45, 60] : [0, 30, 45, 60, 90];
  const degrees = rng.pick(angles);
  const row = SPECIAL[`${fn}${degrees}`];
  if (!row) throw new Error(`missing trig value ${fn}${degrees}`);
  const rooted = row.accept.some((form) => /sqrt|√|root/.test(form));
  return buildProblem({
    tierId: "trigonometry",
    prompt: `What is ${fn}(${degrees}°)?`,
    answer: row.value,
    tolerance: 0,
    formatHint: rooted ? HINT_ROOT : HINT_FRAC,
    accept: row.accept,
    given: [degrees],
    tex: `\\${fn}(${degrees}^{\\circ}) = ?`,
    visual: { kind: "unit-circle", degrees, caption: `${fn}(${degrees}°)` },
  });
}

function ratio(rng: Rng): Problem {
  const [opposite, adjacent, hypotenuse] = rng.pick(RATIOS);
  const fn = rng.pick(["sin", "cos"] as const);
  const numerator = fn === "sin" ? opposite : adjacent;
  return buildProblem({
    tierId: "trigonometry",
    prompt: `In a right triangle, the side opposite angle A is ${opposite}, the adjacent side is ${adjacent}, and the hypotenuse is ${hypotenuse}. What is ${fn}(A)?`,
    answer: numerator / hypotenuse,
    tolerance: 0,
    formatHint: HINT_FRAC,
    accept: [`${numerator}/${hypotenuse}`],
    given: [opposite, adjacent, hypotenuse],
    tex: `\\${fn}(A) = ?`,
    visual: {
      kind: "shape",
      shape: "right-triangle",
      labels: { a: String(opposite), b: String(adjacent), c: String(hypotenuse) },
      caption: `${fn}(A)`,
    },
  });
}

export function makeTrigonometry(rng: Rng): Problem {
  return rng.pick([special, ratio])(rng);
}
