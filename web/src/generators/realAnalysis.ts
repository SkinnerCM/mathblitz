import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_INTS, buildProblem } from "./format";
import { bandFor, yesNo, type Band } from "./support";

const TIER = "real-analysis" as const;
const YESNO = "Enter yes (y) or no (n).";

function ask(problem: Omit<Problem, "tierId" | "tolerance" | "visual">): Problem {
  return buildProblem({ tolerance: 0, ...problem, tierId: TIER });
}

function elements(count: number): string {
  return count === 1 ? "1 element" : `${count} elements`;
}

const COUNTABLE = [
  { code: 0, name: "integers", yes: true },
  { code: 1, name: "rational numbers", yes: true },
  { code: 2, name: "algebraic numbers", yes: true },
  { code: 3, name: "real numbers", yes: false },
] as const;

/** Integers, rationals, and algebraic numbers are countable. The reals are not. */
function countability(rng: Rng, band: Band): Problem {
  const pool = band === "early" ? COUNTABLE.slice(0, 2) : band === "mid" ? COUNTABLE.slice(2) : COUNTABLE;
  const item = pool[rng.int(0, pool.length - 1)] ?? COUNTABLE[0];
  return ask({
    prompt: `Countability. Is the set of ${item.name} countable?`,
    answer: [],
    formatHint: YESNO,
    choice: yesNo(item.yes ? "yes" : "no"),
    given: [item.code],
    tex: "\\text{countable?}",
  });
}

/**
 * A listed decimal differs from a candidate when some digit disagrees.
 * Flipping each diagonal digit makes the candidate differ from every row.
 */
function diagonal(rng: Rng, band: Band): Problem {
  const n = band === "late" ? rng.int(3, 4) : rng.int(2, 3);
  const rows: number[][] = [];
  for (let row = 0; row < n; row += 1) {
    const digits: number[] = [];
    for (let column = 0; column < n; column += 1) digits.push(rng.int(0, 9));
    rows.push(digits);
  }
  const proper = rng.int(0, 1) === 1;
  const source = rows[rng.int(0, n - 1)] ?? rows[0] ?? [];
  const candidate = proper ? rows.map((row, index) => ((row[index] ?? 0) + 1) % 10) : [...source];
  const differs = rows.every((row) => row.some((digit, index) => digit !== candidate[index]));
  const listed = rows.map((row) => `0.${row.join("")}`).join(", ");
  return ask({
    prompt: `Diagonal. The listed expansions are ${listed}. The candidate is 0.${candidate.join("")}. Does the candidate differ from every listed entry?`,
    answer: [],
    formatHint: YESNO,
    choice: yesNo(differs ? "yes" : "no"),
    given: [n, ...rows.flat(), ...candidate],
    tex: "\\text{differs?}",
  });
}

/** N and Z are equinumerous, as are (0,1) and R. Finite sets need equal sizes. */
function bijection(rng: Rng, band: Band): Problem {
  const roll = rng.int(0, band === "early" ? 1 : 2);
  if (roll === 0) {
    return ask({
      prompt: "Bijection. Does a bijection exist between the natural numbers and the integers?",
      answer: [],
      formatHint: YESNO,
      choice: yesNo("yes"),
      given: [0],
      tex: "\\text{bijection?}",
    });
  }
  if (roll === 1 && band !== "early") {
    return ask({
      prompt: "Bijection. Does a bijection exist between the open interval (0, 1) and the real numbers?",
      answer: [],
      formatHint: YESNO,
      choice: yesNo("yes"),
      given: [1],
      tex: "\\text{bijection?}",
    });
  }
  const hi = band === "late" ? 6 : 4;
  const left = rng.int(1, hi);
  const right = rng.int(1, hi);
  return ask({
    prompt: `Bijection. Does a bijection exist between a set of ${elements(left)} and a set of ${elements(right)}?`,
    answer: [],
    formatHint: YESNO,
    choice: yesNo(left === right ? "yes" : "no"),
    given: [2, left, right],
    tex: "\\text{bijection?}",
  });
}

/** For a finite set of n elements, the power set has 2^n elements, which is larger. */
function powerSet(rng: Rng, band: Band): Problem {
  const n = band === "early" ? rng.int(0, 3) : band === "mid" ? rng.int(2, 4) : rng.int(4, 6);
  return ask({
    prompt: `Power set. A finite set has ${elements(n)}. Enter the number of subsets, then the number of elements.`,
    answer: [2 ** n, n],
    formatHint: HINT_INTS,
    given: [n],
    tex: "|P(S)| = ?",
  });
}

/** Finite sets are equinumerous exactly when injections exist in both directions. */
function equinumerous(rng: Rng, band: Band): Problem {
  const hi = band === "early" ? 3 : band === "mid" ? 5 : 8;
  const left = rng.int(1, hi);
  const right = rng.int(1, hi);
  const same = left === right;
  const prompt = same
    ? `Equinumerous. There is an injection from a set of ${elements(left)} to a set of ${elements(right)}, and an injection back. Are the sets equinumerous?`
    : `Equinumerous. There is an injection from a set of ${elements(Math.min(left, right))} to a set of ${elements(Math.max(left, right))}, and there is no injection back. Are the sets equinumerous?`;
  return ask({
    prompt,
    answer: [],
    formatHint: YESNO,
    choice: yesNo(same ? "yes" : "no"),
    given: [left, right],
    tex: "\\text{equinumerous?}",
  });
}

export function makeRealAnalysis(rng: Rng, solved: number): Problem {
  const band = bandFor(solved);
  if (band === "early") {
    const topic = rng.int(0, 2);
    if (topic === 0) return countability(rng, band);
    if (topic === 1) return bijection(rng, band);
    return powerSet(rng, band);
  }
  if (band === "mid") {
    const topic = rng.int(0, 2);
    if (topic === 0) return countability(rng, band);
    if (topic === 1) return diagonal(rng, band);
    return equinumerous(rng, band);
  }
  const topic = rng.int(0, 4);
  if (topic === 0) return countability(rng, band);
  if (topic === 1) return diagonal(rng, band);
  if (topic === 2) return bijection(rng, band);
  if (topic === 3) return powerSet(rng, band);
  return equinumerous(rng, band);
}
