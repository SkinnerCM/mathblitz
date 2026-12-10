import type { ChoiceOption, ChoiceSpec, Problem } from "./types";

export type Grade = "correct" | "incorrect" | "invalid";

/** Lowercase, strip spaces, map √, π, and unicode minus. Parentheses stay. */
function foldSymbols(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\u2212/g, "-")
    .replace(/√/g, "sqrt")
    .replace(/π/g, "pi")
    .replace(/\s+/g, "");
}

/**
 * Drop parentheses that only wrap a factor, such as sqrt(3) or (2).
 * Keep parentheses that group an operation, so sqrt(3/2) stays distinct from sqrt(3)/2.
 */
function loosenParens(text: string): string {
  let current = text;
  let previous = "";
  while (current !== previous) {
    previous = current;
    current = current.replace(/\(([^()]*)\)/g, (whole, inner: string) => {
      if (inner.length === 0) return whole;
      if (/[/*+]/.test(inner)) return whole;
      const body = inner[0] === "+" || inner[0] === "-" ? inner.slice(1) : inner;
      if (body.includes("+") || body.includes("-")) return whole;
      return inner;
    });
  }
  return current;
}

/** Lowercase, strip spaces and parentheses, map √, π, and unicode minus. */
export function normalize(raw: string): string {
  return foldSymbols(raw).replace(/[()]/g, "");
}

/** Accept-list key. Atom parentheses are ignored. Grouping parentheses are not. */
function acceptKey(raw: string): string {
  return loosenParens(foldSymbols(raw));
}

const NUMBER = /^[+-]?(?:\d+\.?\d*|\.\d+)$/;
const FRACTION = /^[+-]?\d+\/[+-]?\d+$/;
const SYMBOL = /pi|sqrt|root/;

/**
 * `root` and `sqrt` apply to the next factor, which may be a parenthesized group.
 * Multiply and divide run left to right, so `root3/2` is √3 / 2, `root(3/2)` is
 * √(3/2), and `15pi` is 15π.
 */
function parseSymbolic(token: string): number | null {
  const text = token.replace(/[×·*]/g, "*");
  let i = 0;

  const parseExpr = (depth: number): number | null => {
    const value = parseFactor(depth);
    if (value === null) return null;
    return parseProduct(value, depth);
  };

  const parseProduct = (start: number, depth: number): number | null => {
    let value = start;
    while (i < text.length) {
      const op = text[i] ?? "";
      if (op === ")") break;
      if (op === "*" || op === "/") {
        i += 1;
        const right = parseFactor(depth);
        if (right === null || (op === "/" && right === 0)) return null;
        value = op === "/" ? value / right : value * right;
        continue;
      }
      const implicit =
        /[\d.(]/.test(op) ||
        text.startsWith("pi", i) ||
        text.startsWith("root", i) ||
        text.startsWith("sqrt", i);
      if (!implicit) break;
      const right = parseFactor(depth);
      if (right === null) return null;
      value *= right;
    }
    return Number.isFinite(value) ? value : null;
  };

  const parseFactor = (depth: number): number | null => {
    if (depth > 32) return null;
    if (text[i] === "+") {
      i += 1;
      return parseFactor(depth + 1);
    }
    if (text[i] === "-") {
      i += 1;
      const value = parseFactor(depth + 1);
      return value === null ? null : -value;
    }
    if (text[i] === "(") {
      i += 1;
      const inner = parseExpr(depth + 1);
      if (inner === null || text[i] !== ")") return null;
      i += 1;
      return inner;
    }
    if (text.startsWith("sqrt", i) || text.startsWith("root", i)) {
      i += 4;
      const inner = parseFactor(depth + 1);
      if (inner === null || inner < 0) return null;
      return Math.sqrt(inner);
    }
    if (text.startsWith("pi", i)) {
      i += 2;
      return Math.PI;
    }
    const match = /^(?:\d+\.?\d*|\.\d+)/.exec(text.slice(i));
    if (!match) return null;
    i += match[0].length;
    const value = Number(match[0]);
    return Number.isFinite(value) ? value : null;
  };

  const value = parseExpr(0);
  if (value === null || i !== text.length || !Number.isFinite(value)) return null;
  return value;
}

export function parseNumeric(raw: string): number | null {
  const folded = foldSymbols(raw);
  if (!folded) return null;
  if (!/[()]/.test(folded) && !SYMBOL.test(folded)) {
    if (FRACTION.test(folded)) {
      const [numText, denText] = folded.split("/");
      const numerator = Number(numText);
      const denominator = Number(denText);
      if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) {
        return null;
      }
      return numerator / denominator;
    }
    if (NUMBER.test(folded)) {
      const value = Number(folded);
      return Number.isFinite(value) ? value : null;
    }
    return null;
  }
  return parseSymbolic(folded);
}

function splitParts(raw: string, count: number): string[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  if (count === 1) return [trimmed];
  return (trimmed.includes(",") ? trimmed.split(",") : trimmed.split(/\s+/))
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function closeEnough(got: number, want: number, tolerance: number, symbolSlack: boolean): boolean {
  if (!Number.isFinite(got) || !Number.isFinite(want)) return false;
  if (tolerance > 0) return Math.abs(got - want) <= tolerance + 1e-9;
  if (symbolSlack) return Math.abs(got - want) <= 1e-9;
  return got === want;
}

function usesSymbol(raw: string): boolean {
  return /pi|π|√|sqrt|root/i.test(raw);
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
  const key = acceptKey(trimmed);
  if (problem.accept?.some((form) => acceptKey(form) === key)) return "correct";

  const expected = Array.isArray(problem.answer) ? problem.answer : [problem.answer];
  const parts = splitParts(trimmed, expected.length);
  if (parts.length === 0) return "invalid";
  const parsed = parts.map((part) => parseNumeric(part));
  if (parsed.some((value) => value === null)) return "invalid";
  const numbers = parsed as number[];
  if (numbers.length !== expected.length) return "incorrect";

  const expectsIntegers = problem.tolerance <= 0 && expected.every((value) => Number.isInteger(value));
  if (expectsIntegers && numbers.some((value) => !Number.isInteger(value))) return "invalid";

  const ok = numbers.every((value, index) =>
    closeEnough(value, expected[index] ?? Number.NaN, problem.tolerance, usesSymbol(parts[index] ?? "")),
  );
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
