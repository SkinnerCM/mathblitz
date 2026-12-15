import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_INT, bmatrix, buildProblem, columnTex } from "./format";
import { bandFor, flat, rowsText } from "./support";

const TIER = "matrix-calculus" as const;
const LAYOUT = "\\text{(denominator layout: the gradient has the shape of the variable)}";

function ask(problem: Omit<Problem, "tierId" | "tolerance" | "visual">): Problem {
  // No visual: tex states the whole question.
  return buildProblem({ tolerance: 0, ...problem, tierId: TIER });
}

function random2(rng: Rng, lo: number, hi: number): number[][] {
  return [
    [rng.int(lo, hi), rng.int(lo, hi)],
    [rng.int(lo, hi), rng.int(lo, hi)],
  ];
}

function mulVec(rows: number[][], vector: number[]): number[] {
  return rows.map((row) => row.reduce((sum, value, index) => sum + value * (vector[index] ?? 0), 0));
}

function transpose(rows: number[][]): number[][] {
  return (rows[0] ?? []).map((_, col) => rows.map((row) => row[col] ?? 0));
}

function gridHint(rows: number, cols: number): string {
  return `Type ${rows}x${cols}, then enter each integer in the grid.`;
}

function column(values: number[]): number[][] {
  return values.map((value) => [value]);
}

/** `t + 2`, `t - 1`, or `t`. */
function plus(name: string, value: number): string {
  return value === 0 ? name : `${name} ${value < 0 ? "-" : "+"} ${Math.abs(value)}`;
}

/** `3t`, `-t`, `t`. */
function times(coeff: number, name: string): string {
  return coeff === 1 ? name : coeff === -1 ? `-${name}` : `${coeff}${name}`;
}

// ---------- scalar functions of a matrix-valued t ----------

function detDerivative(rng: Rng): Problem {
  const shift = rng.int(-3, 3);
  const scale = rng.pick([1, 2, 3]);
  const a = rng.int(-3, 3);
  const b = rng.int(-3, 3);
  const at = rng.int(-2, 3);
  // det = scale t (t + shift) - a b, so f'(t) = scale (2t + shift).
  const matrixTex = `\\begin{bmatrix} ${plus("t", shift)} & ${a} \\\\ ${b} & ${times(scale, "t")} \\end{bmatrix}`;
  return ask({
    prompt: `f(t) = det of the matrix with rows (${plus("t", shift)}, ${a}) and (${b}, ${times(scale, "t")}). What is f'(${at})?`,
    answer: scale * (2 * at + shift),
    formatHint: HINT_INT,
    given: [shift, scale, a, b, at],
    tex: `f(t) = \\det ${matrixTex}\nf'(${at}) = ?`,
  });
}

function traceDerivative(rng: Rng): Problem {
  const a = rng.pick([1, 2, 3, -1]);
  const b = rng.int(-3, 4);
  const side = rng.int(-3, 3);
  const at = rng.int(-2, 3);
  const square = a === 1 ? "t^{2}" : a === -1 ? "-t^{2}" : `${a}t^{2}`;
  return ask({
    prompt: `A(t) has rows (${square.replace(/[{}]/g, "")}, ${side}) and (0, ${times(b, "t")}). What is d/dt tr(A(t)) at t = ${at}?`,
    answer: 2 * a * at + b,
    formatHint: HINT_INT,
    given: [a, b, side, at],
    tex: `A(t) = \\begin{bmatrix} ${square} & ${side} \\\\ 0 & ${b === 0 ? "0" : times(b, "t")} \\end{bmatrix}\n\\left.\\frac{d}{dt} \\operatorname{tr} A(t)\\right|_{t = ${at}} = ?`,
  });
}

// ---------- gradients with respect to a vector ----------

function quadraticGrad(rng: Rng): Problem {
  const symmetric = rng.next() < 0.5;
  const rows = random2(rng, -2, 3);
  if (symmetric) (rows[1] as number[])[0] = rows[0]?.[1] ?? 0;
  const x = [rng.int(-2, 2), rng.int(-2, 2)];
  // grad of x^T A x is (A + A^T) x.
  const sum = rows.map((row, i) => row.map((value, j) => value + (rows[j]?.[i] ?? 0)));
  const gradient = mulVec(sum, x);
  return ask({
    prompt: `A has rows ${rowsText(rows)} and x = (${x.join(", ")}). Enter the gradient of x^T A x with respect to x, as a 2 by 1 column.`,
    answer: gradient,
    formatHint: gridHint(2, 1),
    matrix: column(gradient),
    given: [...flat(rows), ...x],
    tex: `A = ${bmatrix(rows)},\\quad \\mathbf{x} = ${columnTex(x)}\n\\nabla_{\\mathbf{x}} \\left(\\mathbf{x}^{\\mathsf{T}} A \\mathbf{x}\\right) = ?\n${LAYOUT}`,
  });
}

function leastSquares(rng: Rng): Problem {
  const rows = random2(rng, -2, 2);
  const x = [rng.int(-2, 2), rng.int(-2, 2)];
  const b = [rng.int(-3, 3), rng.int(-3, 3)];
  const residual = mulVec(rows, x).map((value, index) => value - (b[index] ?? 0));
  const gradient = mulVec(transpose(rows), residual).map((value) => 2 * value);
  return ask({
    prompt: `A has rows ${rowsText(rows)}, b = (${b.join(", ")}), and x = (${x.join(", ")}). Enter the gradient of the squared norm of Ax - b with respect to x, as a 2 by 1 column.`,
    answer: gradient,
    formatHint: gridHint(2, 1),
    matrix: column(gradient),
    given: [...flat(rows), ...b, ...x],
    tex: `A = ${bmatrix(rows)},\\quad \\mathbf{b} = ${columnTex(b)},\\quad \\mathbf{x} = ${columnTex(x)}\n\\nabla_{\\mathbf{x}} \\|A\\mathbf{x} - \\mathbf{b}\\|^{2} = ?`,
  });
}

// ---------- Jacobians ----------

function jacobianRows(a: number, b: number, c: number, x: number, y: number): number[][] {
  // f(x, y) = (a x + b y, x y, x^2 + c y)
  return [
    [a, b],
    [y, x],
    [2 * x, c],
  ];
}

function jacobianSetup(rng: Rng): { a: number; b: number; c: number; x: number; y: number; f: string } {
  const a = rng.pick([1, 2, 3, -1]);
  const b = rng.pick([1, 2, -2, -1]);
  const c = rng.pick([1, 2, 3, -1]);
  const x = rng.int(-2, 3);
  const y = rng.int(-2, 3);
  const first = `${times(a, "x")} ${b < 0 ? "-" : "+"} ${times(Math.abs(b), "y")}`;
  const third = `x^{2} ${c < 0 ? "-" : "+"} ${times(Math.abs(c), "y")}`;
  return { a, b, c, x, y, f: `\\left(${first},\\ xy,\\ ${third}\\right)` };
}

function jacobianEntry(rng: Rng): Problem {
  const { a, b, c, x, y, f } = jacobianSetup(rng);
  const rows = jacobianRows(a, b, c, x, y);
  const row = rng.int(1, 3);
  const col = rng.int(1, 2);
  return ask({
    prompt: `f(x, y) = ${f.replace(/\\left|\\right|\\ |[{}]/g, "")}. What is row ${row}, column ${col} of the Jacobian at (${x}, ${y})?`,
    answer: rows[row - 1]?.[col - 1] ?? 0,
    formatHint: HINT_INT,
    given: [a, b, c, x, y, row, col],
    tex: `\\mathbf{f}(x, y) = ${f}\n\\left(J_{\\mathbf{f}}(${x}, ${y})\\right)_{${row}${col}} = ?`,
  });
}

function jacobianFull(rng: Rng): Problem {
  const { a, b, c, x, y, f } = jacobianSetup(rng);
  const rows = jacobianRows(a, b, c, x, y);
  return ask({
    prompt: `f(x, y) = ${f.replace(/\\left|\\right|\\ |[{}]/g, "")}. Enter the 3 by 2 Jacobian at (${x}, ${y}).`,
    answer: flat(rows),
    formatHint: gridHint(3, 2),
    matrix: rows,
    given: [a, b, c, x, y],
    tex: `\\mathbf{f}(x, y) = ${f}\nJ_{\\mathbf{f}}(${x}, ${y}) = ?`,
  });
}

// ---------- gradients with respect to a matrix ----------

function frobenius(rng: Rng): Problem {
  const rows = random2(rng, -3, 3);
  const gradient = rows.map((row) => row.map((value) => 2 * value));
  return ask({
    prompt: `A has rows ${rowsText(rows)}. Enter the gradient of the squared Frobenius norm of A with respect to A.`,
    answer: flat(gradient),
    formatHint: gridHint(2, 2),
    matrix: gradient,
    given: flat(rows),
    tex: `A = ${bmatrix(rows)}\n\\nabla_{A} \\|A\\|_{F}^{2} = ?\n${LAYOUT}`,
  });
}

function traceProduct(rng: Rng): Problem {
  const rows = random2(rng, -3, 3);
  const transposed = rng.next() < 0.5;
  // grad_A tr(A^T B) = B and grad_A tr(A B) = B^T.
  const gradient = transposed ? rows : transpose(rows);
  return ask({
    prompt: `B has rows ${rowsText(rows)}. Enter the gradient of tr(${transposed ? "A^T B" : "A B"}) with respect to A.`,
    answer: flat(gradient),
    formatHint: gridHint(2, 2),
    matrix: gradient,
    given: flat(rows),
    tex: `B = ${bmatrix(rows)}\n\\nabla_{A} \\operatorname{tr}\\left(${transposed ? "A^{\\mathsf{T}} B" : "A B"}\\right) = ?\n${LAYOUT}`,
  });
}

function detGrad(rng: Rng): Problem {
  const rows = random2(rng, -2, 3);
  const [a, b] = rows[0] ?? [0, 0];
  const [c, d] = rows[1] ?? [0, 0];
  const gradient = [
    [d ?? 0, -(c ?? 0)],
    [-(b ?? 0), a ?? 0],
  ];
  return ask({
    prompt: `A has rows ${rowsText(rows)}. Enter the gradient of det A with respect to A.`,
    answer: flat(gradient),
    formatHint: gridHint(2, 2),
    matrix: gradient,
    given: flat(rows),
    tex: `A = ${bmatrix(rows)}\n\\nabla_{A} \\det A = ?\n${LAYOUT}`,
  });
}

export function makeMatrixCalculus(rng: Rng, solved = 0): Problem {
  const band = bandFor(solved);
  if (band === "early") return rng.pick([detDerivative, traceDerivative, jacobianEntry, frobenius])(rng);
  if (band === "mid") return rng.pick([quadraticGrad, jacobianFull, traceProduct, jacobianEntry, detDerivative])(rng);
  return rng.pick([leastSquares, detGrad, quadraticGrad, jacobianFull, traceProduct])(rng);
}
