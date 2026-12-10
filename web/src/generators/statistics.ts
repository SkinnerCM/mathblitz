import type { Rng } from "../rng";
import type { ChoiceSpec, Problem } from "../types";
import { HINT_FRAC, HINT_INT, buildProblem } from "./format";
import { bandFor } from "./support";

const TIER = "statistics" as const;
const DECIDE = "\\text{(r) reject } H_0 \\qquad \\text{(f) fail to reject } H_0";
const DECISION: ChoiceSpec = {
  correct: "reject",
  options: [
    { token: "reject", label: "reject", letter: "r" },
    { token: "fail", label: "fail to reject", aliases: ["fail"], letter: "f" },
  ],
};

function ask(problem: Omit<Problem, "tierId" | "tolerance" | "visual"> & { tolerance?: number }): Problem {
  // No visual: tex states the whole question, critical values included.
  return buildProblem({ ...problem, tolerance: problem.tolerance ?? 0, tierId: TIER });
}

/** n a perfect square and sigma a multiple of sqrt(n), so sigma / sqrt(n) is the integer `error`. */
function squareSample(rng: Rng, roots: readonly number[], maxError: number): { n: number; sigma: number; root: number; error: number } {
  const root = rng.pick(roots);
  const error = rng.int(1, maxError);
  return { n: root * root, sigma: error * root, root, error };
}

function fracTex(num: number, den: number): string {
  return `\\tfrac{${num}}{${den}}`;
}

// ---------- sampling ----------

function updatedMean(rng: Rng): Problem {
  let count = rng.int(2, 8);
  let mean = rng.int(2, 16);
  let next = rng.int(Math.max(1, mean - 6), mean + 8);
  let extra = next * (count + 1) - count * mean;
  if (extra < 0 || extra > 60) {
    count = 4;
    mean = 10;
    extra = 20;
    next = 12;
  }
  return ask({
    prompt: `${count} observations average ${mean}. One more observation is ${extra}. What is the new average?`,
    answer: next,
    formatHint: HINT_INT,
    given: [count, mean, extra],
    tex: `n = ${count},\\quad \\bar{x} = ${mean}\n\\text{one more observation: } ${extra}\n\\bar{x}_{\\text{new}} = ?`,
  });
}

function standardError(rng: Rng): Problem {
  const { n, sigma, error } = squareSample(rng, [2, 3, 4, 5, 6, 10], 5);
  return ask({
    prompt: `A sample of ${n} draws comes from a population with standard deviation ${sigma}. What is the standard error of the sample mean?`,
    answer: error,
    formatHint: HINT_INT,
    given: [n, sigma],
    tex: `n = ${n},\\quad \\sigma = ${sigma}\n\\operatorname{SE}(\\bar{x}) = \\sigma / \\sqrt{n} = ?`,
  });
}

function proportionError(rng: Rng): Problem {
  // sqrt(p(1 - p)) is 1/2, 2/5, or 3/10 for these p.
  const [num, den, spread, spreadDen] = rng.pick([
    [1, 2, 1, 2],
    [1, 5, 2, 5],
    [4, 5, 2, 5],
    [1, 10, 3, 10],
    [9, 10, 3, 10],
  ] as const);
  const root = rng.pick([2, 3, 4, 5, 6, 10]);
  const n = root * root;
  return ask({
    prompt: `A sample proportion is ${num}/${den} from a sample of ${n}. Using the square root of p(1 - p) / n, what is the standard error?`,
    answer: spread / (spreadDen * root),
    formatHint: HINT_FRAC,
    given: [num, den, n],
    tex: `\\hat{p} = ${fracTex(num, den)},\\quad n = ${n}\n\\operatorname{SE}(\\hat{p}) = \\sqrt{\\hat{p}(1 - \\hat{p}) / n} = ?`,
  });
}

// ---------- confidence intervals ----------

function intervalTwo(rng: Rng): Problem {
  const { n, sigma, error } = squareSample(rng, [2, 3, 4, 5, 6], 4);
  const mean = rng.int(8, 30);
  return ask({
    prompt: `The sample mean is ${mean}, the sample size is ${n}, and the known population standard deviation is ${sigma}. The critical value is given as 2. What is the lower end of the confidence interval for the mean?`,
    answer: mean - 2 * error,
    formatHint: HINT_INT,
    given: [mean, n, sigma],
    tex: `\\bar{x} = ${mean},\\quad n = ${n},\\quad \\sigma = ${sigma},\\quad z^{*} = 2\n\\text{lower end of the interval } \\bar{x} - z^{*}\\sigma/\\sqrt{n} = ?`,
  });
}

function interval196(rng: Rng): Problem {
  const { n, sigma, error } = squareSample(rng, [2, 3, 4, 5, 6], 4);
  const mean = rng.int(12, 60);
  const upper = rng.next() < 0.5;
  // 1.96 times an integer has at most two decimals, so the rounded answer is exact.
  const margin = Math.round(196 * error) / 100;
  const value = Math.round((upper ? mean + margin : mean - margin) * 100) / 100;
  return ask({
    prompt: `The sample mean is ${mean}, the sample size is ${n}, and the known population standard deviation is ${sigma}. The critical value is given as 1.96. What is the ${upper ? "upper" : "lower"} end of the 95% confidence interval for the mean?`,
    answer: value,
    tolerance: 0.005,
    formatHint: "Round half up to 2 decimals.",
    given: [mean, n, sigma],
    tex: `\\bar{x} = ${mean},\\quad n = ${n},\\quad \\sigma = ${sigma},\\quad z^{*} = 1.96\n\\text{${upper ? "upper" : "lower"} end of the 95\\% interval for } \\mu = ?`,
  });
}

function tInterval(rng: Rng): Problem {
  const { n, sigma: deviation, error } = squareSample(rng, [2, 3, 4, 5], 3);
  const critical = rng.pick([2, 3]);
  const mean = rng.int(6, 24);
  return ask({
    prompt: `The sample mean is ${mean}, n = ${n}, and the sample standard deviation is ${deviation}. The t critical value for ${n - 1} degrees of freedom is given as ${critical}, a simplified stand-in for the table value. What is the upper end of the interval for the mean?`,
    answer: mean + critical * error,
    formatHint: HINT_INT,
    given: [mean, n, deviation, critical],
    tex: `\\bar{x} = ${mean},\\quad n = ${n},\\quad s = ${deviation},\\quad t^{*}_{${n - 1}} = ${critical} \\ \\text{(simplified)}\n\\text{upper end } \\bar{x} + t^{*} s/\\sqrt{n} = ?`,
  });
}

function divisors(value: number): number[] {
  const out: number[] = [];
  for (let d = 2; d < value; d += 1) if (value % d === 0) out.push(d);
  return out;
}

function chiSquare(rng: Rng): Problem {
  const df = rng.pick([4, 6, 8]);
  const variance = rng.int(2, 8);
  const mass = df * variance;
  const options = divisors(mass);
  let low = rng.pick(options.slice(0, Math.max(1, Math.ceil(options.length / 2))));
  let high = rng.pick(options.filter((value) => value > low));
  if (high === undefined) {
    low = 2;
    high = mass / 2 > 2 ? mass / 2 : mass;
  }
  const askLower = rng.next() < 0.5;
  return ask({
    prompt: `n = ${df + 1} and the sample variance is ${variance}. The chi-square critical values are given as ${low} (lower) and ${high} (upper), simplified stand-ins for table values. What is the ${askLower ? "lower" : "upper"} end of the confidence interval for the variance?`,
    answer: askLower ? mass / high : mass / low,
    formatHint: HINT_FRAC,
    given: [df + 1, variance, low, high],
    tex: `n = ${df + 1},\\quad s^{2} = ${variance},\\quad \\chi^{2}_{\\text{lo}} = ${low},\\quad \\chi^{2}_{\\text{hi}} = ${high}\\ \\text{(simplified)}\n\\text{${askLower ? "lower" : "upper"} end of } \\left[\\frac{(n-1)s^{2}}{\\chi^{2}_{\\text{hi}}},\\ \\frac{(n-1)s^{2}}{\\chi^{2}_{\\text{lo}}}\\right] = ?`,
  });
}

// ---------- tests ----------

function fStatistic(rng: Rng): Problem {
  const small = rng.int(2, 6);
  const ratio = rng.int(2, 5);
  return ask({
    prompt: `One sample variance is ${small * ratio} and the other is ${small}. What is the F statistic, larger variance divided by smaller?`,
    answer: ratio,
    formatHint: HINT_INT,
    given: [small * ratio, small],
    tex: `s_1^{2} = ${small * ratio},\\quad s_2^{2} = ${small}\nF = s_{\\text{larger}}^{2} / s_{\\text{smaller}}^{2} = ?`,
  });
}

function fDecision(rng: Rng): Problem {
  const stat = rng.int(2, 9);
  let critical = rng.int(2, 9);
  if (critical === stat) critical += rng.pick([-1, 1]);
  const reject = stat > critical;
  return ask({
    prompt: `The F statistic is ${stat} and the critical value is given as ${critical}. Do you reject equal variances?`,
    answer: [],
    formatHint: "Enter reject (r) or fail (f).",
    choice: { ...DECISION, correct: reject ? "reject" : "fail" },
    given: [stat, critical],
    tex: `H_0: \\sigma_1^{2} = \\sigma_2^{2},\\quad F = ${stat},\\quad F^{*} = ${critical}\n\\text{Decision?}\n${DECIDE}`,
  });
}

function zStatistic(rng: Rng): Problem {
  const { n, sigma, error } = squareSample(rng, [2, 3, 4, 5, 6], 4);
  const stat = rng.pick([-3, -2, -1, 1, 2, 3, 4, 5]);
  const nil = rng.int(20, 50);
  const mean = nil + stat * error;
  return ask({
    prompt: `The null mean is ${nil}. The sample mean is ${mean}, the known standard deviation is ${sigma}, and n = ${n}. What is the z statistic?`,
    answer: stat,
    formatHint: HINT_INT,
    given: [mean, nil, sigma, n],
    tex: `H_0: \\mu = ${nil},\\quad \\bar{x} = ${mean},\\quad \\sigma = ${sigma},\\quad n = ${n}\nz = \\frac{\\bar{x} - \\mu_0}{\\sigma/\\sqrt{n}} = ?`,
  });
}

function zDecision(rng: Rng): Problem {
  const twoSided = rng.next() < 0.5;
  const critical = twoSided ? 1.96 : 1.64;
  let stat = rng.int(-30, 30) / 10;
  if (Math.abs(Math.abs(stat) - critical) < 0.05) stat = stat < 0 ? stat - 0.3 : stat + 0.3;
  stat = Math.round(stat * 10) / 10;
  const reject = twoSided ? Math.abs(stat) > critical : stat > critical;
  return ask({
    prompt: twoSided
      ? `A two-sided z test has statistic ${stat} and critical value 1.96. What is the decision?`
      : `The alternative is that the mean is greater than the null. The statistic is ${stat} and the critical value is 1.64. What is the decision?`,
    answer: [],
    formatHint: "Enter reject (r) or fail (f).",
    choice: { ...DECISION, correct: reject ? "reject" : "fail" },
    given: [stat, critical],
    tex: twoSided
      ? `H_1: \\mu \\ne \\mu_0 \\text{ (two-sided)},\\quad z = ${stat},\\quad z^{*} = 1.96\n\\text{Decision?}\n${DECIDE}`
      : `H_1: \\mu > \\mu_0 \\text{ (one-sided)},\\quad z = ${stat},\\quad z^{*} = 1.64\n\\text{Decision?}\n${DECIDE}`,
  });
}

function typeOne(rng: Rng): Problem {
  const [alphaText, num, den] = rng.pick([
    ["0.01", 1, 100],
    ["0.025", 1, 40],
    ["0.05", 1, 20],
    ["0.1", 1, 10],
  ] as const);
  const askReject = rng.next() < 0.5;
  return ask({
    prompt: askReject
      ? `A test is built at alpha = ${alphaText}. When the null hypothesis is true, what is the probability that the test rejects it?`
      : `A test is built at alpha = ${alphaText}. When the null hypothesis is true, what is the probability that the test does not reject it?`,
    answer: askReject ? num / den : (den - num) / den,
    formatHint: HINT_FRAC,
    given: [num, den],
    tex: `\\alpha = ${alphaText},\\quad H_0 \\text{ true}\nP(\\text{${askReject ? "reject" : "do not reject"} } H_0) = ?`,
  });
}

// ---------- sample size ----------

function sampleSquare(rng: Rng): Problem {
  const copies = rng.int(2, 8);
  const margin = rng.pick([1, 2, 4]);
  const sigma = margin * copies;
  return ask({
    prompt: `You want a margin of error of ${margin}. The population standard deviation is ${sigma} and the critical value is 2. What sample size do you need? Use n = (critical value times sigma divided by the margin) squared.`,
    answer: (2 * copies) ** 2,
    formatHint: HINT_INT,
    given: [margin, sigma],
    tex: `E = ${margin},\\quad \\sigma = ${sigma},\\quad z^{*} = 2\nn = \\left(\\frac{z^{*}\\sigma}{E}\\right)^{2} = ?`,
  });
}

function sampleRound(rng: Rng): Problem {
  const sigma = rng.int(3, 15);
  const margin = rng.pick([1, 2, 3, 4, 5]);
  // ceil((1.96 sigma / margin)^2) in integers: (196 sigma)^2 / (100 margin)^2.
  const top = (196 * sigma) ** 2;
  const bottom = (100 * margin) ** 2;
  const size = Math.floor((top + bottom - 1) / bottom);
  return ask({
    prompt: `You want a margin of error of ${margin}. The population standard deviation is ${sigma} and the critical value is 1.96. What sample size do you need? Round up to the next whole number.`,
    answer: size,
    formatHint: HINT_INT,
    given: [sigma, margin],
    tex: `E = ${margin},\\quad \\sigma = ${sigma},\\quad z^{*} = 1.96\nn = \\left\\lceil \\left(\\frac{z^{*}\\sigma}{E}\\right)^{2} \\right\\rceil = ?`,
  });
}

export function makeStatistics(rng: Rng, solved = 0): Problem {
  const band = bandFor(solved);
  if (band === "early") return rng.pick([updatedMean, standardError, intervalTwo, sampleSquare, fStatistic])(rng);
  if (band === "mid") return rng.pick([proportionError, interval196, tInterval, zStatistic, zDecision, typeOne])(rng);
  return rng.pick([chiSquare, fDecision, zDecision, interval196, sampleRound, typeOne, proportionError])(rng);
}
