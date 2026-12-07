import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_INT, buildProblem, linearExpr, nonzero, sample } from "./format";

function equation(rng: Rng): Problem {
  const slope = nonzero(rng, -8, 8);
  const x = rng.int(-12, 12);
  const intercept = rng.int(-10, 10);
  const right = slope * x + intercept;
  const expr = linearExpr(slope, intercept);
  return buildProblem({
    tierId: "algebra-1",
    prompt: `Solve ${expr} = ${right} for x.`,
    answer: x,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [slope, intercept, right],
    visual: { kind: "card", lines: [`${expr} = ${right}`], caption: "linear equation" },
  });
}

function slopeProblem(rng: Rng): Problem {
  const slope = rng.int(-5, 5);
  const x1 = rng.int(-6, 3);
  const y1 = rng.int(-6, 6);
  const run = rng.int(1, 5);
  const x2 = x1 + run;
  const y2 = y1 + slope * run;
  return buildProblem({
    tierId: "algebra-1",
    prompt: `What is the slope of the line through (${x1}, ${y1}) and (${x2}, ${y2})?`,
    answer: slope,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [x1, y1, x2, y2],
    visual: {
      kind: "plane",
      points: [
        { x: x1, y: y1, label: "A" },
        { x: x2, y: y2, label: "B" },
      ],
      segment: [
        { x: x1, y: y1 },
        { x: x2, y: y2 },
      ],
      caption: "two points",
    },
  });
}

function evaluateFn(rng: Rng): Problem {
  const slope = nonzero(rng, -6, 6);
  const intercept = rng.int(-8, 8);
  const x = rng.int(-5, 5);
  const expr = linearExpr(slope, intercept);
  const y = slope * x + intercept;
  return buildProblem({
    tierId: "algebra-1",
    prompt: `f(x) = ${expr}. What is f(${x})?`,
    answer: y,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [slope, intercept, x],
    visual: {
      kind: "plot",
      points: sample((t) => slope * t + intercept, -6, 6),
      marks: [{ x, y, label: "f(x)" }],
      caption: `f(x) = ${expr}`,
    },
  });
}

function intercept(rng: Rng): Problem {
  const slope = nonzero(rng, -6, 6);
  const cross = rng.int(-9, 9);
  const expr = linearExpr(slope, cross);
  return buildProblem({
    tierId: "algebra-1",
    prompt: `The line y = ${expr} crosses the y-axis at what y-value?`,
    answer: cross,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [slope, cross],
    visual: {
      kind: "plot",
      points: sample((t) => slope * t + cross, -6, 6),
      marks: [{ x: 0, y: cross, label: "intercept" }],
      caption: `y = ${expr}`,
    },
  });
}

export function makeAlgebra1(rng: Rng): Problem {
  return rng.pick([equation, slopeProblem, evaluateFn, intercept])(rng);
}
