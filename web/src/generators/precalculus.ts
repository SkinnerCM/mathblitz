import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_INT, angleTex, answerHidden, buildProblem, curveWithoutAnswers, dropHiddenAnswers, exprTex, linearExpr, nonzero, sample } from "./format";

function arithmeticSequence(rng: Rng): Problem {
  const first = rng.int(-5, 12);
  const difference = nonzero(rng, -6, 8);
  const n = rng.int(4, 10);
  const term = first + (n - 1) * difference;
  const prompt = `An arithmetic sequence starts at ${first} and has common difference ${difference}. What is term ${n}?`;
  const points = dropHiddenAnswers(
    [1, 2, 3]
      .filter((index) => index < n)
      .map((index) => ({
        x: index,
        y: first + (index - 1) * difference,
        label: `a${index}`,
      })),
    prompt,
    [term],
  );
  return buildProblem({
    tierId: "precalculus",
    prompt,
    answer: term,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [first, difference, n],
    tex: `a_{1} = ${first}\nd = ${difference}\na_{${n}} = ?`,
    visual: { kind: "plane", points, caption: "arithmetic sequence" },
  });
}

function geometricSequence(rng: Rng): Problem {
  const first = rng.int(1, 4);
  const ratio = rng.pick([2, 3, -2]);
  const n = ratio === -2 ? rng.int(3, 6) : rng.int(3, 5);
  const term = first * ratio ** (n - 1);
  return buildProblem({
    tierId: "precalculus",
    prompt: `A geometric sequence starts at ${first} with common ratio ${ratio}. What is term ${n}?`,
    answer: term,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [first, ratio, n],
    tex: `a_{1} = ${first}\nr = ${ratio}\na_{${n}} = ?`,
    visual: { kind: "card", lines: [`a₁ = ${first}`, `r = ${ratio}`, `n = ${n}`], caption: "geometric sequence" },
  });
}

function composition(rng: Rng): Problem {
  const a = nonzero(rng, -4, 5);
  const b = rng.int(-6, 6);
  const c = nonzero(rng, -4, 5);
  const d = rng.int(-6, 6);
  const k = rng.int(-4, 6);
  const inner = c * k + d;
  return buildProblem({
    tierId: "precalculus",
    prompt: `f(x) = ${linearExpr(a, b)} and g(x) = ${linearExpr(c, d)}. What is f(g(${k}))?`,
    answer: a * inner + b,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [a, b, c, d, k],
    tex: `f(x) = ${exprTex(linearExpr(a, b))}\ng(x) = ${exprTex(linearExpr(c, d))}\nf(g(${k})) = ?`,
    visual: {
      kind: "card",
      lines: [`f(x) = ${linearExpr(a, b)}`, `g(x) = ${linearExpr(c, d)}`],
      caption: "composition",
    },
  });
}

function averageRate(rng: Rng): Problem {
  const a = nonzero(rng, -4, 5);
  const start = rng.int(-4, 3);
  const end = start + rng.int(1, 5);
  const expr = a === 1 ? "x²" : a === -1 ? "-x²" : `${a}x²`;
  const f = (x: number) => a * x * x;
  const prompt = `For f(x) = ${expr}, what is the average rate of change from x = ${start} to x = ${end}?`;
  const answer = a * (start + end);
  const rawMarks = [
    { x: start, y: f(start), label: String(start) },
    { x: end, y: f(end), label: String(end) },
  ];
  const marks = dropHiddenAnswers(rawMarks, prompt, [answer]);
  const pins = rawMarks
    .filter((mark) => !answerHidden(prompt, [answer], mark.x) && answerHidden(prompt, [answer], mark.y))
    .map((mark) => ({ x: mark.x, label: mark.label }));
  return buildProblem({
    tierId: "precalculus",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [a, start, end],
    tex: `f(x) = ${exprTex(expr)}\n\\frac{f(${end}) - f(${start})}{${end} - (${start})} = ?`,
    visual: {
      kind: "plot",
      points: curveWithoutAnswers(sample(f, start - 2, end + 2), prompt, [answer]),
      marks,
      ...(pins.length > 0 ? { pins } : {}),
      caption: `f(x) = ${expr}`,
    },
  });
}

function radians(rng: Rng): Problem {
  const choices: readonly { label: string; degrees: number }[] = [
    { label: "π/6", degrees: 30 },
    { label: "π/4", degrees: 45 },
    { label: "π/3", degrees: 60 },
    { label: "π/2", degrees: 90 },
    { label: "π", degrees: 180 },
    { label: "3π/2", degrees: 270 },
    { label: "2π", degrees: 360 },
  ];
  const picked = rng.pick(choices);
  return buildProblem({
    tierId: "precalculus",
    prompt: `How many degrees is ${picked.label} radians?`,
    answer: picked.degrees,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [picked.degrees],
    tex: angleTex(picked.label),
    visual: { kind: "unit-circle", rayLabel: picked.label, caption: picked.label },
  });
}

export function makePrecalculus(rng: Rng): Problem {
  return rng.pick([arithmeticSequence, geometricSequence, composition, averageRate, radians])(rng);
}
