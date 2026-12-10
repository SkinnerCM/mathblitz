import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_INT, HINT_INTS, bmatrix, buildProblem } from "./format";
import { bandFor, flat, rowsText, yesNo } from "./support";

const TIER = "tensors" as const;
const YES_NO = "\\text{(y) yes} \\qquad \\text{(n) no}";

function ask(problem: Omit<Problem, "tierId" | "tolerance" | "visual">): Problem {
  // No visual: tex states the whole question.
  return buildProblem({ tolerance: 0, ...problem, tierId: TIER });
}

function space(shape: readonly number[]): string {
  return shape.length === 0 ? "\\mathbb{R}" : `\\mathbb{R}^{${shape.join(" \\times ")}}`;
}

function vecTex(values: readonly number[]): string {
  return `(${values.join(", ")})`;
}

function randomShape(rng: Rng, order: number): number[] {
  return Array.from({ length: order }, () => rng.int(2, 4));
}

function random2(rng: Rng, lo: number, hi: number): number[][] {
  return [
    [rng.int(lo, hi), rng.int(lo, hi)],
    [rng.int(lo, hi), rng.int(lo, hi)],
  ];
}

function kronecker(left: number[][], right: number[][]): number[][] {
  const out = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
  for (let i = 0; i < 2; i += 1) {
    for (let j = 0; j < 2; j += 1) {
      for (let bi = 0; bi < 2; bi += 1) {
        for (let bj = 0; bj < 2; bj += 1) {
          const line = out[i * 2 + bi];
          if (line) line[j * 2 + bj] = (left[i]?.[j] ?? 0) * (right[bi]?.[bj] ?? 0);
        }
      }
    }
  }
  return out;
}

// ---------- order, shape, components ----------

function orderOf(rng: Rng): Problem {
  const order = rng.int(0, 4);
  const shape = randomShape(rng, order);
  return ask({
    prompt: `T lives in ${order === 0 ? "R (a single number)" : `R^(${shape.join(" x ")})`}. How many indices does T have?`,
    answer: order,
    formatHint: HINT_INT,
    given: shape,
    tex: `T \\in ${space(shape)}\n\\text{order of } T \\text{ (number of indices)} = ?`,
  });
}

function componentCount(rng: Rng): Problem {
  const shape = randomShape(rng, rng.int(2, 4));
  const letters = ["i", "j", "k", "l"].slice(0, shape.length).join("");
  return ask({
    prompt: `T_${letters} has shape ${shape.join(" x ")}. How many components does it have?`,
    answer: shape.reduce((product, size) => product * size, 1),
    formatHint: HINT_INT,
    given: shape,
    tex: `T_{${letters}} \\in ${space(shape)}\n\\text{number of components} = ?`,
  });
}

function addEntry(rng: Rng): Problem {
  const left = random2(rng, -3, 3);
  const right = random2(rng, -3, 3);
  const row = rng.int(1, 2);
  const col = rng.int(1, 2);
  return ask({
    prompt: `A has rows ${rowsText(left)} and B has rows ${rowsText(right)}. What is the row ${row}, column ${col} entry of A + B?`,
    answer: (left[row - 1]?.[col - 1] ?? 0) + (right[row - 1]?.[col - 1] ?? 0),
    formatHint: HINT_INT,
    given: [...flat(left), ...flat(right), row, col],
    tex: `A = ${bmatrix(left)},\\quad B = ${bmatrix(right)}\n(A + B)_{${row}${col}} = ?`,
  });
}

function shapeAdd(rng: Rng): Problem {
  const order = rng.int(1, 3);
  const first = randomShape(rng, order);
  const same = rng.next() < 0.5;
  let second = same ? first.slice() : randomShape(rng, rng.int(1, 3));
  if (!same && second.length === first.length && second.every((size, index) => size === first[index])) {
    second = [...second, 2];
  }
  const match = second.length === first.length && second.every((size, index) => size === first[index]);
  return ask({
    prompt: `S is in R^(${first.join(" x ")}) and T is in R^(${second.join(" x ")}). Is S + T defined?`,
    answer: [],
    formatHint: "Enter yes (y) or no (n).",
    choice: yesNo(match ? "yes" : "no"),
    given: [...first, ...second],
    tex: `S \\in ${space(first)},\\quad T \\in ${space(second)}\n\\text{Is } S + T \\text{ defined?}\n${YES_NO}`,
  });
}

// ---------- outer products and contraction ----------

function outerEntry(rng: Rng): Problem {
  const left = [rng.int(-2, 3), rng.int(-2, 3), rng.int(-2, 3)];
  const right = [rng.int(-3, 3), rng.int(-3, 3)];
  const row = rng.int(1, 3);
  const col = rng.int(1, 2);
  return ask({
    prompt: `u = ${vecTex(left)} and v = ${vecTex(right)}. What is the row ${row}, column ${col} entry of the outer product u tensor v?`,
    answer: (left[row - 1] ?? 0) * (right[col - 1] ?? 0),
    formatHint: HINT_INT,
    given: [...left, ...right, row, col],
    tex: `\\mathbf{u} = ${vecTex(left)},\\quad \\mathbf{v} = ${vecTex(right)}\n(\\mathbf{u} \\otimes \\mathbf{v})_{${row}${col}} = ?`,
  });
}

function outerFull(rng: Rng): Problem {
  const left = [rng.int(-3, 3), rng.int(-3, 3)];
  const right = [rng.int(-3, 3), rng.int(-3, 3)];
  const rows = left.map((value) => right.map((other) => value * other));
  return ask({
    prompt: `u = ${vecTex(left)} and v = ${vecTex(right)}. Enter the outer product u tensor v.`,
    answer: flat(rows),
    formatHint: "Type 2x2, then enter each integer in the grid.",
    matrix: rows,
    given: [...left, ...right],
    tex: `\\mathbf{u} = ${vecTex(left)},\\quad \\mathbf{v} = ${vecTex(right)}\n\\mathbf{u} \\otimes \\mathbf{v} = \\mathbf{u}\\mathbf{v}^{\\mathsf{T}} = ?`,
  });
}

function einsteinDot(rng: Rng): Problem {
  const left = [rng.int(-2, 3), rng.int(-2, 3), rng.int(-2, 3)];
  const right = [rng.int(-2, 3), rng.int(-2, 3), rng.int(-2, 3)];
  return ask({
    prompt: `u = ${vecTex(left)} and v = ${vecTex(right)}, with indices running 1 to 3. What is u_i v_i (summed over i)?`,
    answer: left.reduce((total, value, index) => total + value * (right[index] ?? 0), 0),
    formatHint: HINT_INT,
    given: [...left, ...right],
    tex: `\\mathbf{u} = ${vecTex(left)},\\quad \\mathbf{v} = ${vecTex(right)}\n\\mathbf{u}_i \\mathbf{v}_i \\ \\text{(summed over } i\\text{)} = ?`,
  });
}

function sparseT(rng: Rng): { t111: number; t122: number; t211: number; t222: number; listed: string } {
  const t111 = rng.int(-2, 3);
  const t122 = rng.int(-2, 3);
  const t211 = rng.int(-2, 3);
  const t222 = rng.int(-2, 3);
  const listed = `T_{111} = ${t111},\\ T_{122} = ${t122},\\ T_{211} = ${t211},\\ T_{222} = ${t222},\\ \\text{other } T_{ijk} = 0`;
  return { t111, t122, t211, t222, listed };
}

function contract(rng: Rng): Problem {
  const { t111, t122, t211, t222, listed } = sparseT(rng);
  const first = rng.next() < 0.5;
  return ask({
    prompt: `T_111 = ${t111}, T_122 = ${t122}, T_211 = ${t211}, T_222 = ${t222}, and every other component is 0. Indices run 1 to 2. With S_i = T_ijj summed over j, what is S_${first ? 1 : 2}?`,
    answer: first ? t111 + t122 : t211 + t222,
    formatHint: HINT_INT,
    given: [t111, t122, t211, t222],
    tex: `${listed}\nS_i = T_{ijj} \\ \\text{(summed over } j = 1, 2\\text{)}\nS_{${first ? 1 : 2}} = ?`,
  });
}

function einsteinScalar(rng: Rng): Problem {
  const { t111, t122, t211, t222, listed } = sparseT(rng);
  const v1 = rng.int(-2, 3);
  const v2 = rng.int(-2, 3);
  return ask({
    prompt: `T_111 = ${t111}, T_122 = ${t122}, T_211 = ${t211}, T_222 = ${t222}, and every other component is 0. v = (${v1}, ${v2}). What is v_i T_ikk, summed over i and k from 1 to 2?`,
    answer: v1 * (t111 + t122) + v2 * (t211 + t222),
    formatHint: HINT_INT,
    given: [t111, t122, t211, t222, v1, v2],
    tex: `${listed}\n\\mathbf{v} = (${v1}, ${v2})\n\\mathbf{v}_i T_{ikk} \\ \\text{(summed over } i, k\\text{)} = ?`,
  });
}

function orderAndRank(rng: Rng): Problem {
  const size = rng.int(2, 4);
  const u = Array.from({ length: size }, () => rng.int(1, 3));
  const v = Array.from({ length: size }, () => rng.int(-2, 3) || 1);
  return ask({
    prompt: `u = ${vecTex(u)} and v = ${vecTex(v)}. T = u tensor v. Enter the order of T, then its rank as a matrix.`,
    answer: [2, 1],
    formatHint: HINT_INTS,
    given: [...u, ...v],
    tex: `\\mathbf{u} = ${vecTex(u)},\\quad \\mathbf{v} = ${vecTex(v)},\\quad T = \\mathbf{u} \\otimes \\mathbf{v}\n(\\text{order of } T,\\ \\operatorname{rank} T \\text{ as a matrix}) = ?`,
  });
}

// ---------- Kronecker products ----------

function kroneckerEntry(rng: Rng): Problem {
  const left = random2(rng, -2, 2);
  const right = random2(rng, -1, 2);
  const block = kronecker(left, right);
  const row = rng.int(1, 4);
  const col = rng.int(1, 4);
  return ask({
    prompt: `A has rows ${rowsText(left)} and B has rows ${rowsText(right)}. What is the row ${row}, column ${col} entry of the Kronecker product A tensor B?`,
    answer: block[row - 1]?.[col - 1] ?? 0,
    formatHint: HINT_INT,
    given: [...flat(left), ...flat(right), row, col],
    tex: `A = ${bmatrix(left)},\\quad B = ${bmatrix(right)}\n(A \\otimes B)_{${row}${col}} = ?`,
  });
}

function kroneckerFull(rng: Rng): Problem {
  const left = random2(rng, -1, 2);
  const right = random2(rng, -1, 1);
  const block = kronecker(left, right);
  return ask({
    prompt: `A has rows ${rowsText(left)} and B has rows ${rowsText(right)}. Enter the Kronecker product A tensor B.`,
    answer: flat(block),
    formatHint: "Type 4x4, then enter each integer in the grid.",
    matrix: block,
    given: [...flat(left), ...flat(right)],
    tex: `A = ${bmatrix(left)},\\quad B = ${bmatrix(right)}\nA \\otimes B = ?`,
  });
}

function kroneckerTrace(rng: Rng): Problem {
  const traceA = rng.int(-4, 5);
  const traceB = rng.int(-3, 4);
  const askDet = rng.next() < 0.5;
  // For 2 by 2 A and B: tr(A ⊗ B) = tr A tr B and det(A ⊗ B) = (det A)^2 (det B)^2.
  return ask({
    prompt: askDet
      ? `A and B are 2 by 2 with det A = ${traceA} and det B = ${traceB}. What is det(A tensor B)?`
      : `A and B are 2 by 2 with tr A = ${traceA} and tr B = ${traceB}. What is tr(A tensor B)?`,
    answer: askDet ? traceA * traceA * traceB * traceB : traceA * traceB,
    formatHint: HINT_INT,
    given: [traceA, traceB],
    tex: askDet
      ? `A, B \\in \\mathbb{R}^{2 \\times 2},\\quad \\det A = ${traceA},\\quad \\det B = ${traceB}\n\\det(A \\otimes B) = ?`
      : `A, B \\in \\mathbb{R}^{2 \\times 2},\\quad \\operatorname{tr} A = ${traceA},\\quad \\operatorname{tr} B = ${traceB}\n\\operatorname{tr}(A \\otimes B) = ?`,
  });
}

export function makeTensors(rng: Rng, solved = 0): Problem {
  const band = bandFor(solved);
  if (band === "early") return rng.pick([orderOf, componentCount, addEntry, outerEntry, einsteinDot, shapeAdd])(rng);
  if (band === "mid") return rng.pick([shapeAdd, outerFull, contract, kroneckerEntry, orderAndRank, einsteinDot])(rng);
  return rng.pick([einsteinScalar, kroneckerFull, kroneckerTrace, orderAndRank, contract, kroneckerEntry])(rng);
}
