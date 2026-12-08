import type { Rng } from "../rng";
import type { Problem, Pt, VisualSpec } from "../types";
import { HINT_FRAC, HINT_INT, buildProblem, hideAnswer, shownInPrompt } from "./format";

function combinations(n: number, k: number): number {
  const small = Math.min(k, n - k);
  let value = 1;
  for (let i = 1; i <= small; i += 1) value = (value * (n - small + i)) / i;
  return value;
}

function permutations(n: number, k: number): number {
  let value = 1;
  for (let i = 0; i < k; i += 1) value *= n - i;
  return value;
}

function countBars(prompt: string, answers: readonly number[]): VisualSpec {
  return {
    kind: "bars",
    bars: [1, 2, 3, 4].map((x) => ({ x, h: hideAnswer(x, prompt, answers) })),
    caption: "counting",
  };
}

function choose(rng: Rng): Problem {
  const n = rng.int(6, 10);
  const k = rng.int(2, Math.min(4, n - 2));
  const answer = combinations(n, k);
  const prompt = `How many ways can you choose ${k} items from ${n}?`;
  return buildProblem({
    tierId: "probability",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [n, k],
    tex: `\\binom{${n}}{${k}} = ?`,
    visual: countBars(prompt, [answer]),
  });
}

function arrange(rng: Rng): Problem {
  const n = rng.int(5, 8);
  const k = rng.int(2, 3);
  const answer = permutations(n, k);
  const prompt = `How many ordered arrangements of ${k} items can you make from ${n}?`;
  return buildProblem({
    tierId: "probability",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [n, k],
    tex: `P(${n}, ${k}) = ?`,
    visual: countBars(prompt, [answer]),
  });
}

function inclusion(rng: Rng): Problem {
  const left = rng.int(12, 24);
  const right = rng.int(10, 20);
  const both = rng.int(2, Math.min(left, right) - 1);
  const answer = left + right - both;
  const prompt = `|A| = ${left}, |B| = ${right}, and |A and B| = ${both}. What is |A or B|?`;
  return buildProblem({
    tierId: "probability",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [left, right, both],
    tex: `|A| = ${left},\\ |B| = ${right},\\ |A \\cap B| = ${both}\n|A \\cup B| = ?`,
    visual: {
      kind: "bars",
      bars: [
        { x: 1, h: left },
        { x: 2, h: right },
        { x: 3, h: both },
      ],
      caption: "sets",
    },
  });
}

function conditional(rng: Rng): Problem {
  const inB = rng.pick([4, 5, 6, 8]);
  const joint = rng.int(1, inB - 1);
  const answer = joint / inB;
  const prompt = `${inB} equally likely outcomes are in B, and ${joint} of those are also in A. What is P(A|B)?`;
  return buildProblem({
    tierId: "probability",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_FRAC,
    given: [inB, joint],
    tex: `|B| = ${inB},\\ |A \\cap B| = ${joint}\nP(A \\mid B) = ?`,
    visual: {
      kind: "bars",
      bars: [
        { x: 1, h: inB },
        { x: 2, h: joint },
      ],
      caption: "conditional",
    },
  });
}

function bayes(rng: Rng): Problem {
  const favorA = rng.int(1, 3);
  let favorB = rng.int(1, 4);
  if (favorB === favorA) favorB = favorA === 4 ? 1 : favorA + 1;
  const total = Math.max(favorA, favorB) + rng.int(1, 3);
  const answer = favorA / (favorA + favorB);
  const prompt = `A fair choice is made between two sources. Source A has ${favorA} favorable out of ${total}, and source B has ${favorB} favorable out of ${total}. A favorable item is drawn. What is the probability it came from source A?`;
  return buildProblem({
    tierId: "probability",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_FRAC,
    given: [favorA, favorB, total],
    tex: `\\text{A: } ${favorA}/${total},\\ \\text{B: } ${favorB}/${total}\nP(A \\mid \\text{favorable}) = ?`,
    visual: {
      kind: "bars",
      bars: [
        { x: 1, h: favorA },
        { x: 2, h: favorB },
      ],
      caption: "two sources",
    },
  });
}

function binomial(rng: Rng): Problem {
  const n = rng.pick([3, 4, 5]);
  const k = rng.int(1, n - 1);
  const answer = combinations(n, k) / 2 ** n;
  const prompt = `X is binomial with n = ${n} and p = 1/2. What is P(X = ${k})?`;
  const answers = [answer];
  return buildProblem({
    tierId: "probability",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_FRAC,
    given: [n, k],
    tex: `X \\sim \\mathrm{Bin}(${n}, 1/2)\nP(X = ${k}) = ?`,
    visual: {
      kind: "bars",
      bars: Array.from({ length: n + 1 }, (_, index) => ({
        x: index + 1,
        h: hideAnswer(combinations(n, index), prompt, answers),
      })),
      shade: k,
      caption: "binomial",
    },
  });
}

function geometricVariance(rng: Rng): Problem {
  const n = rng.pick([3, 4, 5, 6]);
  const answer = n * (n - 1);
  const prompt = `Trials repeat until the first success, with success probability 1/${n}. What is the variance of the number of trials?`;
  const answers = [answer];
  return buildProblem({
    tierId: "probability",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [n],
    tex: `p = \\frac{1}{${n}}\n\\mathrm{Var}(X) = ?`,
    visual: {
      kind: "bars",
      bars: [1, 2, 3, 4, 5].map((trial) => ({
        x: trial,
        h: hideAnswer(((n - 1) / n) ** (trial - 1) / n, prompt, answers),
      })),
      caption: "geometric",
    },
  });
}

function poissonMoment(rng: Rng): Problem {
  const lambda = rng.pick([2, 3, 4, 5]);
  const answer = lambda * lambda;
  const prompt = `X is Poisson with mean ${lambda}. What is E[X(X - 1)]?`;
  const answers = [answer];
  return buildProblem({
    tierId: "probability",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [lambda],
    tex: `X \\sim \\mathrm{Poisson}(${lambda})\nE[X(X-1)] = ?`,
    visual: {
      kind: "bars",
      bars: [1, 2, 3].map((x) => ({ x, h: hideAnswer(x, prompt, answers) })),
      caption: "Poisson",
    },
  });
}

function uniform(rng: Rng): Problem {
  const n = rng.pick([5, 7, 11]);
  const mean = (n + 1) / 2;
  const variance = (n * n - 1) / 12;
  const askVariance = rng.next() < 0.5 && !shownInPrompt(`1 through ${n}`, variance);
  const answer = askVariance ? variance : mean;
  const prompt = askVariance
    ? `X is uniform on the integers 1 through ${n}. What is the variance?`
    : `X is uniform on the integers 1 through ${n}. What is the mean?`;
  return buildProblem({
    tierId: "probability",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [n],
    tex: askVariance
      ? `X \\sim \\mathrm{Unif}\\{1, \\ldots, ${n}\\}\n\\mathrm{Var}(X) = ?`
      : `X \\sim \\mathrm{Unif}\\{1, \\ldots, ${n}\\}\nE[X] = ?`,
    visual: {
      kind: "bars",
      bars: [
        { x: 1, h: 1 },
        { x: n, h: 1 },
      ],
      caption: "uniform",
    },
  });
}

function linearity(rng: Rng): Problem {
  const ex = rng.int(2, 6);
  const ey = rng.int(2, 6);
  const a = rng.pick([2, 3]);
  const b = rng.pick([2, 3]);
  const answer = a * ex + b * ey;
  const prompt = `E[X] = ${ex} and E[Y] = ${ey}. What is E[${a}X + ${b}Y]?`;
  return buildProblem({
    tierId: "probability",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [ex, ey, a, b],
    tex: `E[X] = ${ex},\\ E[Y] = ${ey}\nE[${a}X + ${b}Y] = ?`,
    visual: {
      kind: "bars",
      bars: [
        { x: 1, h: ex },
        { x: 2, h: ey },
      ],
      caption: "expectation",
    },
  });
}

function scaledVariance(rng: Rng): Problem {
  const scale = rng.pick([2, 3]);
  const shift = rng.pick([1, 5]);
  const variance = rng.pick([2, 3, 4]);
  const answer = scale * scale * variance;
  const prompt = `Var(X) = ${variance}. What is Var(${scale}X + ${shift})?`;
  return buildProblem({
    tierId: "probability",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [scale, shift, variance],
    tex: `\\mathrm{Var}(X) = ${variance}\n\\mathrm{Var}(${scale}X + ${shift}) = ?`,
    visual: {
      kind: "bars",
      bars: [{ x: scale, h: variance }],
      caption: "scaled variance",
    },
  });
}

function covariance(rng: Rng): Problem {
  const vx = rng.pick([2, 4, 9]);
  const vy = rng.pick([3, 4, 8]);
  const prompt = `X and Y are independent, with Var(X) = ${vx} and Var(Y) = ${vy}. What is Cov(X, Y)?`;
  return buildProblem({
    tierId: "probability",
    prompt,
    answer: 0,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [vx, vy],
    tex: `\\mathrm{Var}(X) = ${vx},\\ \\mathrm{Var}(Y) = ${vy}\n\\mathrm{Cov}(X, Y) = ?`,
    visual: {
      kind: "bars",
      bars: [
        { x: 1, h: vx },
        { x: 2, h: vy },
      ],
      caption: "independent",
    },
  });
}

function bell(prompt: string, answers: readonly number[]): Pt[] {
  const points: Pt[] = [];
  for (let i = 0; i <= 16; i += 1) {
    const x = -2.4 + (4.8 * i) / 16;
    const y = Math.exp(-0.5 * x * x);
    points.push({ x: hideAnswer(x, prompt, answers), y: hideAnswer(y, prompt, answers) });
  }
  return points;
}

function zScore(rng: Rng): Problem {
  const mean = rng.pick([10, 20, 40]);
  const sigma = rng.pick([2, 4, 5]);
  const score = rng.pick([-2, -1, 1, 2]);
  const x = mean + score * sigma;
  const prompt = `A normal distribution has mean ${mean} and standard deviation ${sigma}. What is the z-score of ${x}?`;
  return buildProblem({
    tierId: "probability",
    prompt,
    answer: score,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [mean, sigma, x],
    tex: `\\mu = ${mean},\\ \\sigma = ${sigma}\nz\\text{ of } ${x} = ?`,
    visual: { kind: "plot", points: bell(prompt, [score]), caption: "normal curve" },
  });
}

function pmf(rng: Rng): Problem {
  const low = rng.int(1, 3);
  const gap = rng.pick([4, 6, 8]);
  const high = low + gap;
  const mean = (low + high) / 2;
  const variance = (gap / 2) ** 2;
  const spoiled = shownInPrompt(`${low} or ${high}, probability 1/2`, variance);
  const askVariance = rng.next() < 0.5 && !spoiled;
  const answer = askVariance ? variance : mean;
  const prompt = askVariance
    ? `X is ${low} or ${high}, each with probability 1/2. What is the variance of X?`
    : `X is ${low} or ${high}, each with probability 1/2. What is the expected value of X?`;
  return buildProblem({
    tierId: "probability",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [low, high],
    tex: askVariance
      ? `P(X = ${low}) = P(X = ${high}) = \\frac{1}{2}\n\\mathrm{Var}(X) = ?`
      : `P(X = ${low}) = P(X = ${high}) = \\frac{1}{2}\nE[X] = ?`,
    visual: {
      kind: "bars",
      bars: [
        { x: low, h: 1 },
        { x: high, h: 1 },
      ],
      caption: "pmf",
    },
  });
}

export function makeProbability(rng: Rng): Problem {
  return rng.pick([
    choose,
    arrange,
    inclusion,
    conditional,
    bayes,
    binomial,
    geometricVariance,
    poissonMoment,
    uniform,
    linearity,
    scaledVariance,
    covariance,
    zScore,
    pmf,
  ])(rng);
}
