import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_FRAC, HINT_INT, HINT_INTS, buildProblem, superscript } from "./format";
import { bandFor } from "./support";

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

type PowerRow = readonly [number, number, number, number];

const EARLY_POWERS: readonly PowerRow[] = [
  [4, 1, 2, 2],
  [9, 1, 2, 3],
  [16, 1, 2, 4],
  [25, 1, 2, 5],
  [8, 1, 3, 2],
  [27, 1, 3, 3],
  [8, 2, 3, 4],
  [27, 2, 3, 9],
  [4, 3, 2, 8],
  [9, 3, 2, 27],
];

const MID_POWERS: readonly PowerRow[] = [
  [16, 3, 4, 8],
  [81, 1, 4, 3],
  [81, 3, 4, 27],
  [32, 2, 5, 4],
  [32, 3, 5, 8],
  [125, 2, 3, 25],
  [64, 5, 6, 32],
  [243, 2, 5, 9],
];

const LATE_POWERS: readonly PowerRow[] = [
  [256, 3, 4, 64],
  [256, 5, 8, 32],
  [128, 4, 7, 16],
  [128, 6, 7, 64],
  [81, 5, 4, 243],
  [32, 4, 5, 16],
  [243, 4, 5, 81],
  [625, 3, 4, 125],
];

const EARLY_PAIRS: readonly (readonly [number, number])[] = [
  [1, 2],
  [1, 3],
  [2, 3],
  [3, 2],
  [4, 3],
  [5, 2],
];

const MID_PAIRS: readonly (readonly [number, number])[] = [
  [3, 4],
  [5, 4],
  [2, 5],
  [3, 5],
  [5, 3],
  [7, 2],
];

const LATE_PAIRS: readonly (readonly [number, number])[] = [
  [5, 6],
  [7, 4],
  [8, 3],
  [5, 8],
  [7, 6],
  [9, 4],
  [7, 8],
];

function rootPhrase(index: number, inside: number): string {
  const root = index === 2 ? "square root" : index === 3 ? "cube root" : `${index}th root`;
  if (inside === 1) return `the ${root} of x`;
  if (inside === 2) return `the ${root} of x squared`;
  if (inside === 3) return `the ${root} of x cubed`;
  return `the ${root} of x to the power ${inside}`;
}

function radicalTex(index: number, inside: number): string {
  const body = inside === 1 ? "x" : `x^{${inside}}`;
  if (index === 2) return `\\sqrt{${body}}`;
  return `\\sqrt[${index}]{${body}}`;
}

function fractionalValue(rng: Rng, solved: number): Problem {
  const band = bandFor(solved);
  const table = band === "early" ? EARLY_POWERS : band === "mid" ? MID_POWERS : LATE_POWERS;
  const [base, num, den, value] = rng.pick(table);
  const words = rng.int(0, 1) === 0;
  const prompt = words
    ? `Power. What is ${base} to the power ${num}/${den}?`
    : `Power. What is ${base}^(${num}/${den})?`;
  return buildProblem({
    tierId: "roots",
    prompt,
    answer: value,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [base, num, den],
    tex: `${base}^{\\frac{${num}}{${den}}} = ?`,
    visual: { kind: "card", lines: [`${base}^(${num}/${den})`], caption: "rational exponent" },
  });
}

function fractionalRewrite(rng: Rng, solved: number): Problem {
  const band = bandFor(solved);
  const table = band === "early" ? EARLY_PAIRS : band === "mid" ? MID_PAIRS : LATE_PAIRS;
  const [inside, index] = rng.pick(table);
  const factor = band === "early" ? 1 : rng.pick([1, 2, band === "late" ? 3 : 2]);
  const shownNum = inside * factor;
  const shownDen = index * factor;
  const toExponent = rng.int(0, 1) === 0;
  if (toExponent) {
    return buildProblem({
      tierId: "roots",
      prompt: `Rewrite. ${rootPhrase(shownDen, shownNum)} is x to a fraction in lowest terms. Enter the numerator, then the denominator.`,
      answer: [inside, index],
      tolerance: 0,
      formatHint: HINT_INTS,
      given: [shownNum, shownDen],
      tex: `${radicalTex(shownDen, shownNum)} = x^{\\frac{a}{b}}\n(a, b) = ?`,
      visual: { kind: "card", lines: [rootPhrase(shownDen, shownNum)], caption: "rewrite as an exponent" },
    });
  }
  return buildProblem({
    tierId: "roots",
    prompt: `Rewrite. x^(${shownNum}/${shownDen}) is a root of a power of x, in lowest terms. Enter the root index, then the power inside the root.`,
    answer: [index, inside],
    tolerance: 0,
    formatHint: HINT_INTS,
    given: [shownNum, shownDen],
    tex: `x^{\\frac{${shownNum}}{${shownDen}}} = \\sqrt[n]{x^{p}}\n(n, p) = ?`,
    visual: { kind: "card", lines: [`x^(${shownNum}/${shownDen})`], caption: "rewrite as a radical" },
  });
}

const EARLY_NEG: readonly (readonly [number, number])[] = [
  [2, 1],
  [2, 2],
  [2, 3],
  [2, 4],
  [4, 1],
  [5, 1],
  [10, 1],
  [10, 2],
];

const MID_NEG: readonly (readonly [number, number])[] = [
  [2, 5],
  [2, 6],
  [3, 2],
  [3, 3],
  [4, 2],
  [5, 2],
  [6, 2],
  [7, 2],
];

const LATE_NEG: readonly (readonly [number, number])[] = [
  [2, 7],
  [2, 8],
  [3, 4],
  [4, 3],
  [5, 3],
  [6, 3],
  [7, 3],
  [8, 2],
  [9, 2],
];

const EARLY_RADS = [2, 3, 5, 6, 7] as const;
const MID_RADS = [2, 3, 5, 6, 7, 10, 11, 13, 15] as const;
const LATE_RADS = [2, 3, 5, 6, 7, 10, 11, 13, 14, 15, 17, 19, 21] as const;

function radicalTerm(multiplier: number, inside: number): string {
  const root = `√${inside}`;
  return multiplier === 1 ? root : `${multiplier}${root}`;
}

function negativePower(rng: Rng, solved: number): Problem {
  const band = bandFor(solved);
  const table = band === "early" ? EARLY_NEG : band === "mid" ? MID_NEG : LATE_NEG;
  const [base, exp] = rng.pick(table);
  const denominator = base ** exp;
  return buildProblem({
    tierId: "roots",
    prompt: `Negative. Express ${base}^(-${exp}) without an exponent.`,
    answer: 1 / denominator,
    tolerance: 0,
    formatHint: HINT_FRAC,
    accept: [`1/${denominator}`],
    given: [base, -exp],
    tex: `${base}^{-${exp}} = ?`,
    visual: { kind: "card", lines: [`${base}^(-${exp})`], caption: "negative exponent" },
  });
}

function simplifyRadical(rng: Rng, solved: number): Problem {
  const band = bandFor(solved);
  const rad = rng.pick(band === "early" ? EARLY_RADS : band === "mid" ? MID_RADS : LATE_RADS);
  const coef = rng.int(band === "late" ? 3 : 2, band === "early" ? 4 : band === "mid" ? 6 : 9);
  const inside = coef * coef * rad;
  return buildProblem({
    tierId: "roots",
    prompt: `Simplify. √${inside} = ? √?. Enter the coefficient, then the number left under the root.`,
    answer: [coef, rad],
    tolerance: 0,
    formatHint: HINT_INTS,
    given: [inside],
    tex: `\\sqrt{${inside}} = a\\sqrt{b}\n(a, b) = ?`,
    visual: { kind: "card", lines: [`√${inside}`], caption: "simplify the radical" },
  });
}

function addRadicals(rng: Rng, solved: number): Problem {
  const band = bandFor(solved);
  const rad = rng.pick(band === "early" ? EARLY_RADS : band === "mid" ? MID_RADS : LATE_RADS);
  if (band === "early") {
    const pulled = rng.int(2, 3);
    const extra = rng.int(1, 4);
    const inside = pulled * pulled * rad;
    return buildProblem({
      tierId: "roots",
      prompt: `Add. Simplify first, then add like terms. What is ${radicalTerm(1, inside)} + ${radicalTerm(extra, rad)}? Enter the coefficient, then the number under the root.`,
      answer: [pulled + extra, rad],
      tolerance: 0,
      formatHint: HINT_INTS,
      given: [inside, extra, rad],
      tex: `\\sqrt{${inside}} + ${extra}\\sqrt{${rad}} = a\\sqrt{b}\n(a, b) = ?`,
      visual: { kind: "card", lines: [`√${inside} + ${extra}√${rad}`], caption: "add radicals" },
    });
  }
  const leftCoef = rng.int(2, band === "mid" ? 4 : 6);
  const rightCoef = rng.int(2, band === "mid" ? 4 : 6);
  const leftScale = band === "late" ? rng.int(2, 4) : 1;
  const rightScale = band === "late" ? rng.int(2, 4) : 1;
  const leftInside = leftCoef * leftCoef * rad;
  const rightInside = rightCoef * rightCoef * rad;
  const coefficient = leftScale * leftCoef + rightScale * rightCoef;
  return buildProblem({
    tierId: "roots",
    prompt: `Add. Simplify first, then add like terms. What is ${radicalTerm(leftScale, leftInside)} + ${radicalTerm(rightScale, rightInside)}? Enter the coefficient, then the number under the root.`,
    answer: [coefficient, rad],
    tolerance: 0,
    formatHint: HINT_INTS,
    given: [leftScale, leftInside, rightScale, rightInside],
    tex: `${leftScale === 1 ? "" : leftScale}\\sqrt{${leftInside}} + ${rightScale === 1 ? "" : rightScale}\\sqrt{${rightInside}} = a\\sqrt{b}\n(a, b) = ?`,
    visual: {
      kind: "card",
      lines: [`${radicalTerm(leftScale, leftInside)} + ${radicalTerm(rightScale, rightInside)}`],
      caption: "add radicals",
    },
  });
}

export function makeRoots(rng: Rng, solved = 0): Problem {
  const roll = rng.int(0, 7);
  if (roll === 3) return fractionalValue(rng, solved);
  if (roll === 4) return fractionalRewrite(rng, solved);
  if (roll === 5) return negativePower(rng, solved);
  if (roll === 6) return simplifyRadical(rng, solved);
  if (roll === 7) return addRadicals(rng, solved);
  return rng.pick([square, cube, power])(rng);
}
