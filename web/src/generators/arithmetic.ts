import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_INT, buildProblem, stacked } from "./format";

export type Op = "add" | "sub" | "mul" | "div";

export interface ArithmeticOptions {
  op: Op;
  digits?: number;
  dividendDigits?: number;
  divisorDigits?: number;
}

export const ADD_DIGIT_MAX = 8;
export const MUL_DIGIT_MAX = 7;
export const DIVIDEND_MIN = 2;
export const DIVIDEND_MAX = 8;

const OPS: readonly Op[] = ["add", "sub", "mul", "div"];

const SYMBOL: Record<Op, string> = {
  add: "+",
  sub: "-",
  mul: "×",
  div: "÷",
};

const TITLE: Record<Op, string> = {
  add: "Addition",
  sub: "Subtraction",
  mul: "Multiplication",
  div: "Division",
};

function isIntIn(value: number | undefined, lo: number, hi: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= lo && value <= hi;
}

export function validateArithmeticOptions(options: ArithmeticOptions): string | null {
  if (!OPS.includes(options.op)) return "Choose addition, subtraction, multiplication, or division.";
  if (options.op === "div") {
    const dividend = options.dividendDigits;
    const divisor = options.divisorDigits;
    if (!isIntIn(dividend, DIVIDEND_MIN, DIVIDEND_MAX)) {
      return `Please enter an integer from ${DIVIDEND_MIN} to ${DIVIDEND_MAX} for the dividend.`;
    }
    if (!isIntIn(divisor, 1, dividend)) {
      return `Please enter an integer from 1 to ${dividend} for the divisor.`;
    }
    return null;
  }
  const max = options.op === "mul" ? MUL_DIGIT_MAX : ADD_DIGIT_MAX;
  if (!isIntIn(options.digits, 1, max)) {
    return `Please enter an integer from 1 to ${max}.`;
  }
  return null;
}

function exactDigits(rng: Rng, digits: number): number {
  return rng.int(10 ** (digits - 1), 10 ** digits - 1);
}

function divideExactly(
  rng: Rng,
  dividendDigits: number,
  divisorDigits: number,
): { dividend: number; divisor: number; quotient: number } {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const divisor = exactDigits(rng, divisorDigits);
    const lo = Math.ceil(10 ** (dividendDigits - 1) / divisor);
    const hi = Math.floor((10 ** dividendDigits - 1) / divisor);
    if (lo > hi || lo < 1) continue;
    const quotient = rng.int(lo, hi);
    const dividend = divisor * quotient;
    if (Number.isSafeInteger(dividend) && String(dividend).length === dividendDigits) {
      return { dividend, divisor, quotient };
    }
  }
  const divisor = 10 ** (divisorDigits - 1);
  const quotient = 10 ** (dividendDigits - divisorDigits);
  return { dividend: divisor * quotient, divisor, quotient };
}

export function makeArithmetic(rng: Rng, options: Partial<ArithmeticOptions> = {}): Problem {
  const op = options.op ?? rng.pick(OPS);
  if (op === "div") {
    const dividendDigits = options.dividendDigits ?? rng.int(DIVIDEND_MIN, 3);
    const divisorDigits = options.divisorDigits ?? 1;
    const resolved = { op, dividendDigits, divisorDigits };
    const error = validateArithmeticOptions(resolved);
    if (error) throw new Error(error);
    const { dividend, divisor, quotient } = divideExactly(rng, dividendDigits, divisorDigits);
    return buildProblem({
      tierId: "arithmetic",
      prompt: `${TITLE.div}\n\n${stacked(dividend, divisor, SYMBOL.div)}`,
      answer: quotient,
      tolerance: 0,
      formatHint: HINT_INT,
      given: [dividend, divisor],
    });
  }

  const max = op === "mul" ? MUL_DIGIT_MAX : ADD_DIGIT_MAX;
  const digits = options.digits ?? rng.int(1, Math.min(2, max));
  const resolved = { op, digits };
  const error = validateArithmeticOptions(resolved);
  if (error) throw new Error(error);
  const left = exactDigits(rng, digits);
  const right = exactDigits(rng, digits);
  const answer = op === "add" ? left + right : op === "sub" ? left - right : left * right;
  return buildProblem({
    tierId: "arithmetic",
    prompt: `${TITLE[op]}\n\n${stacked(left, right, SYMBOL[op])}`,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [left, right],
  });
}
