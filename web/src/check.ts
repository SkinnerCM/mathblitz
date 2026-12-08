import type { ChoiceOption, ChoiceSpec, Problem } from "./types";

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
function choiceKeys(option: ChoiceOption): string[] {
  const keys = [option.token, option.label, ...(option.aliases ?? [])].map((value) => normalize(value));
  return [...new Set(keys.filter((value) => value.length > 0))];
}

/** A one-character answer. Letters that differ only by case, such as m and M, stay distinct. */
function matchLetter(choice: ChoiceSpec, raw: string): ChoiceOption | undefined {
  const trimmed = raw.trim();
  if (trimmed.length !== 1) return undefined;
  const folded = trimmed.toLowerCase();
  const hits = choice.options.filter((option) => (option.letter ?? "").toLowerCase() === folded);
  if (hits.length === 1) return hits[0];
  return hits.find((option) => option.letter === trimmed);
}

/**
 * A listed option is correct or incorrect. Anything else, including a blank, is invalid.
 * The full word, an alias, or the letter shown in parentheses is accepted.
 */
export function gradeChoice(choice: ChoiceSpec, raw: string): Grade {
  const key = normalize(raw);
  if (!key) return "invalid";
  const matched = choice.options.find((option) => choiceKeys(option).includes(key)) ?? matchLetter(choice, raw);
  if (!matched) return "invalid";
  return choiceKeys(matched).includes(normalize(choice.correct)) ? "correct" : "incorrect";
}

export function gradeAnswer(problem: Problem, raw: string): Grade {
  const trimmed = raw.trim();
  if (!trimmed) return "invalid";
  if (problem.choice) return gradeChoice(problem.choice, trimmed);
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

export interface MatrixShape {
  rows: number;
  cols: number;
}

export type MatrixGrade = "correct" | "wrong" | "incomplete";

/** Accept `2,1`, `2x1`, `2×1`, or `2 1`. Each side must be 1 through 4. */
export function parseShape(raw: string): MatrixShape | null {
  const text = raw.trim().toLowerCase().replace(/×/g, "x");
  const pair = /^([1-4])\s*(?:,|x)\s*([1-4])$/.exec(text) ?? /^([1-4])\s+([1-4])$/.exec(text);
  if (!pair) return null;
  return { rows: Number(pair[1]), cols: Number(pair[2]) };
}

/**
 * Empty or unfinished cells are "incomplete" and must not be scored.
 * Any other shape is wrong, including a transposed vector. Entries are row-major.
 */
export function gradeMatrix(
  expected: readonly (readonly number[])[],
  shape: MatrixShape,
  entries: readonly (number | null)[],
): MatrixGrade {
  if (entries.length === 0 || entries.some((value) => value === null)) return "incomplete";
  const rows = expected.length;
  const cols = expected[0]?.length ?? 0;
  if (rows === 0 || cols === 0 || expected.some((row) => row.length !== cols)) return "wrong";
  if (shape.rows !== rows || shape.cols !== cols || entries.length !== rows * cols) return "wrong";
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      if (entries[row * cols + col] !== expected[row]?.[col]) return "wrong";
    }
  }
  return "correct";
}
