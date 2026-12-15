import type { Rng } from "../rng";
import type { ChoiceSpec, Problem } from "../types";
import { HINT_FRAC, HINT_INT, buildProblem } from "./format";
import { bandFor, type Band } from "./support";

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

type Pair = readonly [number, number];

const LINE_UP: readonly Pair[] = [[0, 1], [1, 3], [2, 5]];
const LINE_DOWN: readonly Pair[] = [[0, 5], [1, 3], [2, 1]];
const FLAT: readonly Pair[] = [[-1, 1], [0, -2], [1, 1]];
const MODERATE: readonly Pair[] = [[-2, -2], [-1, 1], [0, 0], [1, -1], [2, 2]];
const MODERATE_DOWN: readonly Pair[] = [[-2, 2], [-1, -1], [0, 0], [1, 1], [2, -2]];
const WEAK: readonly Pair[] = [[-2, -2], [-1, 0], [0, 1], [1, 2], [2, -1]];
const MODERATE_LINE: readonly Pair[] = [[-2, 2], [-1, 5], [0, 4], [1, 3], [2, 6]];

const DIRECTION: ChoiceSpec = {
  correct: "positive",
  options: [
    { token: "positive", label: "positive", letter: "p" },
    { token: "negative", label: "negative", letter: "n" },
    { token: "none", label: "none", letter: "o" },
  ],
};

const STRENGTH_OPTIONS: ChoiceSpec["options"] = [
  { token: "strong positive", label: "strong positive", letter: "1" },
  { token: "moderate positive", label: "moderate positive", letter: "2" },
  { token: "weak positive", label: "weak positive", letter: "3" },
  { token: "none", label: "none", letter: "0" },
  { token: "weak negative", label: "weak negative", letter: "4" },
  { token: "moderate negative", label: "moderate negative", letter: "5" },
  { token: "strong negative", label: "strong negative", letter: "6" },
];

const STRENGTH_HINT = "Enter the label, or its number: strong positive (1), moderate positive (2), weak positive (3), none (0), weak negative (4), moderate negative (5), strong negative (6).";
const STRENGTH_RULE = "Use this rule: an absolute value of 1 is strong, at least 1/2 and below 1 is moderate, above 0 and below 1/2 is weak, and 0 is none.";

function pointsText(points: readonly Pair[]): string {
  const parts = points.map(([x, y]) => `(${x}, ${y})`);
  if (parts.length <= 1) return parts[0] ?? "";
  return `${parts.slice(0, -1).join(", ")}, and ${parts[parts.length - 1]}`;
}

function pointsTex(points: readonly Pair[]): string {
  return points.map(([x, y]) => `(${x}, ${y})`).join(", ");
}

function flatPoints(points: readonly Pair[]): number[] {
  return points.flatMap(([x, y]) => [x, y]);
}

function fractionText(numerator: number, denominator: number): string {
  if (denominator === 1) return String(numerator);
  if (numerator < 0) return `-${fractionText(-numerator, denominator)}`;
  return `${numerator}/${denominator}`;
}

function strengthLabel(numerator: number, denominator: number): string {
  if (numerator === 0) return "none";
  const size = Math.abs(numerator) / denominator;
  const magnitude = size === 1 ? "strong" : size >= 0.5 ? "moderate" : "weak";
  return `${magnitude} ${numerator > 0 ? "positive" : "negative"}`;
}

function correlation(rng: Rng, band: Band): Problem {
  if (band === "early") {
    const [points, value] = rng.pick([
      [LINE_UP, 1],
      [LINE_DOWN, -1],
      [FLAT, 0],
    ] as const);
    return ask({
      prompt: `Correlation. The points are ${pointsText(points)}. What is the correlation r?`,
      answer: value,
      formatHint: HINT_INT,
      given: flatPoints(points),
      tex: `${pointsTex(points)}\nr = ?`,
    });
  }
  if (band === "mid") {
    const [points, numerator, denominator] = rng.pick([
      [MODERATE, 3, 5],
      [MODERATE_DOWN, -3, 5],
      [WEAK, 2, 5],
    ] as const);
    return ask({
      prompt: `Correlation. The points are ${pointsText(points)}. What is the correlation r?`,
      answer: numerator / denominator,
      formatHint: HINT_FRAC,
      given: flatPoints(points),
      tex: `${pointsTex(points)}\nr = ?`,
    });
  }
  if (rng.next() < 0.5) {
    const [product, xx, yy, numerator, denominator] = rng.pick([
      [6, 10, 10, 3, 5],
      [4, 10, 10, 2, 5],
      [-6, 10, 10, -3, 5],
      [0, 10, 10, 0, 1],
      [10, 10, 10, 1, 1],
    ] as const);
    return ask({
      prompt: `Correlation. The sum of products of deviations from the means is ${product}. The sum of squared x deviations is ${xx}, and the sum of squared y deviations is ${yy}. What is r?`,
      answer: numerator / denominator,
      formatHint: HINT_FRAC,
      given: [product, xx, yy],
      tex: `\\sum (x-\\bar{x})(y-\\bar{y}) = ${product},\\quad \\sum (x-\\bar{x})^{2} = ${xx},\\quad \\sum (y-\\bar{y})^{2} = ${yy}\nr = ?`,
    });
  }
  const [numerator, denominator] = rng.pick([
    [1, 1],
    [-1, 1],
    [3, 5],
    [-3, 5],
    [2, 5],
    [-2, 5],
    [0, 1],
  ] as const);
  const label = strengthLabel(numerator, denominator);
  return ask({
    prompt: `Correlation. r = ${fractionText(numerator, denominator)}. ${STRENGTH_RULE} What is the strength and direction?`,
    answer: [],
    formatHint: STRENGTH_HINT,
    choice: { correct: label, options: STRENGTH_OPTIONS },
    given: [numerator, denominator],
    tex: `r = ${numerator < 0 ? "-" : ""}\\tfrac{${Math.abs(numerator)}}{${denominator}}\n\\text{strength and direction?} `,
  });
}

function scatter(rng: Rng, band: Band): Problem {
  if (band !== "late") {
    const [points, token] = rng.pick(
      band === "early"
        ? ([
            [LINE_UP, "positive"],
            [LINE_DOWN, "negative"],
            [FLAT, "none"],
          ] as const)
        : ([
            [MODERATE, "positive"],
            [MODERATE_DOWN, "negative"],
            [WEAK, "positive"],
            [FLAT, "none"],
          ] as const),
    );
    return ask({
      prompt: `Scatter. The points are ${pointsText(points)}. Is the linear association positive, negative, or none?`,
      answer: [],
      formatHint: "Enter positive (p), negative (n), or none (o).",
      choice: { ...DIRECTION, correct: token },
      given: flatPoints(points),
      tex: `${pointsTex(points)}\n\\text{direction? positive (p), negative (n), or none (o)}`,
    });
  }
  const [sentence, label] = rng.pick([
    ["The points lie on a straight line that rises as x increases.", "strong positive"],
    ["The points lie on a straight line that falls as x increases.", "strong negative"],
    ["The points follow a clear but not perfect rise as x increases.", "moderate positive"],
    ["The points follow a clear but not perfect fall as x increases.", "moderate negative"],
    ["The points form a loose cloud that rises as x increases.", "weak positive"],
    ["The points form a loose cloud that falls as x increases.", "weak negative"],
    ["The points show no linear pattern.", "none"],
  ] as const);
  return ask({
    prompt: `Scatter. ${sentence} On a line means strong, clear but not perfect means moderate, loose means weak, and no linear pattern means none. What is the strength and direction?`,
    answer: [],
    formatHint: STRENGTH_HINT,
    choice: { correct: label, options: STRENGTH_OPTIONS },
    given: [],
    tex: `\\text{${sentence}}\n\\text{strength and direction?}`,
  });
}

function slopePlain(numerator: number, denominator: number): string {
  if (denominator === 1) return String(numerator);
  const sign = numerator < 0 ? "-" : "";
  return `${sign}(${Math.abs(numerator)}/${denominator})`;
}

function slopeTex(numerator: number, denominator: number): string {
  if (denominator === 1) return String(numerator);
  return `\\tfrac{${numerator}}{${denominator}}`;
}

function regression(rng: Rng, band: Band): Problem {
  const lines = band === "mid"
    ? ([[MODERATE_LINE, 3, 5, 4]] as const)
    : ([
        [LINE_UP, 2, 1, 1],
        [LINE_DOWN, -2, 1, 5],
        [MODERATE_LINE, 3, 5, 4],
      ] as const);
  const [points, slopeNum, slopeDen, intercept] = band === "early"
    ? rng.pick([[LINE_UP, 2, 1, 1], [LINE_DOWN, -2, 1, 5]] as const)
    : rng.pick(lines);
  if (band === "late") {
    return ask({
      prompt: `Regression. The points are ${pointsText(points)}. Enter the slope of the least-squares line, then the y-intercept.`,
      answer: [slopeNum / slopeDen, intercept],
      formatHint: HINT_FRAC,
      given: flatPoints(points),
      tex: `${pointsTex(points)}\n\\text{slope, then y-intercept} = ?`,
    });
  }
  const askSlope = rng.next() < 0.5;
  return ask({
    prompt: askSlope
      ? `Regression. The points are ${pointsText(points)}. What is the slope of the least-squares line?`
      : `Regression. The points are ${pointsText(points)}. What is the y-intercept of the least-squares line?`,
    answer: askSlope ? slopeNum / slopeDen : intercept,
    formatHint: askSlope && slopeDen !== 1 ? HINT_FRAC : HINT_INT,
    given: flatPoints(points),
    tex: `${pointsTex(points)}\n\\text{${askSlope ? "slope" : "y-intercept"}} = ?`,
  });
}

function prediction(rng: Rng, band: Band): Problem {
  const [numerator, denominator, intercept, step] = band === "early"
    ? [2, 1, 1, 1]
    : band === "mid"
      ? [1, 2, 3, 2]
      : [3, 5, 4, 5];
  const x = rng.int(0, 4) * step;
  const predicted = (numerator * x) / denominator + intercept;
  return ask({
    prompt: `Prediction. The fitted line is y = ${slopePlain(numerator, denominator)}x + ${intercept}. What is the predicted y when x = ${x}?`,
    answer: predicted,
    formatHint: HINT_FRAC,
    given: [numerator, denominator, intercept, x],
    tex: `y = ${slopeTex(numerator, denominator)}x + ${intercept},\\quad x = ${x}\n\\hat{y} = ?`,
  });
}

function residual(rng: Rng, band: Band): Problem {
  const [numerator, denominator, intercept, step] = band === "early"
    ? [2, 1, 1, 1]
    : band === "mid"
      ? [1, 2, 3, 2]
      : [3, 5, 4, 5];
  const x = rng.int(0, 4) * step;
  const gap = rng.int(-3, 3);
  const predicted = (numerator * x) / denominator + intercept;
  const observed = predicted + gap;
  return ask({
    prompt: `Residual. The fitted line is y = ${slopePlain(numerator, denominator)}x + ${intercept}. One point is (${x}, ${observed}). What is the residual, observed y minus predicted y?`,
    answer: gap,
    formatHint: HINT_INT,
    given: [numerator, denominator, intercept, x, observed],
    tex: `y = ${slopeTex(numerator, denominator)}x + ${intercept},\\quad (${x}, ${observed})\n\\text{residual} = ?`,
  });
}

function rSquared(rng: Rng, band: Band): Problem {
  const [numerator, denominator] = band === "early"
    ? rng.pick([[1, 1], [-1, 1], [0, 1]] as const)
    : rng.pick([[3, 5], [-3, 5], [2, 5], [-2, 5]] as const);
  const squareNum = numerator * numerator;
  const squareDen = denominator * denominator;
  if (band === "late" && rng.next() < 0.5) {
    return ask({
      prompt: `R squared. r squared is ${fractionText(squareNum, squareDen)}, the fraction of variance the line explains. How many percent of the variance is that?`,
      answer: (squareNum * 100) / squareDen,
      formatHint: HINT_INT,
      given: [squareNum, squareDen],
      tex: `r^{2} = ${fractionText(squareNum, squareDen)}\n\\text{percent of variance} = ?`,
    });
  }
  return ask({
    prompt: `R squared. r = ${fractionText(numerator, denominator)}. What is r squared, the fraction of variance the line explains?`,
    answer: squareNum / squareDen,
    formatHint: HINT_FRAC,
    given: [numerator, denominator],
    tex: `r = ${fractionText(numerator, denominator)}\nr^{2} = ?`,
  });
}

/** Correlation, scatter, regression, prediction, residuals, and r squared share one draw. */
function association(band: Band): (rng: Rng) => Problem {
  return (rng) => {
    const topic = rng.int(0, 5);
    if (topic === 0) return correlation(rng, band);
    if (topic === 1) return scatter(rng, band);
    if (topic === 2) return regression(rng, band);
    if (topic === 3) return prediction(rng, band);
    if (topic === 4) return residual(rng, band);
    return rSquared(rng, band);
  };
}

/**
 * Ask for degrees of freedom. Early is a single-sample mean.
 * Middle is a single-sample variance or a chi-square variance interval.
 * Late is a two-sample t-test.
 */
function degreesOfFreedom(rng: Rng, band: Band): Problem {
  if (band === "late") {
    const first = rng.int(3, 12);
    const second = rng.int(3, 12);
    return ask({
      prompt: `Degrees of freedom. A two-sample t-test uses n1 = ${first} and n2 = ${second}. Degrees of freedom are n1 + n2 - 2. What is df?`,
      answer: first + second - 2,
      formatHint: HINT_INT,
      given: [first, second],
      tex: `n_{1} = ${first},\\quad n_{2} = ${second}\ndf = n_{1} + n_{2} - 2 = ?`,
    });
  }
  const n = band === "early" ? rng.int(3, 12) : rng.int(4, 20);
  if (band === "mid" && rng.next() < 0.5) {
    return ask({
      prompt: `Degrees of freedom. A chi-square interval for a variance uses one sample of n = ${n}. Degrees of freedom for that interval are n - 1. What is df?`,
      answer: n - 1,
      formatHint: HINT_INT,
      given: [n],
      tex: `n = ${n}\ndf = n - 1 = ?`,
    });
  }
  const setting = band === "early" ? "mean" : "variance";
  return ask({
    prompt: `Degrees of freedom. One sample of n = ${n} is used for a ${setting}. Degrees of freedom for a single sample are n - 1. What is df?`,
    answer: n - 1,
    formatHint: HINT_INT,
    given: [n],
    tex: `n = ${n}\ndf = n - 1 = ?`,
  });
}

function freedomTopic(band: Band): (rng: Rng) => Problem {
  return (rng) => degreesOfFreedom(rng, band);
}

export function makeStatistics(rng: Rng, solved = 0): Problem {
  const band = bandFor(solved);
  const extra = association(band);
  const freedom = freedomTopic(band);
  if (band === "early") return rng.pick([updatedMean, standardError, intervalTwo, sampleSquare, fStatistic, extra, freedom])(rng);
  if (band === "mid") return rng.pick([proportionError, interval196, tInterval, zStatistic, zDecision, typeOne, extra, freedom])(rng);
  return rng.pick([chiSquare, fDecision, zDecision, interval196, sampleRound, typeOne, proportionError, extra, freedom])(rng);
}
