import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_FRAC, HINT_INT, HINT_INTS, bmatrix, buildProblem, columnTex, nonzero } from "./format";
import { bandFor, flat, rowsText, yesNo, type Band } from "./support";

function entry(rng: Rng, lo = -5, hi = 5): number {
  return rng.int(lo, hi);
}

function nonzeroPair(rng: Rng, lo = -5, hi = 5): [number, number] {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const x = entry(rng, lo, hi);
    const y = entry(rng, lo, hi);
    if (x !== 0 || y !== 0) return [x, y];
  }
  return [1, 0];
}

function showMatrix(rows: readonly (readonly number[])[]): string {
  return rows.map((row) => `| ${row.map((value) => String(value).padStart(3)).join(" ")} |`).join("\n");
}

function determinant(rng: Rng): Problem {
  const a = entry(rng);
  const b = entry(rng);
  const c = entry(rng);
  const d = entry(rng);
  const matrix = [
    [a, b],
    [c, d],
  ];
  return buildProblem({
    tierId: "linear-algebra",
    prompt: `What is the determinant of\n${showMatrix(matrix)}`,
    answer: a * d - b * c,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [a, b, c, d],
    tex: `\\det ${bmatrix(matrix)} = ?`,
    visual: { kind: "matrix", matrix, caption: "2×2 matrix" },
  });
}

function dot(rng: Rng): Problem {
  const width = rng.pick([2, 3]);
  const left = Array.from({ length: width }, () => entry(rng, -6, 6));
  const right = Array.from({ length: width }, () => entry(rng, -6, 6));
  const product = left.reduce((sum, value, index) => sum + value * (right[index] ?? 0), 0);
  const visual = {
    kind: "vectors" as const,
    vectors: [left, right].map((vector, index) => ({
      x: vector[0] ?? 0,
      y: vector[1] ?? 0,
      ...(width === 3 ? { z: vector[2] ?? 0 } : {}),
      label: index === 0 ? "u" : "v",
    })),
    join: "·" as const,
    caption: "dot product",
  };
  return buildProblem({
    tierId: "linear-algebra",
    prompt: `What is the dot product of <${left.join(", ")}> and <${right.join(", ")}>?`,
    answer: product,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [...left, ...right],
    tex: `${columnTex(left)} \\cdot ${columnTex(right)} = ?`,
    visual,
  });
}

function matrixVector(rng: Rng): Problem {
  let a = entry(rng);
  let b = entry(rng);
  let c = entry(rng);
  let d = entry(rng);
  let [x, y] = nonzeroPair(rng, -4, 4);
  let productX = a * x + b * y;
  let productY = c * x + d * y;
  for (let attempt = 0; attempt < 12 && productX === x && productY === y; attempt += 1) {
    a = entry(rng);
    b = entry(rng);
    c = entry(rng);
    d = entry(rng);
    [x, y] = nonzeroPair(rng, -4, 4);
    productX = a * x + b * y;
    productY = c * x + d * y;
  }
  if (productX === x && productY === y) {
    a = 1;
    b = 1;
    c = 0;
    d = 1;
    if (y === 0) y = 1;
    productX = x + y;
    productY = y;
  }
  const matrix = [
    [a, b],
    [c, d],
  ];
  return buildProblem({
    tierId: "linear-algebra",
    prompt: `Multiply the matrix\n${showMatrix(matrix)}\nby the vector <${x}, ${y}>.`,
    answer: [productX, productY],
    tolerance: 0,
    formatHint: HINT_INTS,
    given: [a, b, c, d, x, y],
    tex: `${bmatrix(matrix)} ${columnTex([x, y])} = ?`,
    matrix: [[productX], [productY]],
    visual: { kind: "matrix", matrix, vector: [x, y], caption: "matrix times vector" },
  });
}

function addVectors(rng: Rng): Problem {
  const [ax, ay] = nonzeroPair(rng);
  const [bx, by] = nonzeroPair(rng);
  return buildProblem({
    tierId: "linear-algebra",
    prompt: `Add the vectors <${ax}, ${ay}> and <${bx}, ${by}>.`,
    answer: [ax + bx, ay + by],
    tolerance: 0,
    formatHint: HINT_INTS,
    given: [ax, ay, bx, by],
    tex: `${columnTex([ax, ay])} + ${columnTex([bx, by])} = ?`,
    matrix: [[ax + bx], [ay + by]],
    visual: {
      kind: "vectors",
      vectors: [
        { x: ax, y: ay, label: "a" },
        { x: bx, y: by, label: "b" },
      ],
      join: "+",
      caption: "vector sum",
    },
  });
}

function snapRref(source: readonly (readonly number[])[]): number[][] | null {
  const rows = source.map((row) => row.slice());
  const height = rows.length;
  const width = rows[0]?.length ?? 0;
  let lead = 0;
  for (let row = 0; row < height; row += 1) {
    if (lead >= width) break;
    let pivotRow = row;
    while (Math.abs(rows[pivotRow]?.[lead] ?? 0) < 1e-8) {
      pivotRow += 1;
      if (pivotRow === height) {
        pivotRow = row;
        lead += 1;
        if (lead >= width) return snapRows(rows);
      }
    }
    if (lead >= width) break;
    if (pivotRow !== row) {
      const swap = rows[row] ?? [];
      rows[row] = rows[pivotRow] ?? [];
      rows[pivotRow] = swap;
    }
    const pivot = rows[row]?.[lead] ?? 0;
    if (Math.abs(pivot) < 1e-8) return null;
    for (let col = 0; col < width; col += 1) {
      const line = rows[row];
      if (line) line[col] = (line[col] ?? 0) / pivot;
    }
    for (let other = 0; other < height; other += 1) {
      if (other === row) continue;
      const factor = rows[other]?.[lead] ?? 0;
      for (let col = 0; col < width; col += 1) {
        const line = rows[other];
        const sourceLine = rows[row];
        if (line && sourceLine) line[col] = (line[col] ?? 0) - factor * (sourceLine[col] ?? 0);
      }
    }
    lead += 1;
  }
  return snapRows(rows);
}

function snapRows(rows: readonly (readonly number[])[]): number[][] | null {
  const out: number[][] = [];
  for (const row of rows) {
    const next: number[] = [];
    for (const value of row) {
      const nearest = Math.round(value);
      if (Math.abs(value - nearest) > 1e-6) return null;
      next.push(nearest);
    }
    out.push(next);
  }
  return out;
}

function grid(tierPrompt: string, rows: number[][], shape: string): Problem {
  const [height, width] = [rows.length, rows[0]?.length ?? 0];
  return buildProblem({
    tierId: "linear-algebra",
    prompt: tierPrompt,
    answer: flat(rows),
    tolerance: 0,
    formatHint: `Type ${height}x${width}, then enter each integer in the grid.`,
    matrix: rows,
    tex: shape,
    given: flat(rows),
  });
}

function random2(rng: Rng, lo = -3, hi = 3): number[][] {
  return [
    [rng.int(lo, hi), rng.int(lo, hi)],
    [rng.int(lo, hi), rng.int(lo, hi)],
  ];
}

function mul2(left: number[][], right: number[][]): number[][] {
  return [
    [
      (left[0]?.[0] ?? 0) * (right[0]?.[0] ?? 0) + (left[0]?.[1] ?? 0) * (right[1]?.[0] ?? 0),
      (left[0]?.[0] ?? 0) * (right[0]?.[1] ?? 0) + (left[0]?.[1] ?? 0) * (right[1]?.[1] ?? 0),
    ],
    [
      (left[1]?.[0] ?? 0) * (right[0]?.[0] ?? 0) + (left[1]?.[1] ?? 0) * (right[1]?.[0] ?? 0),
      (left[1]?.[0] ?? 0) * (right[0]?.[1] ?? 0) + (left[1]?.[1] ?? 0) * (right[1]?.[1] ?? 0),
    ],
  ];
}

function det2(rows: number[][]): number {
  return (rows[0]?.[0] ?? 0) * (rows[1]?.[1] ?? 0) - (rows[0]?.[1] ?? 0) * (rows[1]?.[0] ?? 0);
}

function det3(rows: number[][]): number {
  const a = rows[0] ?? [];
  const b = rows[1] ?? [];
  const c = rows[2] ?? [];
  return (
    (a[0] ?? 0) * ((b[1] ?? 0) * (c[2] ?? 0) - (b[2] ?? 0) * (c[1] ?? 0)) -
    (a[1] ?? 0) * ((b[0] ?? 0) * (c[2] ?? 0) - (b[2] ?? 0) * (c[0] ?? 0)) +
    (a[2] ?? 0) * ((b[0] ?? 0) * (c[1] ?? 0) - (b[1] ?? 0) * (c[0] ?? 0))
  );
}

function productEntry(rng: Rng): Problem {
  const left = random2(rng);
  const right = random2(rng);
  const row = rng.int(0, 1);
  const col = rng.int(0, 1);
  const product = mul2(left, right);
  const value = product[row]?.[col] ?? 0;
  return buildProblem({
    tierId: "linear-algebra",
    prompt: `A has rows ${rowsText(left)}. B has rows ${rowsText(right)}. What is the row ${row + 1}, column ${col + 1} entry of AB?`,
    answer: value,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [...flat(left), ...flat(right), row + 1, col + 1],
    tex: `A = ${bmatrix(left)},\\quad B = ${bmatrix(right)}\n\\text{row ${row + 1}, column ${col + 1} of } AB = ?`,
  });
}

function productFull2(rng: Rng): Problem {
  const left = random2(rng, -2, 2);
  const right = random2(rng, -2, 2);
  const product = mul2(left, right);
  return grid(
    `A has rows ${rowsText(left)}. B has rows ${rowsText(right)}. Enter AB.`,
    product,
    `${bmatrix(left)} ${bmatrix(right)} = ?`,
  );
}

function random3(rng: Rng): number[][] {
  return [0, 1, 2].map(() => [rng.int(-2, 2), rng.int(-2, 2), rng.int(-2, 2)]);
}

function mul3(left: number[][], right: number[][]): number[][] {
  const product = [0, 1, 2].map(() => [0, 0, 0]);
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      for (let k = 0; k < 3; k += 1) {
        const line = product[row];
        if (line) line[col] = (line[col] ?? 0) + (left[row]?.[k] ?? 0) * (right[k]?.[col] ?? 0);
      }
    }
  }
  return product;
}

function productFull3(rng: Rng): Problem {
  const left = random3(rng);
  const right = random3(rng);
  return grid(
    `A has rows ${rowsText(left)}. B has rows ${rowsText(right)}. Enter AB.`,
    mul3(left, right),
    `${bmatrix(left)} ${bmatrix(right)} = ?`,
  );
}

function productShape(rng: Rng): Problem {
  const across = rng.int(2, 4);
  const down = rng.int(2, 4);
  return buildProblem({
    tierId: "linear-algebra",
    prompt: `A is ${down} by ${across} and B is ${across} by ${down}. How many rows and columns does BA have? Enter rows, then columns.`,
    answer: [across, across],
    tolerance: 0,
    formatHint: HINT_INTS,
    given: [down, across],
    tex: `A \\text{ is } ${down} \\times ${across},\\quad B \\text{ is } ${across} \\times ${down}\n\\text{size of } BA \\text{ (rows, columns)} = ?`,
  });
}

function triangularDet(rng: Rng): Problem {
  const diagonal = [nonzero(rng, -4, 4), nonzero(rng, -4, 4), nonzero(rng, -4, 4)];
  const rows = [
    [diagonal[0] ?? 1, rng.int(-3, 3), rng.int(-3, 3)],
    [0, diagonal[1] ?? 1, rng.int(-3, 3)],
    [0, 0, diagonal[2] ?? 1],
  ];
  return buildProblem({
    tierId: "linear-algebra",
    prompt: `What is the determinant of the matrix with rows ${rowsText(rows)}?`,
    answer: (diagonal[0] ?? 1) * (diagonal[1] ?? 1) * (diagonal[2] ?? 1),
    tolerance: 0,
    formatHint: HINT_INT,
    given: flat(rows),
    tex: `\\det ${bmatrix(rows)} = ?`,
  });
}

function cofactorDet(rng: Rng): Problem {
  const rows = random3(rng);
  return buildProblem({
    tierId: "linear-algebra",
    prompt: `What is the determinant of the matrix with rows ${rowsText(rows)}?`,
    answer: det3(rows),
    tolerance: 0,
    formatHint: HINT_INT,
    given: flat(rows),
    tex: `\\det ${bmatrix(rows)} = ?`,
  });
}

function singularK(rng: Rng): Problem {
  const right = rng.int(2, 5);
  const below = rng.int(2, 5);
  return buildProblem({
    tierId: "linear-algebra",
    prompt: `Find k so that the determinant of the matrix with rows (1, ${right}) and (${below}, k) is 0.`,
    answer: right * below,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [1, right, below],
    tex: `\\det \\begin{bmatrix}1 & ${right} \\\\ ${below} & k\\end{bmatrix} = 0\nk = ?`,
  });
}

function invertibleChoice(rng: Rng): Problem {
  const singular = rng.next() < 0.5;
  let rows: number[][];
  if (singular) {
    const top = [nonzero(rng, -3, 3), rng.int(-3, 3)];
    const factor = rng.pick([-2, -1, 2, 3]);
    rows = [top, [factor * (top[0] ?? 0), factor * (top[1] ?? 0)]];
  } else {
    rows = random2(rng);
    for (let attempt = 0; attempt < 12 && det2(rows) === 0; attempt += 1) rows = random2(rng);
    if (det2(rows) === 0) rows = [[1, 0], [0, 1]];
  }
  const correct = det2(rows) === 0 ? "no" : "yes";
  return buildProblem({
    tierId: "linear-algebra",
    prompt: `Is the matrix with rows ${rowsText(rows)} invertible?`,
    answer: [],
    tolerance: 0,
    formatHint: "Enter yes (y) or no (n).",
    choice: yesNo(correct),
    given: flat(rows),
    tex: `A = ${bmatrix(rows)}\n\\text{Is } A \\text{ invertible? yes (y) or no (n)}`,
    visual: { kind: "matrix", matrix: rows, caption: "2×2 matrix" },
  });
}

function unitInverse(rng: Rng): Problem {
  let rows = random2(rng, -3, 3);
  let det = det2(rows);
  for (let attempt = 0; attempt < 40 && det !== 1 && det !== -1; attempt += 1) {
    rows = random2(rng, -3, 3);
    det = det2(rows);
  }
  if (det !== 1 && det !== -1) {
    rows = [[2, 1], [5, 3]];
    det = 1;
  }
  const inverse = [
    [det * (rows[1]?.[1] ?? 0), det * -(rows[0]?.[1] ?? 0)],
    [det * -(rows[1]?.[0] ?? 0), det * (rows[0]?.[0] ?? 0)],
  ];
  return grid(
    `A has rows ${rowsText(rows)}. Enter A inverse.`,
    inverse,
    `${bmatrix(rows)}^{-1} = ?`,
  );
}

function halfInverse(rng: Rng): Problem {
  let rows = random2(rng, -4, 4);
  let det = det2(rows);
  for (let attempt = 0; attempt < 40 && Math.abs(det) !== 2; attempt += 1) {
    rows = random2(rng, -4, 4);
    det = det2(rows);
  }
  if (Math.abs(det) !== 2) {
    rows = [[4, 2], [3, 1]];
    det = -2;
  }
  const adjunct = [
    [rows[1]?.[1] ?? 0, -(rows[0]?.[1] ?? 0)],
    [-(rows[1]?.[0] ?? 0), rows[0]?.[0] ?? 0],
  ];
  const spots: [number, number][] = [
    [0, 0],
    [0, 1],
    [1, 0],
    [1, 1],
  ];
  const fractional = spots.filter(([row, col]) => ((adjunct[row]?.[col] ?? 0) / det) % 1 !== 0);
  const [row, col] = rng.pick(fractional.length > 0 ? fractional : spots);
  return buildProblem({
    tierId: "linear-algebra",
    prompt: `A has rows ${rowsText(rows)}. The determinant is ${det}. What is the row ${row + 1}, column ${col + 1} entry of A inverse?`,
    answer: (adjunct[row]?.[col] ?? 0) / det,
    tolerance: 0,
    formatHint: HINT_FRAC,
    given: [...flat(rows), det, row + 1, col + 1],
    tex: `A = ${bmatrix(rows)},\\quad \\det A = ${det}\n\\text{row ${row + 1}, column ${col + 1} of } A^{-1} = ?`,
  });
}

function adjugate(rng: Rng): Problem {
  let rows = random2(rng, -4, 4);
  let det = det2(rows);
  for (let attempt = 0; attempt < 20 && Math.abs(det) !== 2; attempt += 1) {
    rows = random2(rng, -4, 4);
    det = det2(rows);
  }
  if (Math.abs(det) !== 2) {
    rows = [[4, 2], [3, 1]];
    det = -2;
  }
  const adjunct = [
    [rows[1]?.[1] ?? 0, -(rows[0]?.[1] ?? 0)],
    [-(rows[1]?.[0] ?? 0), rows[0]?.[0] ?? 0],
  ];
  return grid(
    `A has rows ${rowsText(rows)}. A inverse equals (1/det) times an integer matrix M. Enter M.`,
    adjunct,
    `A = ${bmatrix(rows)}\nA^{-1} = \\tfrac{1}{${det}}\\, M,\\ M \\text{ has integer entries}\nM = ?`,
  );
}

function rrefPair(rng: Rng): { given: number[][]; reduced: number[][] } {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const rows = random2(rng, -3, 3);
    if (det2(rows) === 0) continue;
    const x = rng.int(-2, 3);
    const y = rng.int(-2, 3);
    const given = [
      [rows[0]?.[0] ?? 0, rows[0]?.[1] ?? 0, (rows[0]?.[0] ?? 0) * x + (rows[0]?.[1] ?? 0) * y],
      [rows[1]?.[0] ?? 0, rows[1]?.[1] ?? 0, (rows[1]?.[0] ?? 0) * x + (rows[1]?.[1] ?? 0) * y],
    ];
    const reduced = snapRref(given);
    if (reduced) return { given, reduced };
  }
  return { given: [[1, 2, 5], [3, 4, 11]], reduced: [[1, 0, 1], [0, 1, 2]] };
}

function rref2(rng: Rng): Problem {
  const { given, reduced } = rrefPair(rng);
  return grid(
    `Enter the reduced row echelon form of the augmented matrix with rows ${rowsText(given)}.`,
    reduced,
    `\\operatorname{rref} ${bmatrix(given)} = ?`,
  );
}

function rrefInconsistent(rng: Rng): Problem {
  const slope = rng.int(-3, 3);
  const head = rng.int(-3, 3);
  const given = [
    [1, slope, head],
    [2, 2 * slope, 2 * head + 1],
  ];
  return grid(
    `Enter the reduced row echelon form of the matrix with rows ${rowsText(given)}.`,
    [[1, slope, 0], [0, 0, 1]],
    `\\operatorname{rref} ${bmatrix(given)} = ?`,
  );
}

function rref3(rng: Rng): Problem {
  const x = rng.int(-2, 2);
  const y = rng.int(-2, 2);
  const z = rng.int(-2, 2);
  const reduced = [
    [1, 0, 0, x],
    [0, 1, 0, y],
    [0, 0, 1, z],
  ];
  const given = reduced.map((row) => row.slice());
  for (let step = 0; step < 3; step += 1) {
    const target = rng.int(0, 2);
    const source = (target + rng.int(1, 2)) % 3;
    const factor = rng.pick([-2, -1, 1, 2]);
    for (let col = 0; col < 4; col += 1) {
      const line = given[target];
      if (line) line[col] = (line[col] ?? 0) + factor * (given[source]?.[col] ?? 0);
    }
  }
  const back = snapRref(given);
  const matches = back !== null && back.every((row, index) => row.every((value, col) => value === reduced[index]?.[col]));
  const shown = matches && back ? given : [[1, 1, 1, 6], [2, 1, -1, 1], [1, -1, 1, 2]];
  const answer = matches && back ? reduced : [[1, 0, 0, 1], [0, 1, 0, 2], [0, 0, 1, 3]];
  return grid(
    `Enter the reduced row echelon form of the augmented matrix with rows ${rowsText(shown)}.`,
    answer,
    `\\operatorname{rref} ${bmatrix(shown)} = ?`,
  );
}

function nullLine(rng: Rng): Problem {
  const slope = rng.int(-3, 3);
  const rows = [
    [1, slope],
    [2, 2 * slope],
  ];
  return buildProblem({
    tierId: "linear-algebra",
    prompt: `A has rows ${rowsText(rows)}. Find a basis of the null space. Set y = 1. Enter x, y.`,
    answer: [-slope, 1],
    tolerance: 0,
    formatHint: HINT_INTS,
    upTo: "nonzero-scale",
    given: flat(rows),
    tex: `A = ${bmatrix(rows)},\\quad A\\mathbf{v} = \\mathbf{0}\n\\text{null-space basis vector with } y = 1\n(x, y) = ?`,
  });
}

function nullLineR3(rng: Rng): Problem {
  const right = rng.int(-3, 3);
  const below = rng.int(-3, 3);
  const rows = [
    [1, 0, right],
    [0, 1, below],
  ];
  return buildProblem({
    tierId: "linear-algebra",
    prompt: `A has rows ${rowsText(rows)}. Find a basis of the null space. Set z = 1. Enter x, y, z.`,
    answer: [-right, -below, 1],
    tolerance: 0,
    formatHint: HINT_INTS,
    upTo: "nonzero-scale",
    given: flat(rows),
    tex: `A = ${bmatrix(rows)},\\quad A\\mathbf{v} = \\mathbf{0}\n\\text{null-space basis vector with } z = 1\n(x, y, z) = ?`,
  });
}

function nullPlane(rng: Rng): Problem {
  const yWeight = rng.int(-2, 2);
  const zWeight = rng.int(-2, 2);
  const rows = [
    [1, yWeight, zWeight],
    [2, 2 * yWeight, 2 * zWeight],
  ];
  return buildProblem({
    tierId: "linear-algebra",
    prompt: `A has rows ${rowsText(rows)}. The null space is a plane. Enter a basis of two vectors. For the first, set y = 1 and z = 0. For the second, set y = 0 and z = 1. Enter x1, y1, z1, x2, y2, z2.`,
    answer: [-yWeight, 1, 0, -zWeight, 0, 1],
    tolerance: 0,
    formatHint: HINT_INTS,
    upTo: "same-span",
    spanOf: 3,
    given: flat(rows),
    tex: `A = ${bmatrix(rows)},\\quad A\\mathbf{v} = \\mathbf{0}\n\\mathbf{v}_1: y = 1, z = 0 \\qquad \\mathbf{v}_2: y = 0, z = 1\n(x_1, y_1, z_1, x_2, y_2, z_2) = ?`,
  });
}

function triangularEigen(rng: Rng): Problem {
  let first = rng.int(-3, 4);
  let second = rng.int(-3, 4);
  if (first === second) second = first === 4 ? -3 : first + 1;
  const rows = [
    [first, rng.int(-3, 3)],
    [0, second],
  ];
  const values = [first, second].sort((left, right) => left - right);
  return buildProblem({
    tierId: "linear-algebra",
    prompt: `What are the eigenvalues of the matrix with rows ${rowsText(rows)}? Enter the smaller one first.`,
    answer: values,
    tolerance: 0,
    formatHint: HINT_INTS,
    given: flat(rows),
    tex: `A = ${bmatrix(rows)}\n\\text{eigenvalues } \\lambda_1 < \\lambda_2\n(\\lambda_1, \\lambda_2) = ?`,
  });
}

function distinctPair(rng: Rng): [number, number] {
  const pool = [1, 2, 3, 4, 5];
  const left = rng.pick(pool);
  const right = rng.pick(pool.filter((value) => value !== left));
  return [left, right];
}

function eigenBuilt(rng: Rng): { rows: number[][]; p: number; q: number; slope: number } {
  const [p, q] = distinctPair(rng);
  const slope = rng.int(0, 2);
  const rows = [
    [p + (p - q) * slope, q - p],
    [slope * (slope + 1) * (p - q), q + slope * (q - p)],
  ];
  return { rows, p, q, slope };
}

function charPoly(rng: Rng): Problem {
  const { rows, p, q } = eigenBuilt(rng);
  return buildProblem({
    tierId: "linear-algebra",
    prompt: `A has rows ${rowsText(rows)}. Write det(A - lambda I) as lambda^2 + b lambda + c. Enter b, c.`,
    answer: [-(p + q), p * q],
    tolerance: 0,
    formatHint: HINT_INTS,
    given: flat(rows),
    tex: `A = ${bmatrix(rows)}\n\\det(A - \\lambda I) = \\lambda^{2} + b\\lambda + c\n(b, c) = ?`,
  });
}

function eigenPair(rng: Rng): Problem {
  const { rows, p, q } = eigenBuilt(rng);
  const values = [p, q].sort((left, right) => left - right);
  return buildProblem({
    tierId: "linear-algebra",
    prompt: `What are the eigenvalues of the matrix with rows ${rowsText(rows)}? Enter the smaller one first.`,
    answer: values,
    tolerance: 0,
    formatHint: HINT_INTS,
    given: flat(rows),
    tex: `A = ${bmatrix(rows)}\n\\text{eigenvalues } \\lambda_1 < \\lambda_2\n(\\lambda_1, \\lambda_2) = ?`,
  });
}

function eigenVector(rng: Rng): Problem {
  const { rows, q, slope } = eigenBuilt(rng);
  return buildProblem({
    tierId: "linear-algebra",
    prompt: `A has rows ${rowsText(rows)}. Give any nonzero eigenvector for eigenvalue ${q}. Enter x, y.`,
    answer: [1, slope + 1],
    tolerance: 0,
    formatHint: HINT_INTS,
    upTo: "nonzero-scale",
    given: [...flat(rows), q],
    tex: `A = ${bmatrix(rows)},\\quad A\\mathbf{v} = ${q}\\,\\mathbf{v}\n\\text{any nonzero eigenvector } \\mathbf{v} = (x, y) = ?`,
  });
}

const ROTATIONS: number[][][] = [
  [[1, 0], [0, 1]],
  [[0, -1], [1, 0]],
  [[-1, 0], [0, -1]],
  [[0, 1], [-1, 0]],
];

const REFLECTIONS: number[][][] = [
  [[1, 0], [0, -1]],
  [[-1, 0], [0, 1]],
  [[0, 1], [1, 0]],
  [[0, -1], [-1, 0]],
];

const NOT_ORTHOGONAL: number[][][] = [
  [[2, 0], [0, 1]],
  [[1, 1], [0, 1]],
  [[1, -1], [1, 1]],
  [[2, 0], [0, 2]],
];

const NOT_PROJECTION: number[][][] = [
  [[2, 0], [0, 0]],
  [[0, 0], [0, 2]],
  [[0, 1], [0, 0]],
  [[1, 1], [0, 1]],
];

function matrixProblem(
  prompt: string,
  rows: number[][],
  answer: number | number[],
  formatHint: string,
  tex: string,
  extra?: { choice?: ReturnType<typeof yesNo>; upTo?: Problem["upTo"]; given?: number[]; vector?: number[] },
): Problem {
  return buildProblem({
    tierId: "linear-algebra",
    prompt,
    answer,
    tolerance: 0,
    formatHint,
    given: extra?.given ?? [...flat(rows), ...(extra?.vector ?? [])],
    tex,
    choice: extra?.choice,
    upTo: extra?.upTo,
    visual: { kind: "matrix", matrix: rows, caption: "2×2 matrix" },
  });
}

/** Nonnegative square roots of the eigenvalues of A transpose A, smaller first. The drawn matrices make those roots integers. */
function singularValues(rng: Rng, band: Band): Problem {
  if (band === "early") {
    const p = rng.int(1, 6);
    const q = rng.int(1, 6);
    const rows = [
      [p, 0],
      [0, q],
    ];
    const values = [p, q].sort((left, right) => left - right);
    return matrixProblem(
      `Singular values. A is diagonal, with rows ${rowsText(rows)}. Enter its singular values, smaller first?`,
      rows,
      values,
      HINT_INTS,
      `A = ${bmatrix(rows)}\n\\text{singular values, smaller first} = ?`,
    );
  }
  if (band === "mid") {
    const p = nonzero(rng, -6, 6);
    const q = nonzero(rng, -6, 6);
    const rows = rng.next() < 0.5
      ? [
          [p, 0],
          [0, q],
        ]
      : [
          [0, p],
          [q, 0],
        ];
    const values = [Math.abs(p), Math.abs(q)].sort((left, right) => left - right);
    return matrixProblem(
      `Singular values. A has rows ${rowsText(rows)}. Enter its singular values, smaller first? They are the square roots of the eigenvalues of A transpose A.`,
      rows,
      values,
      HINT_INTS,
      `A = ${bmatrix(rows)}\n\\text{singular values, smaller first} = ?`,
    );
  }
  const rank = rng.int(0, 2);
  let left = 0;
  let right = 0;
  if (rank === 1) {
    if (rng.next() < 0.5) left = rng.int(1, 5);
    else right = rng.int(1, 5);
  } else if (rank === 2) {
    left = rng.int(1, 5);
    right = rng.int(1, 5);
  }
  const rows = [
    [left, 0],
    [0, right],
  ];
  const values = [left, right].sort((first, second) => first - second);
  if (rng.next() < 0.5) {
    return matrixProblem(
      `Singular values. The rank is the number of nonzero singular values. What is the rank of the matrix with rows ${rowsText(rows)}?`,
      rows,
      rank,
      HINT_INT,
      `A = ${bmatrix(rows)}\n\\text{rank} = ?`,
    );
  }
  return matrixProblem(
    `Singular values. A has rows ${rowsText(rows)}. Enter its singular values, smaller first?`,
    rows,
    values,
    HINT_INTS,
    `A = ${bmatrix(rows)}\n\\text{singular values, smaller first} = ?`,
  );
}

function singularVector(rng: Rng, band: Band): Problem {
  if (band === "early") {
    let left = rng.int(1, 5);
    let right = rng.int(1, 5);
    if (left === right) right = left === 5 ? 1 : left + 1;
    const rows = [
      [left, 0],
      [0, right],
    ];
    const larger = Math.max(left, right);
    const vector = left > right ? [1, 0] : [0, 1];
    return matrixProblem(
      `Singular vector. M = A transpose A has rows ${rowsText(rows)}. Give a nonzero eigenvector for the larger eigenvalue ${larger}. Enter x, y.`,
      rows,
      vector,
      HINT_INTS,
      `M = A^{T}A = ${bmatrix(rows)}\n\\text{nonzero eigenvector for } ${larger}\n(x, y) = ?`,
      { upTo: "nonzero-scale", given: [...flat(rows), larger] },
    );
  }
  if (band === "mid") {
    const off = nonzero(rng, -3, 3);
    const diag = Math.abs(off) + rng.int(0, 3);
    const rows = [
      [diag, off],
      [off, diag],
    ];
    const lambda = diag + off;
    return matrixProblem(
      `Singular vector. M = A transpose A has rows ${rowsText(rows)}. Give a nonzero eigenvector for eigenvalue ${lambda}. Enter x, y.`,
      rows,
      [1, 1],
      HINT_INTS,
      `M = A^{T}A = ${bmatrix(rows)}\n\\text{nonzero eigenvector for } ${lambda}\n(x, y) = ?`,
      { upTo: "nonzero-scale", given: [...flat(rows), lambda] },
    );
  }
  const across = rng.int(1, 3);
  const down = nonzero(rng, -3, 3);
  const eig = across * across + down * down;
  if (rng.next() < 0.5) {
    const rows = [
      [eig, 0],
      [0, 0],
    ];
    return matrixProblem(
      `Singular vector. M = A A transpose has rows ${rowsText(rows)}. Give a nonzero eigenvector for the nonzero eigenvalue ${eig}. Enter x, y.`,
      rows,
      [1, 0],
      HINT_INTS,
      `M = AA^{T} = ${bmatrix(rows)}\n\\text{nonzero eigenvector for } ${eig}\n(x, y) = ?`,
      { upTo: "nonzero-scale", given: [...flat(rows), eig] },
    );
  }
  const rows = [
    [across * across, across * down],
    [across * down, down * down],
  ];
  return matrixProblem(
    `Singular vector. M = A transpose A has rows ${rowsText(rows)}. Give a nonzero eigenvector for the nonzero eigenvalue ${eig}. Enter x, y.`,
    rows,
    [across, down],
    HINT_INTS,
    `M = A^{T}A = ${bmatrix(rows)}\n\\text{nonzero eigenvector for } ${eig}\n(x, y) = ?`,
    { upTo: "nonzero-scale", given: [...flat(rows), eig] },
  );
}

function orthogonalMatrix(rng: Rng, band: Band): Problem {
  const orthogonal = rng.next() < 0.5 ? rng.pick(ROTATIONS) : rng.pick(REFLECTIONS);
  const askDet = band !== "early" && (band === "mid" || rng.next() < 0.5);
  if (askDet) {
    const det = det2(orthogonal);
    return matrixProblem(
      `Orthogonal. Q has rows ${rowsText(orthogonal)}. Q transpose Q is the identity. What is the determinant of Q?`,
      orthogonal,
      det,
      HINT_INT,
      `Q = ${bmatrix(orthogonal)}\n\\det Q = ?`,
    );
  }
  const rows = rng.next() < 0.5 ? orthogonal.map((row) => row.slice()) : rng.pick(NOT_ORTHOGONAL).map((row) => row.slice());
  const yes = isIdentity(mul2(transpose2(rows), rows));
  return matrixProblem(
    `Orthogonal. Q has rows ${rowsText(rows)}. Does Q transpose Q equal the identity?`,
    rows,
    [],
    "Enter yes (y) or no (n).",
    `Q = ${bmatrix(rows)}\n\\text{Is } Q^{T}Q = I? \\text{ yes (y) or no (n)}`,
    { choice: yesNo(yes ? "yes" : "no") },
  );
}

function transpose2(rows: number[][]): number[][] {
  return [
    [rows[0]?.[0] ?? 0, rows[1]?.[0] ?? 0],
    [rows[0]?.[1] ?? 0, rows[1]?.[1] ?? 0],
  ];
}

function isIdentity(rows: number[][]): boolean {
  return rows.every((row, index) => row.every((value, column) => value === (index === column ? 1 : 0)));
}

function projectionMatrix(rng: Rng, band: Band): Problem {
  if (band === "early") {
    const yes = rng.next() < 0.5;
    const rows = yes
      ? rng.pick([
          [[1, 0], [0, 0]],
          [[0, 0], [0, 1]],
        ])
      : rng.pick(NOT_PROJECTION);
    return matrixProblem(
      `Projection. P has rows ${rowsText(rows)}. Does P squared equal P?`,
      rows,
      [],
      "Enter yes (y) or no (n).",
      `P = ${bmatrix(rows)}\n\\text{Is } P^{2} = P? \\text{ yes (y) or no (n)}`,
      { choice: yesNo(yes ? "yes" : "no") },
    );
  }
  if (band === "mid") {
    const [x, y] = nonzeroPair(rng, -5, 5);
    const kind = rng.int(0, 3);
    const rows = [
      [[1, 0], [0, 0]],
      [[0, 0], [0, 1]],
      [[1, 0], [1, 0]],
      [[1, 1], [0, 0]],
    ][kind] ?? [[1, 0], [0, 0]];
    const product = mul2(rows, [[x], [y]]);
    return matrixProblem(
      `Projection. P has rows ${rowsText(rows)}. Apply P to the vector <${x}, ${y}>. Enter the two entries.`,
      rows,
      [product[0]?.[0] ?? 0, product[1]?.[0] ?? 0],
      HINT_INTS,
      `P = ${bmatrix(rows)},\\quad \\mathbf{v} = ${columnTex([x, y])}\nP\\mathbf{v} = ?`,
      { vector: [x, y] },
    );
  }
  const cases: { rows: number[][]; vector: number[] }[] = [
    { rows: [[1, 0], [0, 0]], vector: [1, 0] },
    { rows: [[0, 0], [0, 1]], vector: [0, 1] },
    { rows: [[1, 0], [1, 0]], vector: [1, 1] },
    { rows: [[0, 1], [0, 1]], vector: [1, 1] },
    { rows: [[1, 1], [0, 0]], vector: [1, 0] },
  ];
  const picked = rng.pick(cases);
  return matrixProblem(
    `Projection. P has rows ${rowsText(picked.rows)}. P projects onto a line. Give a nonzero vector on that line. Enter x, y.`,
    picked.rows,
    picked.vector,
    HINT_INTS,
    `P = ${bmatrix(picked.rows)}\n\\text{nonzero vector on the line}\n(x, y) = ?`,
    { upTo: "nonzero-scale" },
  );
}

/** Singular values, singular vectors, orthogonal matrices, and projections share one expansion slot. */
function factorTopic(rng: Rng, band: Band): Problem {
  const topic = rng.int(0, 3);
  if (topic === 0) return singularValues(rng, band);
  if (topic === 1) return singularVector(rng, band);
  if (topic === 2) return orthogonalMatrix(rng, band);
  return projectionMatrix(rng, band);
}

const SHIPPED = [determinant, dot, matrixVector, addVectors];

export function makeLinearAlgebra(rng: Rng, solved = 0): Problem {
  return pickLinearAlgebra(rng, solved).value;
}

function pickLinearAlgebra(rng: Rng, solved: number): { made: "shipped" | "expansion"; value: Problem } {
  const band = bandFor(solved);
  if (band === "early" && rng.next() < 0.5) return { made: "shipped", value: rng.pick(SHIPPED)(rng) };
  return { made: "expansion", value: pickExpansion(rng, band) };
}

function pickExpansion(rng: Rng, band: ReturnType<typeof bandFor>): Problem {
  const extra = (draw: Rng) => factorTopic(draw, band);
  if (band === "early") return rng.pick([productEntry, triangularDet, invertibleChoice, unitInverse, triangularEigen, extra])(rng);
  if (band === "mid") {
    return rng.pick([productFull2, cofactorDet, halfInverse, adjugate, rref2, rrefInconsistent, nullLine, charPoly, eigenPair, extra])(rng);
  }
  return rng.pick([productFull3, productShape, singularK, rref3, nullLineR3, nullPlane, eigenVector, extra])(rng);
}
