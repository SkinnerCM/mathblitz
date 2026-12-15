import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_INT, HINT_INTS, buildProblem } from "./format";
import { bandFor } from "./support";

function gcd(left: number, right: number): number {
  let a = Math.abs(left);
  let b = Math.abs(right);
  while (b !== 0) {
    const next = a % b;
    a = b;
    b = next;
  }
  return a || 1;
}

function reducedRepeat(whole: number, digit: number): [number, number] {
  const divisor = gcd(whole * 9 + digit, 9);
  return [(whole * 9 + digit) / divisor, 9 / divisor];
}

function factorList(n: number): number[] {
  const found: number[] = [];
  for (let factor = 1; factor * factor <= n; factor += 1) {
    if (n % factor !== 0) continue;
    found.push(factor);
    if (factor * factor !== n) found.push(n / factor);
  }
  return found.sort((left, right) => left - right);
}

function coprimeMultiplier(rng: Rng, other: number): number {
  let value = rng.int(2, 9);
  for (let attempt = 0; attempt < 8 && gcd(other, value) !== 1; attempt += 1) value = rng.int(2, 12);
  return gcd(other, value) === 1 ? value : 1;
}

function repeating(rng: Rng): Problem {
  const whole = rng.int(0, 4);
  const digit = rng.int(1, 9);
  const [numerator, denominator] = reducedRepeat(whole, digit);
  const shown = whole === 0 ? `0.${digit}` : `${whole}.${digit}`;
  return buildProblem({
    tierId: "number-foundations",
    prompt: `Repeating. ${shown} with ${digit} repeating equals what simplified fraction? Enter the numerator, then the denominator.`,
    answer: [numerator, denominator],
    tolerance: 0,
    formatHint: HINT_INTS,
    given: [whole, digit],
    tex: `${shown}\\overline{${digit}} = \\frac{a}{b}\n(a, b) = ?`,
    visual: { kind: "card", lines: [`${shown} repeating`], caption: "repeating decimal" },
  });
}

function factors(rng: Rng): Problem {
  const n = rng.int(8, 40);
  return buildProblem({
    tierId: "number-foundations",
    prompt: `Factors. What are the positive factors of ${n} from least to greatest? Separate them with commas.`,
    answer: factorList(n),
    tolerance: 0,
    formatHint: HINT_INTS,
    given: [n],
    tex: `\\text{factors of } ${n} = ?`,
    visual: { kind: "card", lines: [String(n)], caption: "positive factors" },
  });
}

function sharedPair(rng: Rng): { left: number; right: number; factor: number } {
  const factor = rng.int(2, 12);
  const leftMul = rng.int(2, 9);
  const rightMul = coprimeMultiplier(rng, leftMul);
  return { left: factor * leftMul, right: factor * rightMul, factor };
}

function greatest(rng: Rng): Problem {
  const { left, right, factor } = sharedPair(rng);
  return buildProblem({
    tierId: "number-foundations",
    prompt: `GCF. What is the greatest common factor of ${left} and ${right}?`,
    answer: factor,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [left, right],
    tex: `\\gcd(${left}, ${right}) = ?`,
    visual: { kind: "card", lines: [`${left} and ${right}`], caption: "greatest common factor" },
  });
}

function least(rng: Rng): Problem {
  const { left, right, factor } = sharedPair(rng);
  const multiple = (left / factor) * right;
  return buildProblem({
    tierId: "number-foundations",
    prompt: `LCM. What is the least common multiple of ${left} and ${right}?`,
    answer: multiple,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [left, right],
    tex: `\\operatorname{lcm}(${left}, ${right}) = ?`,
    visual: { kind: "card", lines: [`${left} and ${right}`], caption: "least common multiple" },
  });
}

export function makeNumberFoundations(rng: Rng, solved = 0): Problem {
  const band = bandFor(solved);
  if (band === "early") return repeating(rng);
  if (band === "mid") return factors(rng);
  return rng.int(0, 1) === 0 ? greatest(rng) : least(rng);
}
