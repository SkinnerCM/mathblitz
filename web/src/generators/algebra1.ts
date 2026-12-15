import type { Rng } from "../rng";
import type { ChoiceSpec, Problem } from "../types";
import { HINT_INT, answerHidden, buildProblem, curveWithoutAnswers, dropHiddenAnswers, exprTex, linearExpr, nonzero, sample } from "./format";
import { bandFor } from "./support";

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

type SystemKind = "one" | "none" | "infinite";

const SYSTEM_CHOICE: ChoiceSpec = {
  correct: "one",
  options: [
    { token: "one", label: "one", letter: "1" },
    { token: "none", label: "none", letter: "0" },
    { token: "infinite", label: "infinite", letter: "i", aliases: ["infinitely many"] },
  ],
};

function systemChoice(kind: SystemKind): ChoiceSpec {
  return { ...SYSTEM_CHOICE, correct: kind };
}

/** ax + by = c. A zero x coefficient is a horizontal line. */
function standardPlain(a: number, b: number, c: number): string {
  const chunks: string[] = [];
  const push = (coeff: number, variable: string) => {
    if (coeff === 0) return;
    const mag = Math.abs(coeff);
    const body = mag === 1 ? variable : `${mag}${variable}`;
    if (chunks.length === 0) chunks.push(coeff < 0 ? `-${body}` : body);
    else chunks.push(`${coeff < 0 ? "-" : "+"} ${body}`);
  };
  push(a, "x");
  push(b, "y");
  return `${chunks.join(" ") || "0"} = ${c}`;
}

function classifySystem(a1: number, b1: number, c1: number, a2: number, b2: number, c2: number): SystemKind {
  if (a1 * b2 - a2 * b1 !== 0) return "one";
  if (a1 * c2 === a2 * c1 && b1 * c2 === b2 * c1) return "infinite";
  return "none";
}

function systemProblem(rng: Rng, solved: number): Problem {
  const band = bandFor(solved);
  const kind = rng.pick(["one", "none", "infinite"] as const);
  const slope1 = nonzero(rng, -5, 5);
  const intercept1 = rng.int(-6, 6);
  let slope2 = slope1;
  let intercept2 = intercept1;
  if (kind === "none") intercept2 = intercept1 + nonzero(rng, -4, 4);
  if (kind === "one") {
    slope2 = nonzero(rng, -5, 5);
    for (let attempt = 0; attempt < 8 && slope2 === slope1; attempt += 1) slope2 = nonzero(rng, -6, 6);
    if (slope2 === slope1) slope2 = slope1 > 0 ? slope1 - 1 : slope1 + 1;
    intercept2 = rng.int(-6, 6);
  }
  const scale1 = band === "late" ? rng.int(2, 6) : 1;
  const scale2 = band === "early" ? 1 : rng.int(2, band === "mid" ? 4 : 6);
  const line1 = { a: -scale1 * slope1, b: scale1, c: scale1 * intercept1 };
  const line2 = { a: -scale2 * slope2, b: scale2, c: scale2 * intercept2 };
  const showSlope = (slope: number, intercept: number) => `y = ${linearExpr(slope, intercept)}`;
  const showStandard = (line: { a: number; b: number; c: number }) => standardPlain(line.a, line.b, line.c);
  const first =
    band === "late" ? showStandard(line1) : showSlope(slope1, intercept1);
  const second = band === "early" ? showSlope(slope2, intercept2) : showStandard(line2);
  const prompt = `System. How many solutions do these lines have?\n${first}\n${second}`;
  const found = classifySystem(line1.a, line1.b, line1.c, line2.a, line2.b, line2.c);
  return buildProblem({
    tierId: "algebra-1",
    prompt,
    answer: [],
    tolerance: 0,
    formatHint: "Enter one (1), none (0), or infinite (i).",
    choice: systemChoice(found),
    given: [line1.a, line1.b, line1.c, line2.a, line2.b, line2.c],
    tex: `${exprTex(first)}\n${exprTex(second)}\n\\text{one, none, or infinite?}`,
  });
}

export function makeAlgebra1(rng: Rng, solved = 0): Problem {
  const roll = rng.int(0, 4);
  if (roll >= 3) return systemProblem(rng, solved);
  return rng.pick([equation, slopeProblem, evaluateFn, intercept])(rng);
}
