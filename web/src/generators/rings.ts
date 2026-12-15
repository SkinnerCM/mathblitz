import type { Rng } from "../rng";
import type { ChoiceSpec, Problem } from "../types";
import { HINT_INT, HINT_INTS, buildProblem } from "./format";
import { type Band, yesNo } from "./support";

const TIER = "abstract-algebra-groups" as const;
const YES = "Enter yes (y) or no (n).";
const RING_HINT = "Enter ring (r), closure (c), associativity (a), multiplicative identity (e), inverses (v), or distributivity (d).";

const RING: ChoiceSpec = {
  correct: "ring",
  options: [
    { token: "ring", label: "ring", letter: "r" },
    { token: "closure", label: "fails closure", letter: "c" },
    { token: "associativity", label: "fails associativity", letter: "a" },
    { token: "identity", label: "fails multiplicative identity", letter: "e" },
    { token: "inverses", label: "fails inverses", letter: "v" },
    { token: "distributivity", label: "fails distributivity", letter: "d" },
  ],
};

type Verdict = "ring" | "closure" | "associativity" | "identity" | "inverses" | "distributivity";
type AddKind = "sum" | "maximum";
type MulKind = "product" | "sum" | "difference" | "minimum";

function ask(problem: Omit<Problem, "tierId" | "tolerance" | "visual">): Problem {
  return buildProblem({ tolerance: 0, ...problem, tierId: TIER });
}

function mod(value: number, modulus: number): number {
  return ((value % modulus) + modulus) % modulus;
}

function prime(value: number): boolean {
  if (value < 2) return false;
  for (let factor = 2; factor * factor <= value; factor += 1) if (value % factor === 0) return false;
  return true;
}

function gcd(left: number, right: number): number {
  let a = Math.abs(left);
  let b = Math.abs(right);
  while (b !== 0) {
    const next = a % b;
    a = b;
    b = next;
  }
  return a;
}

function combine(kind: AddKind | MulKind, left: number, right: number, modulus: number): number {
  if (kind === "sum") return mod(left + right, modulus);
  if (kind === "product") return mod(left * right, modulus);
  if (kind === "difference") return mod(left - right, modulus);
  if (kind === "maximum") return Math.max(left, right);
  return Math.min(left, right);
}

function verdict(set: readonly number[], add: AddKind, mul: MulKind, modulus: number): Verdict {
  const has = (value: number) => set.includes(value);
  const addOf = (left: number, right: number) => combine(add, left, right, modulus);
  const mulOf = (left: number, right: number) => combine(mul, left, right, modulus);
  if (!set.every((left) => set.every((right) => has(addOf(left, right)) && has(mulOf(left, right))))) return "closure";
  const associative = (op: (left: number, right: number) => number) =>
    set.every((a) => set.every((b) => set.every((c) => op(op(a, b), c) === op(a, op(b, c)))));
  if (!associative(addOf) || !associative(mulOf)) return "associativity";
  const zero = set.find((identity) => set.every((value) => addOf(identity, value) === value && addOf(value, identity) === value));
  const one = set.find((identity) => set.every((value) => mulOf(identity, value) === value && mulOf(value, identity) === value));
  if (zero === undefined || one === undefined) return "identity";
  if (!set.every((value) => set.some((other) => addOf(value, other) === zero && addOf(other, value) === zero))) return "inverses";
  const distributes = set.every((a) => set.every((b) => set.every((c) =>
    mulOf(a, addOf(b, c)) === addOf(mulOf(a, b), mulOf(a, c))
    && mulOf(addOf(b, c), a) === addOf(mulOf(b, a), mulOf(c, a)))));
  return distributes ? "ring" : "distributivity";
}

function fullSet(modulus: number): number[] {
  return Array.from({ length: modulus }, (_, index) => index);
}

function ringAxiom(rng: Rng, band: Band): Problem {
  const mode = band === "early"
    ? rng.pick(["ring", "closure"] as const)
    : band === "mid"
      ? rng.pick(["ring", "identity", "distributivity"] as const)
      : rng.pick(["associativity", "inverses", "distributivity", "closure"] as const);
  let set: number[];
  let add: AddKind;
  let mul: MulKind;
  let modulus: number;
  if (mode === "ring") {
    modulus = rng.int(2, band === "early" ? 6 : 10);
    set = fullSet(modulus);
    add = "sum";
    mul = "product";
  } else if (mode === "closure") {
    modulus = rng.int(3, 8);
    set = [0, 1];
    add = "sum";
    mul = "product";
  } else if (mode === "associativity") {
    modulus = rng.int(3, 8);
    set = fullSet(modulus);
    add = "sum";
    mul = "difference";
  } else if (mode === "identity") {
    modulus = rng.pick([4, 8, 12]);
    set = [0, modulus / 2];
    add = "sum";
    mul = "product";
  } else if (mode === "inverses") {
    modulus = rng.int(2, 5);
    set = fullSet(modulus);
    add = "maximum";
    mul = "minimum";
  } else {
    modulus = rng.int(2, 8);
    set = fullSet(modulus);
    add = "sum";
    mul = "sum";
  }
  const correct = verdict(set, add, mul, modulus);
  const addition = add === "sum" ? "sum" : "maximum";
  const multiplication = mul === "product" ? "product" : mul === "difference" ? "difference" : mul === "minimum" ? "minimum" : "sum";
  return ask({
    prompt: `Ring. The set is ${set.join(", ")}. The modulus is ${modulus}. Addition is the ${addition}. Multiplication is the ${multiplication}. A ring here must have a multiplicative identity. Is this a ring? If not, which property fails?`,
    answer: [],
    formatHint: RING_HINT,
    choice: { ...RING, correct },
    given: [modulus, ...set],
    tex: "\\text{Is this a ring? If not, what fails?}",
  });
}

function zeroDivisors(rng: Rng, band: Band): Problem {
  const primes = band === "early" ? [2, 3, 5, 7] : [2, 3, 5, 7, 11, 13];
  const composites = band === "early" ? [4, 6, 8, 9] : [4, 6, 8, 9, 15, 21, 25, 27];
  const modulus = rng.next() < 0.5 ? rng.pick(primes) : rng.pick(composites);
  return ask({
    prompt: `Zero divisors. In the integers mod ${modulus}, do two nonzero numbers multiply to 0?`,
    answer: [],
    formatHint: YES,
    choice: yesNo(prime(modulus) ? "no" : "yes"),
    given: [modulus],
    tex: `\\text{Do two nonzero numbers multiply to } 0 \\text{ mod } ${modulus}?`,
  });
}

function unitInverse(rng: Rng, band: Band): Problem {
  const modulus = band === "early" ? rng.pick([5, 7, 11]) : rng.pick([8, 9, 10, 14, 15, 16]);
  const options: number[] = [];
  for (let value = 1; value < modulus; value += 1) if (gcd(value, modulus) === 1) options.push(value);
  const element = rng.pick(options);
  let inverse = 1;
  for (let value = 1; value < modulus; value += 1) if ((element * value) % modulus === 1) inverse = value;
  return ask({
    prompt: `Units. In the integers mod ${modulus}, what is the multiplicative inverse of ${element}?`,
    answer: inverse,
    formatHint: HINT_INT,
    given: [modulus, element],
    tex: `${element}^{-1} = ?`,
  });
}

function unitList(rng: Rng): Problem {
  const modulus = rng.int(4, 12);
  const units: number[] = [];
  for (let value = 1; value < modulus; value += 1) if (gcd(value, modulus) === 1) units.push(value);
  return ask({
    prompt: `Units. List every unit in the integers mod ${modulus}, from smallest to largest.`,
    answer: units,
    formatHint: HINT_INTS,
    given: [modulus],
    tex: `U(${modulus}) = ?`,
  });
}

function hasRoot(coeffs: readonly number[], modulus: number): boolean {
  for (let point = 0; point < modulus; point += 1) {
    let value = 1;
    for (const coeff of coeffs) value = (value * point + coeff) % modulus;
    if (value === 0) return true;
  }
  return false;
}

function irreducible(rng: Rng, band: Band): Problem {
  const modulus = band === "early" ? rng.pick([2, 3]) : band === "mid" ? rng.pick([3, 5]) : rng.pick([5, 7]);
  const degree = band === "late" && rng.next() < 0.5 ? 3 : 2;
  const coeffs = Array.from({ length: degree }, () => rng.int(0, modulus - 1));
  const words = degree === 2
    ? `x^2 plus ${coeffs[0]} x plus ${coeffs[1]}`
    : `x^3 plus ${coeffs[0]} x^2 plus ${coeffs[1]} x plus ${coeffs[2]}`;
  return ask({
    prompt: `Irreducible. The polynomial is ${words}, with coefficients mod ${modulus}. Is it irreducible?`,
    answer: [],
    formatHint: YES,
    choice: yesNo(hasRoot(coeffs, modulus) ? "no" : "yes"),
    given: [modulus, degree, ...coeffs],
    tex: "\\text{Is the polynomial irreducible?}",
  });
}

function fieldCheck(rng: Rng, band: Band): Problem {
  const primes = band === "early" ? [2, 3, 5, 7] : [2, 3, 5, 7, 11, 13];
  const composites = band === "early" ? [4, 6, 8, 9] : [4, 6, 8, 9, 15, 21, 25];
  const modulus = rng.next() < 0.5 ? rng.pick(primes) : rng.pick(composites);
  return ask({
    prompt: `Field. Are the integers mod ${modulus} a field?`,
    answer: [],
    formatHint: YES,
    choice: yesNo(prime(modulus) ? "yes" : "no"),
    given: [modulus],
    tex: `\\text{Are the integers mod } ${modulus} \\text{ a field?}`,
  });
}

function polynomial(rng: Rng, band: Band): Problem {
  const modulus = band === "early" ? rng.pick([3, 5, 7]) : rng.pick([3, 5, 7, 11]);
  const a = rng.int(0, modulus - 1);
  const b = rng.int(0, modulus - 1);
  if (band === "early") {
    const point = rng.int(0, modulus - 1);
    return ask({
      prompt: `Polynomial. Modulus ${modulus}. Evaluate ${a} x + ${b} at x = ${point}. What is the value?`,
      answer: (a * point + b) % modulus,
      formatHint: HINT_INT,
      given: [modulus, a, b, point],
      tex: "f = ?",
    });
  }
  const c = rng.int(0, modulus - 1);
  const d = rng.int(0, modulus - 1);
  const square = (a * c) % modulus;
  const linear = (a * d + b * c) % modulus;
  const constant = (b * d) % modulus;
  if (band === "late" && rng.next() < 0.5) {
    return ask({
      prompt: `Polynomial. Modulus ${modulus}. Multiply ${a} x + ${b} by ${c} x + ${d}. Enter the coefficient of x^2, then of x, then the constant.`,
      answer: [square, linear, constant],
      formatHint: HINT_INTS,
      given: [modulus, a, b, c, d],
      tex: "a_2, a_1, a_0 = ?",
    });
  }
  const part = rng.pick(["square", "linear", "constant"] as const);
  const phrase = part === "square" ? "the coefficient of x^2" : part === "linear" ? "the coefficient of x" : "the constant term";
  const answer = part === "square" ? square : part === "linear" ? linear : constant;
  return ask({
    prompt: `Polynomial. Modulus ${modulus}. Multiply ${a} x + ${b} by ${c} x + ${d}. What is ${phrase}?`,
    answer,
    formatHint: HINT_INT,
    given: [modulus, a, b, c, d],
    tex: "a = ?",
  });
}

function isIdeal(set: readonly number[], modulus: number): boolean {
  if (set.length === 0 || !set.includes(0)) return false;
  return set.every((left) => set.every((right) => set.includes((left + right) % modulus)))
    && set.every((value) => fullSet(modulus).every((scalar) => set.includes((scalar * value) % modulus)));
}

function ideal(rng: Rng, band: Band): Problem {
  const modulus = band === "early" ? rng.pick([4, 6, 8]) : band === "mid" ? rng.pick([6, 8, 10, 12]) : rng.pick([8, 12, 15, 16]);
  let set: number[];
  if (rng.next() < 0.5) {
    const divisors: number[] = [];
    for (let step = 1; step <= modulus; step += 1) if (modulus % step === 0) divisors.push(step);
    const step = rng.pick(divisors);
    set = [];
    for (let value = 0; value < modulus; value += step) set.push(value);
  } else {
    set = rng.next() < 0.5 ? [1] : [0, 1];
  }
  return ask({
    prompt: `Ideal. The modulus is ${modulus}. The subset is ${set.join(", ")}. Is it an ideal of the integers mod ${modulus}?`,
    answer: [],
    formatHint: YES,
    choice: yesNo(isIdeal(set, modulus) ? "yes" : "no"),
    given: [modulus, ...set],
    tex: "\\text{Is this subset an ideal?}",
  });
}

export function makeRingsAndFields(rng: Rng, band: Band): Problem {
  const topic = rng.int(0, 6);
  if (topic === 0) return ringAxiom(rng, band);
  if (topic === 1) return zeroDivisors(rng, band);
  if (topic === 2) return band === "late" && rng.next() < 0.5 ? unitList(rng) : unitInverse(rng, band);
  if (topic === 3) return irreducible(rng, band);
  if (topic === 4) return fieldCheck(rng, band);
  if (topic === 5) return polynomial(rng, band);
  return ideal(rng, band);
}
