import type { Problem } from "./types";

export type Grade = "correct" | "incorrect" | "invalid";

/** Lowercase, strip spaces and parentheses, map √ and unicode minus. */
export function normalize(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\u2212/g, "-")
    .replace(/√/g, "sqrt")
    .replace(/\s+/g, "")
    .replace(/[()]/g, "");
}

const NUMBER = /^[+-]?(?:\d+\.?\d*|\.\d+)$/;
const FRACTION = /^[+-]?\d+\/[+-]?\d+$/;

export function parseNumeric(raw: string): number | null {
  const token = normalize(raw);
  if (FRACTION.test(token)) {
    const [numText, denText] = token.split("/");
    const numerator = Number(numText);
    const denominator = Number(denText);
    if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) {
      return null;
    }
    return numerator / denominator;
  }
  if (!NUMBER.test(token)) return null;
  const value = Number(token);
  return Number.isFinite(value) ? value : null;
}

function splitParts(raw: string, count: number): string[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  if (count === 1) return [trimmed];
  return (trimmed.includes(",") ? trimmed.split(",") : trimmed.split(/\s+/))
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function closeEnough(got: number, want: number, tolerance: number): boolean {
  if (!Number.isFinite(got) || !Number.isFinite(want)) return false;
  if (tolerance <= 0) return got === want;
  return Math.abs(got - want) <= tolerance + 1e-9;
}

/**
 * Empty or unparseable input is "invalid" (no score change).
 * A wrong count of numbers, or a number that is not the answer, is "incorrect".
 * When every expected value is an integer and tolerance is 0, a non-integer
 * such as 2.5 is "invalid" so it does not spend a guess. Exact halves such as
 * 1/2 still match an answer of 0.5.
 */
export function gradeAnswer(problem: Problem, raw: string): Grade {
  const trimmed = raw.trim();
  if (!trimmed) return "invalid";
  const key = normalize(trimmed);
  if (problem.accept?.some((form) => normalize(form) === key)) return "correct";

  const expected = Array.isArray(problem.answer) ? problem.answer : [problem.answer];
  const parts = splitParts(trimmed, expected.length);
  if (parts.length === 0) return "invalid";
  const parsed = parts.map((part) => parseNumeric(part));
  if (parsed.some((value) => value === null)) return "invalid";
  const numbers = parsed as number[];
  if (numbers.length !== expected.length) return "incorrect";

  const expectsIntegers = problem.tolerance <= 0 && expected.every((value) => Number.isInteger(value));
  if (expectsIntegers && numbers.some((value) => !Number.isInteger(value))) return "invalid";

  const ok = numbers.every((value, index) => closeEnough(value, expected[index] ?? Number.NaN, problem.tolerance));
  return ok ? "correct" : "incorrect";
}
