import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_INT, answerHidden, buildProblem, curveWithoutAnswers, dropHiddenAnswers, exprTex, linearExpr, nonzero, sample } from "./format";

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
    tex: `${exprTex(expr)} = ${right}\nx = ?`,
    visual: { kind: "card", lines: [`${expr} = ${right}`, "x = ?"], caption: "linear equation" },
  });
}

function slopeProblem(rng: Rng): Problem {
  const slope = rng.int(-5, 5);
  const x1 = rng.int(-6, 3);
  const y1 = rng.int(-6, 6);
  const run = rng.int(1, 5);
  const x2 = x1 + run;
  const y2 = y1 + slope * run;
  const prompt = `What is the slope of the line through (${x1}, ${y1}) and (${x2}, ${y2})?`;
  const answers = [slope];
  return buildProblem({
    tierId: "algebra-1",
    prompt,
    answer: slope,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [x1, y1, x2, y2],
    tex: "\\text{slope} = ?",
    visual: {
      kind: "plane",
      points: dropHiddenAnswers(
        [
          { x: x1, y: y1, label: `(${x1}, ${y1})` },
          { x: x2, y: y2, label: `(${x2}, ${y2})` },
        ],
        prompt,
        answers,
      ),
      segment: dropHiddenAnswers(
        [
          { x: x1, y: y1 },
          { x: x2, y: y2 },
        ],
        prompt,
        answers,
      ) as [{ x: number; y: number }, { x: number; y: number }],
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
  const prompt = `f(x) = ${expr}. What is f(${x})?`;
  return buildProblem({
    tierId: "algebra-1",
    prompt,
    answer: y,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [slope, intercept, x],
    tex: `f(x) = ${exprTex(expr)}\nf(${x}) = ?`,
    visual: { kind: "card", lines: [`f(x) = ${expr}`, `f(${x}) = ?`], caption: "evaluate" },
  });
}

function intercept(rng: Rng): Problem {
  const slope = nonzero(rng, -6, 6);
  const cross = rng.int(-9, 9);
  const expr = linearExpr(slope, cross);
  const prompt = `The line y = ${expr} crosses the y-axis at what y-value?`;
  return buildProblem({
    tierId: "algebra-1",
    prompt,
    answer: cross,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [slope, cross],
    tex: `y = ${exprTex(expr)}\n\\text{y-intercept} = ?`,
    visual: {
      kind: "plot",
      points: curveWithoutAnswers(sample((t) => slope * t + cross, -6, 6), prompt, [cross]),
      ...(answerHidden(prompt, [cross], 0) ? {} : { pins: [{ x: 0, label: "?" }] }),
      caption: `y = ${expr}`,
    },
  });
}

export function makeAlgebra1(rng: Rng): Problem {
  return rng.pick([equation, slopeProblem, evaluateFn, intercept])(rng);
}
