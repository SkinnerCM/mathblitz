import type { Rng } from "../rng";
import type { Problem, Pt, TierId, VisualSpec } from "../types";

export const HINT_INT = "Enter an integer.";
export const HINT_INTS = "Enter integers separated by a comma, in the order asked.";
export const HINT_DEC2 =
  "Round to 2 decimal places (within 0.005 is accepted). Fractions such as 1/2 and forms such as sqrt(2)/2 are accepted.";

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

export function stacked(n1: number, n2: number, symbol: string): string {
  const width = Math.max(String(n1).length, String(n2).length);
  const top = `  ${String(n1).padStart(width)}`;
  const mid = `${symbol} ${String(n2).padStart(width)}`;
  const rule = "-".repeat(width + 2);
  return `Hey! Can you solve this?\n\n${top}\n${mid}\n${rule}`;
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

export function buildProblem(input: {
  tierId: TierId;
  prompt: string;
  answer: number | number[];
  tolerance: number;
  formatHint: string;
  accept?: string[];
  visual?: VisualSpec;
  given?: readonly number[];
}): Problem {
  return {
    ...input,
    prompt: `${input.prompt}\n\n${input.formatHint}`,
  };
}
