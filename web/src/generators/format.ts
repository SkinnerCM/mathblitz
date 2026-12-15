import type { Rng } from "../rng";
import type { ChoiceSpec, Problem, Pt, TierId, VisualSpec } from "../types";

export const HINT_INT = "Enter an integer.";
export const HINT_FRAC = "Enter an integer or a fraction such as 3/4.";
export const HINT_INTS = "Enter integers separated by a comma, in the order asked.";
export const HINT_PI = "Type pi for π.";
export const HINT_ROOT = "Type root 3 or root 2.";

export function nonzero(rng: Rng, lo: number, hi: number): number {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const value = rng.int(lo, hi);
    if (value !== 0) return value;
  }
  return lo === 0 ? 1 : lo;
}

const SUPERSCRIPTS = ["⁰", "¹", "²", "³", "⁴", "⁵", "⁶", "⁷", "⁸", "⁹"];

export function superscript(value: number): string {
  return String(value)
    .split("")
    .map((digit) => (digit === "-" ? "⁻" : (SUPERSCRIPTS[Number(digit)] ?? digit)))
    .join("");
}

export function term(coeff: number, variable = "x"): string {
  if (coeff === 1) return variable;
  if (coeff === -1) return `-${variable}`;
  return `${coeff}${variable}`;
}

export function linearExpr(slope: number, intercept: number, variable = "x"): string {
  const head = term(slope, variable);
  if (intercept === 0) return head;
  if (intercept > 0) return `${head} + ${intercept}`;
  return `${head} - ${-intercept}`;
}

export function quadraticMonic(b: number, c: number): string {
  let text = "x²";
  if (b !== 0) {
    const mag = Math.abs(b);
    const core = mag === 1 ? "x" : `${mag}x`;
    text += b > 0 ? ` + ${core}` : ` - ${core}`;
  }
  if (c !== 0) text += c > 0 ? ` + ${c}` : ` - ${-c}`;
  return text;
}

export interface PolyTerm {
  coeff: number;
  exp: number;
}

export function polyString(terms: readonly PolyTerm[]): string {
  const parts = terms
    .filter((part) => part.coeff !== 0)
    .slice()
    .sort((left, right) => right.exp - left.exp);
  if (parts.length === 0) return "0";
  return parts
    .map((part, index) => {
      const mag = Math.abs(part.coeff);
      let body: string;
      if (part.exp === 0) body = String(mag);
      else if (part.exp === 1) body = mag === 1 ? "x" : `${mag}x`;
      else body = mag === 1 ? `x${superscript(part.exp)}` : `${mag}x${superscript(part.exp)}`;
      if (index === 0) return part.coeff < 0 ? `-${body}` : body;
      return `${part.coeff < 0 ? "-" : "+"} ${body}`;
    })
    .join(" ");
}

export const ARITHMETIC_GREETING = "Hey! Can you solve this?";

export function stacked(n1: number, n2: number, symbol: string): string {
  const width = Math.max(String(n1).length, String(n2).length);
  const top = `  ${String(n1).padStart(width)}`;
  const mid = `${symbol} ${String(n2).padStart(width)}`;
  const rule = "-".repeat(width + 2);
  return `${ARITHMETIC_GREETING}\n\n${top}\n${mid}\n${rule}`;
}

export function sample(fn: (x: number) => number, x0: number, x1: number, steps = 40): Pt[] {
  const points: Pt[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const x = x0 + ((x1 - x0) * i) / steps;
    const y = fn(x);
    if (Number.isFinite(y)) points.push({ x, y });
  }
  return points;
}

/** True when the question already spells this value as its own number. */
export function shownInPrompt(prompt: string, value: number): boolean {
  if (!Number.isFinite(value)) return false;
  const magnitude = Math.abs(value);
  const body = Number.isInteger(magnitude) ? String(Math.trunc(magnitude)) : String(magnitude);
  return new RegExp(`(?<![\\d.])-?${body.replace(".", "\\.")}(?![\\d.])`).test(prompt);
}

/** An answer component the prompt does not already show. */
export function answerHidden(prompt: string, answers: readonly number[], value: number): boolean {
  return answers.some((answer) => Math.abs(answer - value) < 1e-6) && !shownInPrompt(prompt, value);
}

export function dropHiddenAnswers<T extends Pt>(
  points: readonly T[],
  prompt: string,
  answers: readonly number[],
): T[] {
  return points.filter((point) => !answerHidden(prompt, answers, point.x) && !answerHidden(prompt, answers, point.y));
}

/** Nudge a drawn coordinate off a hidden answer. The picture stays in the same place. */
export function hideAnswer(value: number, prompt: string, answers: readonly number[]): number {
  if (!Number.isFinite(value)) return 0;
  let next = value;
  for (let step = 0; step < 6 && answerHidden(prompt, answers, next); step += 1) next += 0.013;
  return next;
}

export function curveWithoutAnswers(points: readonly Pt[], prompt: string, answers: readonly number[]): Pt[] {
  const kept = dropHiddenAnswers(points, prompt, answers);
  if (kept.length >= 2) return kept;
  return points.map((point) => {
    let x = point.x;
    let y = point.y;
    for (let step = 0; step < 4 && answerHidden(prompt, answers, x); step += 1) x += 0.013;
    for (let step = 0; step < 4 && answerHidden(prompt, answers, y); step += 1) y += 0.013;
    return { x, y };
  });
}

const SUPER_FROM = "⁰¹²³⁴⁵⁶⁷⁸⁹⁻";
const SUPER_TO = "0123456789-";
const SUB_FROM = "₀₁₂₃₄₅₆₇₈₉₋";
const SUB_TO = "0123456789-";

function mapRun(run: string, from: string, to: string): string {
  return [...run].map((ch) => {
    const index = from.indexOf(ch);
    return index >= 0 ? (to[index] ?? ch) : ch;
  }).join("");
}

/** Turn a stored expression (unicode powers, roots, pi) into LaTeX. */
export function exprTex(input: string): string {
  return input
    .replace(/√(\d+)/g, "\\sqrt{$1}")
    .replace(/∛(\d+)/g, "\\sqrt[3]{$1}")
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+/g, (run) => `^{${mapRun(run, SUPER_FROM, SUPER_TO)}}`)
    .replace(/[₀₁₂₃₄₅₆₇₈₉₋]+/g, (run) => `_{${mapRun(run, SUB_FROM, SUB_TO)}}`)
    .replace(/π/g, "\\pi")
    .replace(/·/g, "\\cdot")
    .replace(/×/g, "\\times")
    .replace(/−/g, "-")
    .replace(/°/g, "^{\\circ}")
    .replace(/\b(sin|cos|tan|log)\b/g, "\\$1");
}

export function bmatrix(rows: readonly (readonly number[])[]): string {
  const body = rows.map((row) => row.join(" & ")).join(" \\\\ ");
  return `\\begin{bmatrix}${body}\\end{bmatrix}`;
}

export function columnTex(values: readonly number[]): string {
  return bmatrix(values.map((value) => [value]));
}

export function angleTex(label: string): string {
  const frac = /^(\d*)π\/(\d+)$/.exec(label);
  if (frac) {
    const num = frac[1] ? `${frac[1]}\\pi` : "\\pi";
    return `\\frac{${num}}{${frac[2]}} = ?^{\\circ}`;
  }
  return `${exprTex(label)} = ?^{\\circ}`;
}

/**
 * Shared display cleanup for every generator.
 * Drops a printed exponent of 1, turns a 0 exponent into the coefficient,
 * drops a 0 coefficient term, writes 1x as x and -1x as -x, and joins double signs.
 * Leaves \\sum_{n=1}, \\frac{1}{n}, \\int_{0}^{1}, x^{10}, and 10x alone.
 * An upper limit of 1 is a bound, not an exponent, so it stays.
 */
const LIMIT_OP = "\\\\(?:iiiint|iiint|iint|oint|int|sum|prod|coprod|lim)";

export function cleanTex(tex: string): string {
  let next = tex;
  next = next.replace(new RegExp(`(?<!${LIMIT_OP}_\\{[^{}]*\\})\\^\\{1\\}`, "g"), "");
  next = next.replace(new RegExp(`(?<!${LIMIT_OP}_\\{[^{}]*\\}|${LIMIT_OP}_\\d)\\^1(?!\\d)`, "g"), "");
  next = next.replace(/(?<![\d.\\])([+\-])?(\d+)([a-zA-Z])\^\{0\}/g, "$1$2");
  next = next.replace(/(?<![\d.\\])([+\-])?(\d+)([a-zA-Z])\^0(?!\d)/g, "$1$2");
  next = next.replace(/(?<![\d.\\])([a-zA-Z])\^\{0\}/g, "1");
  next = next.replace(/(?<![\d.\\])([a-zA-Z])\^0(?!\d)/g, "1");
  next = next.replace(/[ \t]*[+\-][ \t]*0[a-zA-Z](?:\^\{[^{}]*\}|\^[0-9]+)?/g, "");
  next = next.replace(/(^|[^0-9.])0[a-zA-Z](?:\^\{[^{}]*\}|\^[0-9]+)?/g, "$1");
  next = next.replace(/(?<![\d.\\])1(?=[a-zA-Z])/g, "");
  next = next.replace(/\+[ \t]*-[ \t]*/g, "- ");
  next = next.replace(/-[ \t]*-[ \t]*/g, "+ ");
  next = next.replace(/[ \t]*[+\-][ \t]*(?=$|\n|=)/g, "");
  next = next.replace(/(^|[=(\n])[ \t]*\+[ \t]*/g, "$1");
  next = next.replace(/[ \t]{2,}/g, " ");
  next = next.replace(/[ \t]+(?=\n|$)/g, "");
  return next;
}

function concealNumbers(value: unknown, prompt: string, answers: readonly number[]): unknown {
  if (typeof value === "number") return hideAnswer(value, prompt, answers);
  if (Array.isArray(value)) return value.map((item) => concealNumbers(item, prompt, answers));
  if (value && typeof value === "object") {
    const copy: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) copy[key] = concealNumbers(item, prompt, answers);
    return copy;
  }
  return value;
}

export function buildProblem(input: {
  tierId: TierId;
  prompt: string;
  answer: number | number[];
  tolerance: number;
  formatHint: string;
  accept?: string[];
  visual?: VisualSpec;
  given?: readonly number[];
  tex?: string;
  matrix?: number[][];
  choice?: ChoiceSpec;
  upTo?: Problem["upTo"];
  spanOf?: number;
}): Problem {
  const values = Array.isArray(input.answer) ? input.answer : [input.answer];
  if (values.some((value) => !Number.isFinite(value))) throw new Error(`non-finite answer for ${input.tierId}`);
  // Stacked arithmetic is plain text. cleanTex would drop a leading + and the dash rule.
  const shown = input.tierId === "arithmetic" ? input.prompt : cleanTex(input.prompt);
  const prompt = `${shown}\n\n${input.formatHint}`;
  const tex = input.tex === undefined ? undefined : cleanTex(input.tex);
  const visual = input.visual ? (concealNumbers(input.visual, prompt, values) as VisualSpec) : undefined;
  return {
    ...input,
    prompt,
    tex,
    visual,
  };
}
